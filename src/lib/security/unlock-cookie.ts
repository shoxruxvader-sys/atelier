import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

const FALLBACK_DEV_SECRET = 'atelier-local-dev-unlock-secret';

function getUnlockSecret(): string {
  const secret = process.env.GUEST_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (secret) return secret;
  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'Missing GUEST_SESSION_SECRET (or SUPABASE_SERVICE_ROLE_KEY) in production for unlock cookie signing',
    );
  }
  return FALLBACK_DEV_SECRET;
}

export function unlockCookieName(slug: string): string {
  const safe = slug.replace(/[^a-zA-Z0-9_-]/g, '');
  return `atelier_unlock_${safe}`;
}

// The signature covers the password hash, so changing the passcode locks old visitors out.
export function createUnlockToken(slug: string, passwordHash: string): string {
  const exp = Date.now() + 1000 * 60 * 60 * 24 * 7; // 7 days
  const payload = `${slug}.${exp}`;
  const sig = crypto
    .createHmac('sha256', getUnlockSecret())
    .update(`${payload}.${passwordHash}`)
    .digest('hex');
  return `${payload}.${sig}`;
}

export function verifyUnlockToken(
  slug: string,
  token: string | undefined,
  passwordHash: string,
): boolean {
  if (!token) return false;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  const [tokenSlug, expStr, sig] = parts;
  if (tokenSlug !== slug) return false;
  if (!/^[0-9a-f]{64}$/i.test(sig)) return false;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp < Date.now()) return false;

  const expected = crypto
    .createHmac('sha256', getUnlockSecret())
    .update(`${tokenSlug}.${expStr}.${passwordHash}`)
    .digest('hex');

  const a = Buffer.from(sig, 'hex');
  const b = Buffer.from(expected, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function isRequestUnlockedForSlug(
  req: NextRequest,
  slug: string,
  passwordHash: string,
): boolean {
  const token = req.cookies.get(unlockCookieName(slug))?.value;
  return verifyUnlockToken(slug, token, passwordHash);
}
