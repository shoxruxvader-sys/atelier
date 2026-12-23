import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  createBirthdayReply,
  getPublishedBirthdayLetterByToken,
} from '@/lib/birthday/repository';
import {
  birthdayReplyRateLimiter,
  buildUnlockRateLimitKey,
  extractClientIp,
} from '@/lib/security/rate-limit';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';
import { createBirthdayReplySchema } from '@/lib/validation/birthday';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const limitKey = buildUnlockRateLimitKey(extractClientIp(req), `reply:${token}`);
  const limitStatus = birthdayReplyRateLimiter.check(limitKey);
  if (!limitStatus.allowed) {
    const res = apiError('RATE_LIMITED', 'Too many replies sent. Please wait a moment.', {
      retryAfterSeconds: limitStatus.retryAfterSeconds,
    });
    res.headers.set('Retry-After', String(limitStatus.retryAfterSeconds));
    return res;
  }

  const raw = await req.json().catch(() => null);
  const parsed = createBirthdayReplySchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Please enter a short reply message.');
  }

  const letter = await getPublishedBirthdayLetterByToken(token);
  if (!letter) {
    return apiError('NOT_FOUND', 'Birthday letter not found or unavailable.');
  }

  if (letter.hasPassword) {
    const unlocked =
      Boolean(letter.passwordHash) &&
      isRequestUnlockedForSlug(req, token, letter.passwordHash!);
    if (!unlocked) {
      return apiError('FORBIDDEN', 'Unlock this letter before sending a reply.');
    }
  }

  birthdayReplyRateLimiter.recordFailure(limitKey);
  const reply = await createBirthdayReply({
    letterId: letter.id,
    senderLabel: parsed.data.senderLabel || letter.recipientName || null,
    message: parsed.data.message,
  });

  return NextResponse.json({ reply }, { status: 201 });
}
