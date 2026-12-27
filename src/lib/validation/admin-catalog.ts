import { z } from 'zod';
import { ALLOWED_ASSET_CATEGORIES, isSafeCatalogAssetUrl } from '@/lib/catalog/assets';

export const ADMIN_ASSET_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const ADMIN_UPLOAD_IMAGE_MIME: Record<string, string> = {
  'image/webp': 'webp',
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
};

export const adminSlugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9-]+$/, 'Slug must use lowercase letters, numbers, and hyphens only.')
  .min(2)
  .max(48);

export const adminI18nRequiredSchema = z.object({
  en: z.string().trim().min(1).max(80),
  uz: z.string().trim().min(1).max(80),
  ru: z.string().trim().min(1).max(80),
});

export const adminI18nDescriptionSchema = z.object({
  en: z.string().trim().max(240).optional().default(''),
  uz: z.string().trim().max(240).optional().default(''),
  ru: z.string().trim().max(240).optional().default(''),
});

export const hexColorSchema = z.string().trim().regex(/^#[0-9A-Fa-f]{6}$/, 'Invalid hex color');

export const createAdminOccasionSchema = z.object({
  slug: adminSlugSchema,
  title_i18n: adminI18nRequiredSchema,
  description_i18n: adminI18nDescriptionSchema.optional().default({ en: '', uz: '', ru: '' }),
  is_active: z.boolean().default(true),
  sort_order: z.number().int().min(0).max(9999).optional(),
});

export const patchAdminOccasionSchema = z
  .object({
    id: z.string().uuid(),
    title_i18n: adminI18nRequiredSchema.optional(),
    description_i18n: adminI18nDescriptionSchema.optional(),
    is_active: z.boolean().optional(),
    sort_order: z.number().int().min(0).max(9999).optional(),
  })
  .refine(
    (data) =>
      data.title_i18n !== undefined ||
      data.description_i18n !== undefined ||
      data.is_active !== undefined ||
      data.sort_order !== undefined,
    { message: 'At least one updatable field is required.' },
  );

export const deleteAdminCatalogItemSchema = z.object({
  id: z.string().uuid(),
});

export const deleteAdminOccasionSchema = deleteAdminCatalogItemSchema;
export const deleteAdminCollectionSchema = deleteAdminCatalogItemSchema;
export const deleteAdminAssetSchema = deleteAdminCatalogItemSchema;

export const createAdminCollectionSchema = z.object({
  slug: adminSlugSchema,
  title_i18n: adminI18nRequiredSchema,
  description_i18n: adminI18nDescriptionSchema.optional().default({ en: '', uz: '', ru: '' }),
  occasion_id: z.string().uuid().nullable().optional().default(null),
  cover_asset_id: z.string().uuid().nullable().optional().default(null),
  is_published: z.boolean().default(true),
  is_premium: z.boolean().default(false),
  envelope_color: hexColorSchema.optional().default('#6A2230'),
  paper_color: hexColorSchema.optional().default('#F4ECDD'),
  accent_color: hexColorSchema.optional().default('#B08D57'),
});

export const patchAdminCollectionSchema = z
  .object({
    id: z.string().uuid(),
    title_i18n: adminI18nRequiredSchema.optional(),
    description_i18n: adminI18nDescriptionSchema.optional(),
    occasion_id: z.string().uuid().nullable().optional(),
    cover_asset_id: z.string().uuid().nullable().optional(),
    is_published: z.boolean().optional(),
    is_premium: z.boolean().optional(),
    envelope_color: hexColorSchema.optional(),
    paper_color: hexColorSchema.optional(),
    accent_color: hexColorSchema.optional(),
  })
  .refine(
    (data) =>
      data.title_i18n !== undefined ||
      data.description_i18n !== undefined ||
      data.occasion_id !== undefined ||
      data.cover_asset_id !== undefined ||
      data.is_published !== undefined ||
      data.is_premium !== undefined ||
      data.envelope_color !== undefined ||
      data.paper_color !== undefined ||
      data.accent_color !== undefined,
    { message: 'At least one updatable field is required.' },
  );

export const createAdminAssetJsonSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(ALLOWED_ASSET_CATEGORIES),
  storage_path: z
    .string()
    .trim()
    .min(1)
    .max(500)
    .refine(
      isSafeCatalogAssetUrl,
      'Image path must start with /assets/ or /api/v1/assets/ or use https://',
    ),
  mime_type: z
    .enum(['image/webp', 'image/png', 'image/jpeg', 'image/svg+xml'])
    .optional(),
  license_source: z.string().trim().max(120).optional().default('Atelier Studio'),
  is_active: z.boolean().default(true),
  is_premium: z.boolean().default(false),
});

export const createAdminAssetUploadFieldsSchema = z.object({
  name: z.string().trim().min(2).max(80),
  category: z.enum(ALLOWED_ASSET_CATEGORIES),
  license_source: z.string().trim().max(120).optional().default('Atelier Studio'),
  is_active: z.boolean().default(true),
  is_premium: z.boolean().default(false),
});

export const patchAdminAssetSchema = z
  .object({
    id: z.string().uuid(),
    name: z.string().trim().min(2).max(80).optional(),
    category: z.enum(ALLOWED_ASSET_CATEGORIES).optional(),
    license_source: z.string().trim().min(1).max(120).optional(),
    is_active: z.boolean().optional(),
    is_premium: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.category !== undefined ||
      data.license_source !== undefined ||
      data.is_active !== undefined ||
      data.is_premium !== undefined,
    { message: 'At least one updatable field is required.' },
  );

export const adminShareSlugSchema = z
  .string()
  .trim()
  .min(2)
  .max(120)
  .regex(/^[a-zA-Z0-9_-]+$/, 'Invalid share link slug.');

export const moderateAdminCreationSchema = z
  .object({
    creation_id: z.string().uuid().optional(),
    slug: adminShareSlugSchema.optional(),
    action: z.enum(['revoke', 'restore']),
  })
  .refine((data) => Boolean(data.creation_id || data.slug), {
    message: 'Either creation_id or slug is required.',
  });

export const ADMIN_MODERATION_STATUSES = ['all', 'draft', 'published', 'revoked'] as const;
export type AdminModerationStatusFilter = (typeof ADMIN_MODERATION_STATUSES)[number];

export const adminCreationsQuerySchema = z.object({
  status: z.enum(ADMIN_MODERATION_STATUSES).default('all'),
  q: z.string().trim().max(100).default(''),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export interface CatalogReferenceCounts {
  creations?: number;
  collections?: number;
  templates?: number;
  builtInReferences?: number;
}

export type CatalogRemovalDecision =
  | {
      action: 'archive';
      reason: 'in_use';
      referenceCount: number;
      referencedBy: string[];
    }
  | {
      action: 'delete';
    };

/**
 * Pure archive-vs-delete decision helper for catalog items (occasions, collections, assets).
 * Any positive reference count forces soft-archiving so existing letters never break.
 */
export function decideCatalogRemoval(counts: CatalogReferenceCounts): CatalogRemovalDecision {
  const referencedBy: string[] = [];
  let referenceCount = 0;

  const checks: Array<[keyof CatalogReferenceCounts, string]> = [
    ['creations', 'creations'],
    ['collections', 'design_collections'],
    ['templates', 'design_templates'],
    ['builtInReferences', 'built_in_usage'],
  ];

  for (const [key, label] of checks) {
    const raw = counts[key] ?? 0;
    const count = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 0;
    if (count > 0) {
      referenceCount += count;
      referencedBy.push(label);
    }
  }

  if (referenceCount > 0) {
    return {
      action: 'archive',
      reason: 'in_use',
      referenceCount,
      referencedBy,
    };
  }

  return { action: 'delete' };
}

export function parseAdminDeleteId(searchId: string | null, body: unknown): string | null {
  const candidate =
    typeof searchId === 'string' && searchId.trim().length > 0
      ? searchId.trim()
      : body && typeof body === 'object' && 'id' in body
        ? (body as { id?: unknown }).id
        : null;

  const parsed = deleteAdminCatalogItemSchema.safeParse({ id: candidate });
  return parsed.success ? parsed.data.id : null;
}

export interface AdminModerationCreationSummary {
  id: string;
  title: string | null;
  occasion_id: string | null;
  locale: 'en' | 'uz' | 'ru';
  status: 'draft' | 'published' | 'unpublished';
  created_at: string;
  updated_at: string;
  owner_type: 'user' | 'guest';
  share_slug: string | null;
  revoked_at: string | null;
  has_password: boolean;
}

export interface RawModerationCreationRow {
  id: string;
  title: string | null;
  occasion_id: string | null;
  locale: string;
  status: string;
  owner_id: string | null;
  created_at: string;
  updated_at: string;
  share_links?:
    | {
        slug?: string | null;
        password_hash?: string | null;
        revoked_at?: string | null;
      }
    | Array<{
        slug?: string | null;
        password_hash?: string | null;
        revoked_at?: string | null;
      }>
    | null;
}

/**
 * Projects a raw DB join row into an allowlisted moderation summary.
 * Guarantees private letter body text, password_hash, and guest_token_hash are never emitted.
 */
export function sanitizeModerationCreationRow(
  row: RawModerationCreationRow,
): AdminModerationCreationSummary {
  const link = Array.isArray(row.share_links)
    ? (row.share_links[0] ?? null)
    : (row.share_links ?? null);

  const locale: 'en' | 'uz' | 'ru' =
    row.locale === 'en' || row.locale === 'ru' ? row.locale : 'uz';
  const status: 'draft' | 'published' | 'unpublished' =
    row.status === 'published' || row.status === 'unpublished' ? row.status : 'draft';

  return {
    id: row.id,
    title: typeof row.title === 'string' && row.title.trim().length > 0 ? row.title.trim() : null,
    occasion_id: row.occasion_id ?? null,
    locale,
    status,
    created_at: row.created_at,
    updated_at: row.updated_at,
    owner_type: row.owner_id ? 'user' : 'guest',
    share_slug: typeof link?.slug === 'string' && link.slug.length > 0 ? link.slug : null,
    revoked_at: typeof link?.revoked_at === 'string' && link.revoked_at.length > 0 ? link.revoked_at : null,
    has_password: Boolean(link?.password_hash),
  };
}

export function filterModerationCreations(
  items: AdminModerationCreationSummary[],
  filter: { status: AdminModerationStatusFilter; q: string },
): AdminModerationCreationSummary[] {
  const needle = filter.q.trim().toLowerCase();

  return items.filter((item) => {
    if (filter.status === 'draft') {
      if (item.status !== 'draft') return false;
    } else if (filter.status === 'published') {
      if (item.status !== 'published' || item.revoked_at !== null) return false;
    } else if (filter.status === 'revoked') {
      if (item.revoked_at === null && item.status !== 'unpublished') return false;
    }

    if (needle) {
      const titleMatch = (item.title ?? '').toLowerCase().includes(needle);
      const slugMatch = (item.share_slug ?? '').toLowerCase().includes(needle);
      if (!titleMatch && !slugMatch) return false;
    }

    return true;
  });
}

export function inferImageMimeType(pathOrUrl: string): string {
  const lower = pathOrUrl.toLowerCase().split('?')[0] ?? '';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/webp';
}
