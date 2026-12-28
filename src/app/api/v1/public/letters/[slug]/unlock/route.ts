import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import {
  getPublishedBirthdayLetterByToken,
  listLetterPhotos,
  signLetterPhotos,
} from '@/lib/birthday/repository';
import {
  getPublicShareBySlug,
  isRevealLocked,
  logCreationEvent,
} from '@/lib/creations/share-repository';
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
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const rateLimitKey = buildUnlockRateLimitKey(extractClientIp(req), slug);
  const ipLimitStatus = unlockRateLimiter.check(rateLimitKey);
  const slugLimitStatus = unlockSlugRateLimiter.check(slug);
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
    return apiError('VALIDATION_ERROR', 'Passcode is required');
  }

  // Birthday photo-story letter unlock path
  const birthdayLetter = await getPublishedBirthdayLetterByToken(slug);
  if (birthdayLetter) {
    if (birthdayLetter.hasPassword && birthdayLetter.passwordHash) {
      const valid = await verifyPassword(
        parsed.data.password.trim(),
        birthdayLetter.passwordHash,
      );
      if (!valid) {
        unlockRateLimiter.recordFailure(rateLimitKey);
        unlockSlugRateLimiter.recordFailure(slug);
        return apiError('FORBIDDEN', 'Incorrect passcode');
      }
    }

    unlockRateLimiter.reset(rateLimitKey);
    unlockSlugRateLimiter.reset(slug);

    const rawPhotos = await listLetterPhotos(birthdayLetter.id);
    const photos = await signLetterPhotos(rawPhotos);

    const response = NextResponse.json(
      {
        protected: false,
        kind: 'birthday',
        slug,
        locale: birthdayLetter.locale,
        occasion: 'birthday',
        birthdayLetter: {
          recipientName: birthdayLetter.recipientName,
          senderName: birthdayLetter.senderName,
          birthdayDate: birthdayLetter.birthdayDate,
          wishText: birthdayLetter.wishText,
          musicTrackId: birthdayLetter.musicTrackId,
          musicTrackIds: birthdayLetter.musicTrackIds,
          playerStyle: birthdayLetter.playerStyle,
          locale: birthdayLetter.locale,
          publishedAt: birthdayLetter.updatedAt,
        },
        photos,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );

    if (birthdayLetter.hasPassword && birthdayLetter.passwordHash) {
      response.cookies.set(
        unlockCookieName(slug),
        createUnlockToken(slug, birthdayLetter.passwordHash),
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

  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Letter not found or unavailable');
  }

  const { creation, share } = found;
  if (isRevealLocked(share.revealAt)) {
    return apiError('FORBIDDEN', 'This letter is sealed until its scheduled reveal time.');
  }

  if (share.hasPassword && share.passwordHash) {
    const valid = await verifyPassword(parsed.data.password.trim(), share.passwordHash);
    if (!valid) {
      unlockRateLimiter.recordFailure(rateLimitKey);
      unlockSlugRateLimiter.recordFailure(slug);
      return apiError('FORBIDDEN', 'Incorrect passcode');
    }
  }

  unlockRateLimiter.reset(rateLimitKey);
  unlockSlugRateLimiter.reset(slug);
  await logCreationEvent(creation.id, 'unlocked');

  const response = NextResponse.json({
    protected: false,
    slug: share.slug,
    locale: creation.locale,
    occasion: creation.occasionSlug,
    config: creation.config,
    publishedAt: creation.updatedAt,
  });

  if (share.hasPassword && share.passwordHash) {
    response.cookies.set(
      unlockCookieName(slug),
      createUnlockToken(slug, share.passwordHash),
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
