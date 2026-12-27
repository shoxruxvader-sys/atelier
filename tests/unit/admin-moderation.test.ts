import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminCreationsQuerySchema,
  createAdminOccasionSchema,
  decideCatalogRemoval,
  deleteAdminAssetSchema,
  deleteAdminCollectionSchema,
  deleteAdminOccasionSchema,
  filterModerationCreations,
  moderateAdminCreationSchema,
  parseAdminDeleteId,
  patchAdminAssetSchema,
  patchAdminCollectionSchema,
  patchAdminOccasionSchema,
  sanitizeModerationCreationRow,
  type AdminModerationCreationSummary,
} from '@/lib/validation/admin-catalog';

const mockRequireAdminUser = vi.fn();
const mockIsSupabaseConfigured = vi.fn(() => false);
const mockCreateServiceRoleClient = vi.fn();

vi.mock('@/lib/security/auth-server', () => ({
  requireAdminUser: (...args: unknown[]) => mockRequireAdminUser(...args),
}));

vi.mock('@/lib/supabase/server', () => ({
  isSupabaseConfigured: () => mockIsSupabaseConfigured(),
  createServiceRoleClient: () => mockCreateServiceRoleClient(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: vi.fn(),
}));

const SAMPLE_UUID = '84533ebe-74f8-434a-8d7d-09309885e7e4';
const SECOND_UUID = '3c25f90e-1f62-4e78-9d2c-8477ab5c2011';

describe('Admin catalog edit/delete & moderation Zod schemas', () => {
  it('validates occasion create, patch, and delete schemas strictly', () => {
    expect(
      createAdminOccasionSchema.safeParse({
        slug: 'anniversary',
        title_i18n: { en: 'Anniversary', uz: 'Yubiley', ru: 'Годовщина' },
      }).success,
    ).toBe(true);

    expect(
      patchAdminOccasionSchema.safeParse({
        id: SAMPLE_UUID,
        title_i18n: { en: 'Love', uz: 'Sevgi', ru: 'Любовь' },
        description_i18n: { en: 'Warm words', uz: 'Iliq so‘zlar', ru: 'Тёплые слова' },
        is_active: false,
        sort_order: 3,
      }).success,
    ).toBe(true);

    // Reject empty update payload with only id
    expect(patchAdminOccasionSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(false);
    // Reject negative sort order
    expect(
      patchAdminOccasionSchema.safeParse({ id: SAMPLE_UUID, sort_order: -1 }).success,
    ).toBe(false);
    // Reject non-UUID delete
    expect(deleteAdminOccasionSchema.safeParse({ id: 'not-a-uuid' }).success).toBe(false);
    expect(deleteAdminOccasionSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(true);
  });

  it('validates expanded collection patch and delete schemas', () => {
    expect(
      patchAdminCollectionSchema.safeParse({
        id: SAMPLE_UUID,
        title_i18n: { en: 'Spring Bloom', uz: 'Bahor', ru: 'Весна' },
        occasion_id: SECOND_UUID,
        cover_asset_id: null,
        is_published: true,
        is_premium: true,
        envelope_color: '#6A2230',
        paper_color: '#F4ECDD',
        accent_color: '#B08D57',
      }).success,
    ).toBe(true);

    // Reject empty patch
    expect(patchAdminCollectionSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(false);
    // Reject invalid hex color
    expect(
      patchAdminCollectionSchema.safeParse({
        id: SAMPLE_UUID,
        envelope_color: 'burgundy',
      }).success,
    ).toBe(false);
    expect(deleteAdminCollectionSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(true);
  });

  it('validates expanded asset patch and delete schemas', () => {
    expect(
      patchAdminAssetSchema.safeParse({
        id: SAMPLE_UUID,
        name: 'Gold Wax Seal',
        category: 'seal',
        license_source: 'Atelier Original',
        is_active: true,
        is_premium: false,
      }).success,
    ).toBe(true);

    // Reject empty patch
    expect(patchAdminAssetSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(false);
    // Reject unknown category
    expect(
      patchAdminAssetSchema.safeParse({
        id: SAMPLE_UUID,
        category: 'video',
      }).success,
    ).toBe(false);
    expect(deleteAdminAssetSchema.safeParse({ id: SAMPLE_UUID }).success).toBe(true);
  });

  it('validates creation moderation payload and query schemas', () => {
    expect(
      moderateAdminCreationSchema.safeParse({
        creation_id: SAMPLE_UUID,
        action: 'revoke',
      }).success,
    ).toBe(true);

    expect(
      moderateAdminCreationSchema.safeParse({
        slug: 'love-letter-a1b2c3d4',
        action: 'restore',
      }).success,
    ).toBe(true);

    // Must provide either creation_id or slug
    expect(moderateAdminCreationSchema.safeParse({ action: 'revoke' }).success).toBe(false);
    // Must reject unsupported action
    expect(
      moderateAdminCreationSchema.safeParse({ creation_id: SAMPLE_UUID, action: 'delete' }).success,
    ).toBe(false);
    // Must reject unsafe slug chars
    expect(
      moderateAdminCreationSchema.safeParse({ slug: '../secret', action: 'revoke' }).success,
    ).toBe(false);

    const defaultQuery = adminCreationsQuerySchema.parse({});
    expect(defaultQuery).toEqual({ status: 'all', q: '', limit: 100 });
    expect(adminCreationsQuerySchema.safeParse({ status: 'revoked', q: 'abc' }).success).toBe(true);
    expect(adminCreationsQuerySchema.safeParse({ status: 'invalid' }).success).toBe(false);
  });

  it('extracts delete UUID from query string or JSON body safely', () => {
    expect(parseAdminDeleteId(SAMPLE_UUID, null)).toBe(SAMPLE_UUID);
    expect(parseAdminDeleteId(null, { id: SECOND_UUID })).toBe(SECOND_UUID);
    expect(parseAdminDeleteId('bad-id', { id: SECOND_UUID })).toBeNull();
    expect(parseAdminDeleteId(null, { id: 'not-uuid' })).toBeNull();
    expect(parseAdminDeleteId(null, null)).toBeNull();
  });
});

describe('Archive-vs-delete decision helper', () => {
  it('allows permanent deletion when no references exist', () => {
    expect(decideCatalogRemoval({})).toEqual({ action: 'delete' });
    expect(
      decideCatalogRemoval({
        creations: 0,
        collections: 0,
        templates: 0,
        builtInReferences: 0,
      }),
    ).toEqual({ action: 'delete' });
  });

  it('forces archive (in_use) whenever referenced by creations, collections, templates, or built-in usage', () => {
    expect(decideCatalogRemoval({ creations: 3 })).toEqual({
      action: 'archive',
      reason: 'in_use',
      referenceCount: 3,
      referencedBy: ['creations'],
    });

    expect(
      decideCatalogRemoval({
        creations: 2,
        collections: 1,
        templates: 4,
      }),
    ).toEqual({
      action: 'archive',
      reason: 'in_use',
      referenceCount: 7,
      referencedBy: ['creations', 'design_collections', 'design_templates'],
    });

    expect(decideCatalogRemoval({ builtInReferences: 1 })).toEqual({
      action: 'archive',
      reason: 'in_use',
      referenceCount: 1,
      referencedBy: ['built_in_usage'],
    });
  });
});

describe('Moderation row privacy projection & filtering', () => {
  it('strips private fields (letter body, password_hash, guest_token_hash, owner_id)', () => {
    const rawWithSensitiveExtras = {
      id: SAMPLE_UUID,
      title: 'My Secret Note',
      occasion_id: SECOND_UUID,
      locale: 'uz',
      status: 'published',
      owner_id: 'user-uuid-123',
      guest_token_hash: 'sha256-secret-guest-token',
      config: { content: { body: 'TOP SECRET PRIVATE LETTER BODY' } },
      created_at: '2026-01-01T10:00:00.000Z',
      updated_at: '2026-01-02T10:00:00.000Z',
      share_links: [
        {
          slug: 'warm-note-1234abcd',
          password_hash: 'scrypt:salt:hashvalue',
          revoked_at: null,
        },
      ],
    };

    const sanitized = sanitizeModerationCreationRow(rawWithSensitiveExtras);
    expect(sanitized).toEqual({
      id: SAMPLE_UUID,
      title: 'My Secret Note',
      occasion_id: SECOND_UUID,
      locale: 'uz',
      status: 'published',
      created_at: '2026-01-01T10:00:00.000Z',
      updated_at: '2026-01-02T10:00:00.000Z',
      owner_type: 'user',
      share_slug: 'warm-note-1234abcd',
      revoked_at: null,
      has_password: true,
    });

    const serialized = JSON.stringify(sanitized);
    expect(serialized).not.toContain('TOP SECRET');
    expect(serialized).not.toContain('scrypt:salt:hashvalue');
    expect(serialized).not.toContain('sha256-secret-guest-token');
    expect(serialized).not.toContain('user-uuid-123');

    const guestRow = sanitizeModerationCreationRow({
      id: SECOND_UUID,
      title: null,
      occasion_id: null,
      locale: 'en',
      status: 'draft',
      owner_id: null,
      created_at: '2026-01-01T10:00:00.000Z',
      updated_at: '2026-01-01T10:00:00.000Z',
      share_links: null,
    });
    expect(guestRow.owner_type).toBe('guest');
    expect(guestRow.has_password).toBe(false);
    expect(guestRow.share_slug).toBeNull();
  });

  it('filters creations accurately by status tab and search query', () => {
    const sample: AdminModerationCreationSummary[] = [
      {
        id: '1',
        title: 'Happy Birthday Ali',
        occasion_id: null,
        locale: 'uz',
        status: 'published',
        created_at: '2026-01-03T00:00:00Z',
        updated_at: '2026-01-03T00:00:00Z',
        owner_type: 'user',
        share_slug: 'ali-bday-99',
        revoked_at: null,
        has_password: true,
      },
      {
        id: '2',
        title: 'Draft Apology',
        occasion_id: null,
        locale: 'en',
        status: 'draft',
        created_at: '2026-01-02T00:00:00Z',
        updated_at: '2026-01-02T00:00:00Z',
        owner_type: 'guest',
        share_slug: null,
        revoked_at: null,
        has_password: false,
      },
      {
        id: '3',
        title: 'Spam Link',
        occasion_id: null,
        locale: 'ru',
        status: 'unpublished',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
        owner_type: 'guest',
        share_slug: 'spam-slug-11',
        revoked_at: '2026-01-04T00:00:00Z',
        has_password: false,
      },
    ];

    expect(filterModerationCreations(sample, { status: 'all', q: '' })).toHaveLength(3);
    expect(filterModerationCreations(sample, { status: 'published', q: '' }).map((x) => x.id)).toEqual(['1']);
    expect(filterModerationCreations(sample, { status: 'draft', q: '' }).map((x) => x.id)).toEqual(['2']);
    expect(filterModerationCreations(sample, { status: 'revoked', q: '' }).map((x) => x.id)).toEqual(['3']);
    expect(filterModerationCreations(sample, { status: 'all', q: 'spam-slug' }).map((x) => x.id)).toEqual(['3']);
    expect(filterModerationCreations(sample, { status: 'all', q: 'birthday ali' }).map((x) => x.id)).toEqual(['1']);
  });
});

describe('Admin API non-admin auth enforcement', () => {
  beforeEach(() => {
    mockRequireAdminUser.mockReset();
  });

  it('denies unauthenticated and non-staff requests on /api/v1/admin/creations GET and PATCH', async () => {
    const { GET, PATCH } = await import('@/app/api/v1/admin/creations/route');

    // Unauthenticated -> 401
    mockRequireAdminUser.mockResolvedValueOnce({ ok: false, reason: 'UNAUTHORIZED' });
    const unauthGet = await GET(new NextRequest('http://localhost/api/v1/admin/creations'));
    expect(unauthGet.status).toBe(401);
    const unauthGetBody = (await unauthGet.json()) as { error: { code: string } };
    expect(unauthGetBody.error.code).toBe('UNAUTHORIZED');

    // Authenticated customer (non-staff) -> 403
    mockRequireAdminUser.mockResolvedValueOnce({ ok: false, reason: 'FORBIDDEN' });
    const forbiddenGet = await GET(new NextRequest('http://localhost/api/v1/admin/creations?status=published'));
    expect(forbiddenGet.status).toBe(403);
    const forbiddenGetBody = (await forbiddenGet.json()) as { error: { code: string } };
    expect(forbiddenGetBody.error.code).toBe('FORBIDDEN');

    // Unauthenticated PATCH -> 401
    mockRequireAdminUser.mockResolvedValueOnce({ ok: false, reason: 'UNAUTHORIZED' });
    const unauthPatch = await PATCH(
      new NextRequest('http://localhost/api/v1/admin/creations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ creation_id: SAMPLE_UUID, action: 'revoke' }),
      }),
    );
    expect(unauthPatch.status).toBe(401);

    // Non-staff PATCH -> 403
    mockRequireAdminUser.mockResolvedValueOnce({ ok: false, reason: 'FORBIDDEN' });
    const forbiddenPatch = await PATCH(
      new NextRequest('http://localhost/api/v1/admin/creations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slug: 'some-slug', action: 'revoke' }),
      }),
    );
    expect(forbiddenPatch.status).toBe(403);
  });

  it('denies non-staff requests on catalog PATCH and DELETE routes', async () => {
    const occasionsRoute = await import('@/app/api/v1/admin/occasions/route');
    const collectionsRoute = await import('@/app/api/v1/admin/collections/route');
    const assetsRoute = await import('@/app/api/v1/admin/assets/route');

    mockRequireAdminUser.mockResolvedValue({ ok: false, reason: 'FORBIDDEN' });

    const occPatch = await occasionsRoute.PATCH(
      new NextRequest('http://localhost/api/v1/admin/occasions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: SAMPLE_UUID, is_active: false }),
      }),
    );
    expect(occPatch.status).toBe(403);

    const occDel = await occasionsRoute.DELETE(
      new NextRequest(`http://localhost/api/v1/admin/occasions?id=${SAMPLE_UUID}`, {
        method: 'DELETE',
      }),
    );
    expect(occDel.status).toBe(403);

    const colDel = await collectionsRoute.DELETE(
      new NextRequest(`http://localhost/api/v1/admin/collections?id=${SAMPLE_UUID}`, {
        method: 'DELETE',
      }),
    );
    expect(colDel.status).toBe(403);

    const assetDel = await assetsRoute.DELETE(
      new NextRequest(`http://localhost/api/v1/admin/assets?id=${SAMPLE_UUID}`, {
        method: 'DELETE',
      }),
    );
    expect(assetDel.status).toBe(403);
  });
});

describe('Direct asset serving for archived in-use UUID assets', () => {
  beforeEach(() => {
    mockIsSupabaseConfigured.mockReset();
    mockCreateServiceRoleClient.mockReset();
  });

  it('serves archived (is_active = false) UUID assets on GET /api/v1/assets/[id] so published letters keep working', async () => {
    const eqCalls: Array<[string, unknown]> = [];
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

    const queryChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn((col: string, val: unknown) => {
        eqCalls.push([col, val]);
        return queryChain;
      }),
      maybeSingle: vi.fn().mockResolvedValue({
        data: {
          id: SAMPLE_UUID,
          storage_path: `/api/v1/assets/${SAMPLE_UUID}`,
          mime_type: 'image/png',
          metadata: {
            storageBucket: 'catalog-assets',
            storageObjectPath: `seal/${SAMPLE_UUID}.png`,
          },
          is_active: false,
        },
        error: null,
      }),
    };

    const downloadMock = vi.fn().mockResolvedValue({
      data: new Blob([pngBytes], { type: 'image/png' }),
      error: null,
    });

    mockIsSupabaseConfigured.mockReturnValue(true);
    mockCreateServiceRoleClient.mockReturnValue({
      from: vi.fn(() => queryChain),
      storage: {
        from: vi.fn(() => ({
          download: downloadMock,
        })),
      },
    });

    const { GET } = await import('@/app/api/v1/assets/[id]/route');
    const res = await GET(new NextRequest(`http://localhost/api/v1/assets/${SAMPLE_UUID}`), {
      params: Promise.resolve({ id: SAMPLE_UUID }),
    });

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/png');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(pngBytes);
    expect(eqCalls).toEqual([['id', SAMPLE_UUID]]);
    expect(eqCalls.some(([col]) => col === 'is_active')).toBe(false);
    expect(downloadMock).toHaveBeenCalledWith(`seal/${SAMPLE_UUID}.png`);
  });

  it('returns 404 when a deleted UUID asset no longer exists in the database', async () => {
    const queryChain = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: null, error: null }),
    };

    mockIsSupabaseConfigured.mockReturnValue(true);
    mockCreateServiceRoleClient.mockReturnValue({
      from: vi.fn(() => queryChain),
    });

    const { GET } = await import('@/app/api/v1/assets/[id]/route');
    const res = await GET(new NextRequest(`http://localhost/api/v1/assets/${SECOND_UUID}`), {
      params: Promise.resolve({ id: SECOND_UUID }),
    });

    expect(res.status).toBe(404);
  });
});
