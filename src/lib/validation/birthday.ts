import { z } from 'zod';
import { localeSchema } from '@/lib/validation/creation';

export const BIRTHDAY_MIN_PHOTOS = 4;
export const BIRTHDAY_MAX_PHOTOS = 10;
export const BIRTHDAY_MAX_TRACKS = 5;
export const BIRTHDAY_MAX_RAW_PHOTO_BYTES = 10 * 1024 * 1024; // 10 MB client input cap
export const BIRTHDAY_MAX_STORED_PHOTO_BYTES = 1572864; // 1.5 MB stored file cap
export const BIRTHDAY_MAX_DIMENSION = 1600;
export const BIRTHDAY_SIGNED_URL_TTL_SECONDS = 300; // 5 minutes
export const BIRTHDAY_STORAGE_BUCKET = 'birthday-letter-photos';

export const BIRTHDAY_ALLOWED_MIME = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
} as const;

export type BirthdayAllowedMime = keyof typeof BIRTHDAY_ALLOWED_MIME;

export interface BirthdayMusicTrack {
  id: string;
  src: string;
  durationSec: number;
  labelKey:
    | 'trackMusicBox'
    | 'trackCandlelight'
    | 'trackVinylWaltz'
    | 'trackVelvetCello'
    | 'trackAutumnHarp'
    | 'trackUploadedAudio';
  isUploaded?: boolean;
}

export const BIRTHDAY_MUSIC_TRACKS: readonly BirthdayMusicTrack[] = [
  {
    id: 'music-box-lullaby',
    src: '/assets/birthday/tracks/music-box-lullaby.mp3',
    durationSec: 24,
    labelKey: 'trackMusicBox',
  },
  {
    id: 'candlelight-piano',
    src: '/assets/birthday/tracks/candlelight-piano.mp3',
    durationSec: 24,
    labelKey: 'trackCandlelight',
  },
  {
    id: 'midnight-vinyl-waltz',
    src: '/assets/birthday/tracks/midnight-vinyl-waltz.mp3',
    durationSec: 24,
    labelKey: 'trackVinylWaltz',
  },
  {
    id: 'velvet-cello-nocturne',
    src: '/assets/birthday/tracks/velvet-cello-nocturne.mp3',
    durationSec: 28,
    labelKey: 'trackVelvetCello',
  },
  {
    id: 'autumn-harp-reminiscence',
    src: '/assets/birthday/tracks/autumn-harp-reminiscence.mp3',
    durationSec: 32,
    labelKey: 'trackAutumnHarp',
  },
] as const;

export const BIRTHDAY_TRACK_IDS = BIRTHDAY_MUSIC_TRACKS.map((t) => t.id);

export const BIRTHDAY_PLAYER_STYLES = ['floral', 'cassette'] as const;
export type BirthdayPlayerStyle = (typeof BIRTHDAY_PLAYER_STYLES)[number];
export const birthdayPlayerStyleSchema = z.enum(BIRTHDAY_PLAYER_STYLES);

export const UPLOADED_TRACK_KEY_REGEX =
  /^media:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUploadedTrackKey(id: string | null | undefined): boolean {
  return Boolean(id && UPLOADED_TRACK_KEY_REGEX.test(id));
}

export function isValidBirthdayTrackKey(id: string): boolean {
  return BIRTHDAY_TRACK_IDS.includes(id) || isUploadedTrackKey(id);
}

export function getBirthdayTrackById(id: string | null | undefined): BirthdayMusicTrack | null {
  if (!id) return null;
  if (isUploadedTrackKey(id)) {
    const mediaId = id.slice('media:'.length);
    return {
      id,
      src: `/api/v1/media/${encodeURIComponent(mediaId)}`,
      durationSec: 0,
      labelKey: 'trackUploadedAudio',
      isUploaded: true,
    };
  }
  return BIRTHDAY_MUSIC_TRACKS.find((t) => t.id === id) ?? null;
}

const isoDateRegex = /^\d{4}-\d{2}-\d{2}$/;

const trackKeySchema = z
  .string()
  .refine((v) => isValidBirthdayTrackKey(v), 'Unknown music track');

export const musicTrackIdsSchema = z
  .array(trackKeySchema)
  .max(BIRTHDAY_MAX_TRACKS)
  .refine((ids) => new Set(ids).size === ids.length, 'Duplicate music tracks');

export const createBirthdayLetterSchema = z.object({
  locale: localeSchema.default('uz'),
  recipientName: z.string().trim().max(80).default(''),
  senderName: z.string().trim().max(80).default(''),
  birthdayDate: z
    .string()
    .regex(isoDateRegex, 'Birthday date must be YYYY-MM-DD')
    .nullable()
    .optional(),
  wishText: z.string().max(4000).default(''),
  musicTrackId: trackKeySchema.nullable().optional(),
  musicTrackIds: musicTrackIdsSchema.optional(),
  playerStyle: birthdayPlayerStyleSchema.default('floral'),
});

export const updateBirthdayLetterSchema = z.object({
  locale: localeSchema.optional(),
  recipientName: z.string().trim().max(80).optional(),
  senderName: z.string().trim().max(80).optional(),
  birthdayDate: z
    .union([z.string().regex(isoDateRegex, 'Birthday date must be YYYY-MM-DD'), z.literal(''), z.null()])
    .optional(),
  wishText: z.string().max(4000).optional(),
  musicTrackId: z.union([trackKeySchema, z.null()]).optional(),
  musicTrackIds: musicTrackIdsSchema.optional(),
  playerStyle: birthdayPlayerStyleSchema.optional(),
});

export const updateBirthdayPhotoMetaSchema = z.object({
  caption: z.string().max(140).optional(),
  photoDate: z.union([z.string().max(40), z.null()]).optional(),
});

export const reorderBirthdayPhotosSchema = z.object({
  photoIds: z
    .array(z.string().uuid())
    .min(1)
    .max(BIRTHDAY_MAX_PHOTOS)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate photo IDs'),
});

export const publishBirthdayLetterSchema = z.object({
  password: z.string().max(72).optional().nullable(),
  keepExistingPassword: z.boolean().optional(),
});

export const createBirthdayReplySchema = z.object({
  senderLabel: z.string().trim().max(80).optional().nullable(),
  message: z.string().trim().min(1, 'Reply message is required').max(1000),
});

/**
 * Returns the number of calendar days remaining until birthdayDateIso (YYYY-MM-DD)
 * strictly when the birthday date is ahead of today; returns null for today or past dates.
 */
export function getBirthdayCountdownDays(
  birthdayDateIso: string | null | undefined,
  now = new Date(),
): number | null {
  if (!birthdayDateIso || !/^\d{4}-\d{2}-\d{2}$/.test(birthdayDateIso)) return null;
  const [y, m, d] = birthdayDateIso.split('-').map(Number);
  if (!y || !m || !d) return null;

  const targetUtc = Date.UTC(y, m - 1, d);
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
  return diffDays > 0 ? diffDays : null;
}
