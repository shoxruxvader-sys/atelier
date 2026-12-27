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

export const patchAdminCollectionSchema = z.object({
  id: z.string().uuid(),
  is_published: z.boolean().optional(),
  is_premium: z.boolean().optional(),
});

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

export const patchAdminAssetSchema = z.object({
  id: z.string().uuid(),
  is_active: z.boolean().optional(),
  is_premium: z.boolean().optional(),
});

export function inferImageMimeType(pathOrUrl: string): string {
  const lower = pathOrUrl.toLowerCase().split('?')[0] ?? '';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.svg')) return 'image/svg+xml';
  return 'image/webp';
}
