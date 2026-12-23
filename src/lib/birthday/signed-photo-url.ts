import crypto from 'node:crypto';
import { BIRTHDAY_SIGNED_URL_TTL_SECONDS } from '@/lib/validation/birthday';

const DEV_FALLBACK_SECRET = 'atelier-local-birthday-photo-dev-secret-do-not-use-in-prod';

function getPhotoSigningSecret(): string {
  const configured =
    process.env.GUEST_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (configured.length >= 16) return configured;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('GUEST_SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY must be set in production');
  }
  return DEV_FALLBACK_SECRET;
}

/**
 * Generates an unguessable share token with 128 bits of cryptographic randomness
 * (16 CSPRNG bytes encoded as 22 URL-safe base64url characters).
 */
export function generateBirthdayShareToken(): string {
  return crypto.randomBytes(16).toString('base64url');
}

function computePhotoSignature(photoId: string, expiresAtSec: number): string {
  return crypto
    .createHmac('sha256', getPhotoSigningSecret())
    .update(`birthday-photo:${photoId}:${expiresAtSec}`)
    .digest('base64url');
}

export function buildSignedDevPhotoUrl(
  photoId: string,
  ttlSeconds = BIRTHDAY_SIGNED_URL_TTL_SECONDS,
  nowMs = Date.now(),
): string {
  const exp = Math.floor(nowMs / 1000) + ttlSeconds;
  const sig = computePhotoSignature(photoId, exp);
  return `/api/v1/birthday/photos/${encodeURIComponent(photoId)}?exp=${exp}&sig=${encodeURIComponent(sig)}`;
}

export function verifySignedDevPhotoParams(
  photoId: string,
  expParam: string | null,
  sigParam: string | null,
  nowMs = Date.now(),
): boolean {
  if (!photoId || !expParam || !sigParam) return false;
  if (!/^\d+$/.test(expParam)) return false;
  const exp = Number(expParam);
  const nowSec = Math.floor(nowMs / 1000);
  if (!Number.isFinite(exp) || exp <= nowSec) return false;

  const expected = computePhotoSignature(photoId, exp);
  const a = Buffer.from(sigParam, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export { getBirthdayCountdownDays } from '@/lib/validation/birthday';
