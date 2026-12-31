import { z } from 'zod';
import { isSafeCatalogAssetUrl } from '@/lib/catalog/assets';

export function isSafeHttpsUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

const ISO_DATETIME_WITH_TZ_REGEX =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,6})?)?(?:Z|[+-]\d{2}:\d{2})$/;

export const MAX_REVEAL_LEAD_MS = 5 * 365 * 24 * 60 * 60 * 1000; // 5 years

export const NEW_YEAR_2027_UTC_ISO = '2026-12-31T19:00:00.000Z';

const TASHKENT_UTC_OFFSET_HOURS = 5;
const LOCAL_WALL_TIME_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/;

/**
 * Converts a wall-clock datetime (`YYYY-MM-DDTHH:mm` or `YYYY-MM-DDTHH:mm:ss`)
 * in Asia/Tashkent (UTC+5, no DST) into a UTC ISO-8601 string.
 * Returns null if the input format or calendar date/time is invalid.
 */
export function tashkentWallTimeToUtcIso(localDateTime: string): string | null {
  const match = LOCAL_WALL_TIME_REGEX.exec(localDateTime.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  // Verify the calendar date itself is real (e.g. reject 2026-02-31).
  const check = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const utcMs = Date.UTC(
    year,
    month - 1,
    day,
    hour - TASHKENT_UTC_OFFSET_HOURS,
    minute,
    second,
  );
  if (!Number.isFinite(utcMs)) return null;
  return new Date(utcMs).toISOString();
}

/**
 * Validates an optional Time Capsule reveal timestamp:
 * must be an unambiguous ISO-8601 datetime with timezone strictly in the future
 * and within 5 years of `now`.
 */
export function isValidFutureRevealAt(value: string, now = Date.now()): boolean {
  const trimmed = value.trim();
  if (!ISO_DATETIME_WITH_TZ_REGEX.test(trimmed)) {
    return false;
  }
  const ts = Date.parse(trimmed);
  if (!Number.isFinite(ts)) {
    return false;
  }
  return ts > now && ts <= now + MAX_REVEAL_LEAD_MS;
}

export const localeSchema = z.enum(['en', 'uz', 'ru']);

export const decorationElementSchema = z.object({
  id: z.string().min(1).max(64),
  assetId: z.string().min(1).max(128),
  assetUrl: z
    .string()
    .max(500)
    .refine(isSafeCatalogAssetUrl, 'Asset URL must be a safe /assets/ path or https:// URL')
    .optional(),
  type: z.enum(['flower', 'decoration', 'stamp']),
  x: z.number().min(0).max(1),
  y: z.number().min(0).max(1),
  width: z.number().gt(0).max(1),
  height: z.number().gt(0).max(1),
  rotation: z.number().min(-180).max(180),
  zIndex: z.number().int().min(0).max(100),
});

const optionalMediaIdSchema = z.string().uuid().nullable().optional();

export const weddingPhotosSchema = z
  .object({
    strip1: optionalMediaIdSchema,
    strip2: optionalMediaIdSchema,
    strip3: optionalMediaIdSchema,
    strip4: optionalMediaIdSchema,
    oval: optionalMediaIdSchema,
    vinyl: optionalMediaIdSchema,
  })
  .default({});

export const weddingTemplateSchema = z.enum(['editorial-collage', 'save-the-date']);
export type WeddingTemplateId = z.infer<typeof weddingTemplateSchema>;

export const weddingConfigSchema = z.object({
  template: weddingTemplateSchema.optional(),
  brideName: z.string().max(80).default(''),
  groomName: z.string().max(80).default(''),
  monogram: z.string().max(3).default(''),
  heading: z.string().max(120).default(''),
  message: z.string().max(240).default(''),
  overline: z.string().max(100).optional(),
  tapLabel: z.string().max(60).optional(),
  saveTheDateTitle: z.string().max(80).optional(),
  eventDateIso: z
    .string()
    .regex(/^$|^\d{4}-\d{2}-\d{2}$/, 'Invalid ISO date')
    .default(''),
  date: z.string().max(80).default(''),
  time: z.string().max(60).default(''),
  venueName: z.string().max(120).default(''),
  venueAddress: z.string().max(200).default(''),
  mapUrl: z
    .string()
    .max(500)
    .refine((v) => v === '' || isSafeHttpsUrl(v), 'Map link must use https://')
    .default(''),
  rsvpContactName: z.string().max(100).default(''),
  rsvpContactPhone: z.string().max(60).default(''),
  rsvpDeadline: z.string().max(80).default(''),
  website: z.string().max(160).default(''),
  photos: weddingPhotosSchema.optional(),
});

export type WeddingPhotos = z.infer<typeof weddingPhotosSchema>;
export type WeddingConfig = z.infer<typeof weddingConfigSchema>;

export const newYearConfigSchema = z.object({
  closingLine: z.string().max(120).optional(),
  yearLabel: z.string().max(8).optional(),
});

export type NewYearConfig = z.infer<typeof newYearConfigSchema>;

export const creationConfigSchema = z.object({
  schemaVersion: z.literal(1),
  type: z.literal('letter'),
  occasion: z.string().min(1).max(64),
  locale: localeSchema,
  design: z.object({
    collectionId: z.string().max(128).nullable().default(null),
    templateId: z.string().max(128).nullable().default(null),
  }),
  stationery: z.object({
    paperId: z.string().max(128).nullable().default(null),
    envelopeId: z.string().max(128).nullable().default(null),
    paperColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    envelopeColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
    sealId: z.string().max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
    fontId: z.string().max(64).regex(/^[a-zA-Z0-9_-]+$/).optional(),
  }),
  content: z.object({
    title: z.string().max(160).default(''),
    recipient: z.string().max(120).default(''),
    body: z.string().max(10000).default(''),
    signature: z.string().max(120).default(''),
  }),
  decorations: z.array(decorationElementSchema).max(24).default([]),
  music: z.object({
    type: z.enum(['none', 'uploaded', 'external']).default('none'),
    mediaId: z.string().max(128).nullable().default(null),
    externalUrl: z
      .string()
      .refine(isSafeHttpsUrl, 'External music URL must use https://')
      .nullable()
      .default(null),
    title: z.string().max(120).nullable().optional(),
    artist: z.string().max(120).nullable().optional(),
    fileName: z.string().max(160).nullable().optional(),
  }),
  opening: z.object({
    preset: z.enum(['classic-envelope', 'unfolding-stationery', 'minimal-reveal']).default('classic-envelope'),
    skipAllowed: z.literal(true).default(true),
  }),
  wedding: weddingConfigSchema.optional(),
  newyear: newYearConfigSchema.optional(),
});

export const createCreationSchema = z.object({
  type: z.literal('letter').default('letter'),
  occasionId: z.string().uuid().optional(),
  templateId: z.string().uuid().optional(),
  locale: localeSchema.default('uz'),
});

export const updateCreationSchema = z.object({
  expectedVersion: z.number().int().min(1),
  title: z.string().max(160).optional(),
  config: creationConfigSchema.partial(),
});

export type CreationConfig = z.infer<typeof creationConfigSchema>;
export type CreateCreationInput = z.infer<typeof createCreationSchema>;
export type UpdateCreationInput = z.infer<typeof updateCreationSchema>;
