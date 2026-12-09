import crypto from 'node:crypto';
import type { NextRequest } from 'next/server';

export const GUEST_COOKIE_NAME = 'atelier_guest_session';
export const GUEST_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

/**
 * Generates a high-entropy random guest token.
 * Store only its SHA-256 hash on the server; keep the raw token in an HttpOnly cookie.
 */
export function generateGuestToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function hashGuestToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function verifyGuestTokenHash(rawToken: string, expectedHash: string): boolean {
  const actualHash = hashGuestToken(rawToken);
  const a = Buffer.from(actualHash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function getGuestCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: GUEST_COOKIE_MAX_AGE_SECONDS,
  };
}

export function getGuestTokenHashFromRequest(req: NextRequest): string | null {
  const rawToken = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 32) return null;
  return hashGuestToken(rawToken);
}
