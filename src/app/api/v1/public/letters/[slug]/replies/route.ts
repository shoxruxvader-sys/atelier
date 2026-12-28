import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  createCreationReply,
  createCreationReplySchema,
  isShareRevealLocked,
} from '@/lib/creations/engagement-repository';
import { getPublicShareBySlug } from '@/lib/creations/share-repository';
import {
  buildUnlockRateLimitKey,
  consumeServerlessRateLimit,
  extractClientIp,
} from '@/lib/security/rate-limit';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

const PUBLIC_REPLY_LIMIT = 5;
const PUBLIC_REPLY_WINDOW_SECONDS = 10 * 60; // 10 minutes

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const ip = extractClientIp(req);
  const limitKey = `public:reply:${buildUnlockRateLimitKey(ip, slug)}`;
  const rateLimit = await consumeServerlessRateLimit({
    key: limitKey,
    limit: PUBLIC_REPLY_LIMIT,
    windowSeconds: PUBLIC_REPLY_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    const res = apiError(
      'RATE_LIMITED',
      'Too many replies sent. Please wait a few minutes and try again.',
      { retryAfterSeconds: rateLimit.retryAfterSeconds },
    );
    res.headers.set('Retry-After', String(rateLimit.retryAfterSeconds));
    return res;
  }

  const raw = await req.json().catch(() => null);
  const parsed = createCreationReplySchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Please enter a valid reply message.', {
      issues: parsed.error.flatten(),
    });
  }

  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Letter not found or unavailable.');
  }

  const { creation, share } = found;
  const revealAt = (share as { revealAt?: string | null }).revealAt ?? null;
  if (isShareRevealLocked(revealAt)) {
    return apiError('FORBIDDEN', 'This letter is scheduled for a future reveal.');
  }

  if (share.hasPassword) {
    const unlocked =
      Boolean(share.passwordHash) &&
      isRequestUnlockedForSlug(req, slug, share.passwordHash!);
    if (!unlocked) {
      return apiError('FORBIDDEN', 'Unlock this letter before sending a reply.');
    }
  }

  const reply = await createCreationReply({
    creationId: creation.id,
    senderLabel: parsed.data.senderLabel ?? null,
    message: parsed.data.message,
  });

  return NextResponse.json(
    { reply },
    {
      status: 201,
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
