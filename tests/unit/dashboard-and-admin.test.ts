import { describe, expect, it } from 'vitest';
import {
  createCreation,
  duplicateCreationForActor,
  listCreationsForActor,
} from '@/lib/creations/repository';
import { isSafeCatalogAssetUrl, resolveAssetUrl } from '@/lib/catalog/assets';
import {
  createAdminAssetJsonSchema,
  createAdminCollectionSchema,
} from '@/lib/validation/admin-catalog';
import { requireAdminUser } from '@/lib/security/auth-server';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Customer creations dashboard & admin auth guards', () => {
  it('lists and duplicates creations scoped to the guest actor', async () => {
    const guestHash = `guest-dash-${Date.now()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'birthday',
    });

    const listed = await listCreationsForActor({
      guestTokenHash: guestHash,
      ownerId: null,
    });
    expect(listed.some((c) => c.id === creation.id)).toBe(true);

    const dup = await duplicateCreationForActor({
      creationId: creation.id,
      guestTokenHash: guestHash,
      ownerId: null,
    });
    expect(dup.ok).toBe(true);

    const forbiddenDup = await duplicateCreationForActor({
      creationId: creation.id,
      guestTokenHash: 'another-guest-hash',
      ownerId: null,
    });
    expect(forbiddenDup).toEqual({ ok: false, reason: 'FORBIDDEN' });
  });

  it('denies admin access when Supabase Auth is not configured', async () => {
    const result = await requireAdminUser();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('SUPABASE_UNCONFIGURED');
    }
  });

  it('validates safe catalog asset URLs and resolves fallback + UUID assets', () => {
    expect(isSafeCatalogAssetUrl('/assets/flowers/rose.webp')).toBe(true);
    expect(isSafeCatalogAssetUrl('/api/v1/assets/84533ebe-74f8-434a-8d7d-09309885e7e4')).toBe(true);
    expect(isSafeCatalogAssetUrl('https://example.com/flower.png')).toBe(true);

    expect(isSafeCatalogAssetUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeCatalogAssetUrl('http://example.com/flower.png')).toBe(false);
    expect(isSafeCatalogAssetUrl('/assets/../etc/passwd')).toBe(false);
    expect(isSafeCatalogAssetUrl('//evil.example/x.png')).toBe(false);

    expect(resolveAssetUrl('watercolor-peony-bouquet')).toBe(
      '/assets/flowers/watercolor-peony-bouquet.webp',
    );
    expect(
      resolveAssetUrl(
        '84533ebe-74f8-434a-8d7d-09309885e7e4',
        '/api/v1/assets/84533ebe-74f8-434a-8d7d-09309885e7e4',
      ),
    ).toBe('/api/v1/assets/84533ebe-74f8-434a-8d7d-09309885e7e4');
    expect(resolveAssetUrl('84533ebe-74f8-434a-8d7d-09309885e7e4')).toBe(
      '/api/v1/assets/84533ebe-74f8-434a-8d7d-09309885e7e4',
    );
    expect(resolveAssetUrl('unknown-id', 'javascript:alert(1)')).toBeNull();
  });

  it('validates admin collection and asset creation schemas strictly', () => {
    const validCol = createAdminCollectionSchema.safeParse({
      slug: 'spring-bloom',
      title_i18n: { en: 'Spring Bloom', uz: 'Bahor gullari', ru: 'Весеннее цветение' },
      envelope_color: '#6A2230',
      paper_color: '#F4ECDD',
      accent_color: '#B08D57',
    });
    expect(validCol.success).toBe(true);

    const invalidCol = createAdminCollectionSchema.safeParse({
      slug: 'Spring Bloom!',
      title_i18n: { en: 'Spring', uz: 'Bahor', ru: 'Весна' },
    });
    expect(invalidCol.success).toBe(false);

    const validAsset = createAdminAssetJsonSchema.safeParse({
      name: 'Velvet Rose',
      category: 'flower',
      storage_path: '/assets/flowers/watercolor-peony-bouquet.webp',
    });
    expect(validAsset.success).toBe(true);

    const unsafeAsset = createAdminAssetJsonSchema.safeParse({
      name: 'XSS Flower',
      category: 'flower',
      storage_path: 'javascript:alert(1)',
    });
    expect(unsafeAsset.success).toBe(false);
  });

  it('keeps dashboard, auth, and admin i18n keys identical across en, uz, and ru', () => {
    for (const section of ['dashboard', 'auth', 'admin'] as const) {
      const enKeys = Object.keys(en[section]).sort();
      const uzKeys = Object.keys(uz[section]).sort();
      const ruKeys = Object.keys(ru[section]).sort();
      expect(uzKeys).toEqual(enKeys);
      expect(ruKeys).toEqual(enKeys);
    }
  });
});
