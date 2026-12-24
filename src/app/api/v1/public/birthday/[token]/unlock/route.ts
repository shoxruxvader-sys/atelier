import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import {
  getPublishedBirthdayLetterByToken,
  listLetterPhotos,
  signLetterPhotos,
} from '@/lib/birthday/repository';
import { verifyPassword } from '@/lib/security/password';
import {
  buildUnlockRateLimitKey,
  extractClientIp,
  unlockRateLimiter,
  unlockSlugRateLimiter,
} from '@/lib/security/rate-limit';
import { createUnlockToken, unlockCookieName } from '@/lib/security/unlock-cookie';

const unlockSchema = z.object({
  password: z.string().min(1).max(72),
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const rateLimitKey = buildUnlockRateLimitKey(extractClientIp(req), token);
  const ipLimitStatus = unlockRateLimiter.check(rateLimitKey);
  const slugLimitStatus = unlockSlugRateLimiter.check(token);
  if (!ipLimitStatus.allowed || !slugLimitStatus.allowed) {
    const retryAfterSeconds = Math.max(
      ipLimitStatus.retryAfterSeconds,
      slugLimitStatus.retryAfterSeconds,
    );
    const res = apiError(
      'RATE_LIMITED',
      'Too many failed passcode attempts. Please try again later.',
      { retryAfterSeconds },
    );
    res.headers.set('Retry-After', String(retryAfterSeconds));
    return res;
  }

  const raw = await req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Passcode is required.');
  }

  const letter = await getPublishedBirthdayLetterByToken(token);
  if (!letter) {
    return apiError('NOT_FOUND', 'Birthday letter not found or unavailable.');
  }

  if (letter.hasPassword && letter.passwordHash) {
    const valid = await verifyPassword(parsed.data.password.trim(), letter.passwordHash);
    if (!valid) {
      unlockRateLimiter.recordFailure(rateLimitKey);
      unlockSlugRateLimiter.recordFailure(token);
      return apiError('FORBIDDEN', 'Incorrect passcode.');
    }
  }

  unlockRateLimiter.reset(rateLimitKey);
  unlockSlugRateLimiter.reset(token);

  const rawPhotos = await listLetterPhotos(letter.id);
  const photos = await signLetterPhotos(rawPhotos);

  const response = NextResponse.json(
    {
      protected: false,
      kind: 'birthday',
      token,
      locale: letter.locale,
      letter: {
        recipientName: letter.recipientName,
        senderName: letter.senderName,
        birthdayDate: letter.birthdayDate,
        wishText: letter.wishText,
        musicTrackId: letter.musicTrackId,
        musicTrackIds: letter.musicTrackIds,
        playerStyle: letter.playerStyle,
        locale: letter.locale,
        publishedAt: letter.updatedAt,
      },
      photos,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );

  if (letter.hasPassword && letter.passwordHash) {
    response.cookies.set(
      unlockCookieName(token),
      createUnlockToken(token, letter.passwordHash),
      {
        httpOnly: true,
        sameSite: 'lax',
        secure: process.env.NODE_ENV === 'production',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      },
    );
  }

  return response;
}
