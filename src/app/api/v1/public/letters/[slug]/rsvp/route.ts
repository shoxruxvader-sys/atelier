import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  createWeddingRsvp,
  createWeddingRsvpSchema,
  isShareRevealLocked,
} from '@/lib/creations/engagement-repository';
import { getPublicShareBySlug } from '@/lib/creations/share-repository';
import {
  buildUnlockRateLimitKey,
  consumeServerlessRateLimit,
  extractClientIp,
} from '@/lib/security/rate-limit';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

const PUBLIC_RSVP_LIMIT = 5;
const PUBLIC_RSVP_WINDOW_SECONDS = 10 * 60; // 10 minutes

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const ip = extractClientIp(req);
  const limitKey = `public:rsvp:${buildUnlockRateLimitKey(ip, slug)}`;
  const rateLimit = await consumeServerlessRateLimit({
    key: limitKey,
    limit: PUBLIC_RSVP_LIMIT,
    windowSeconds: PUBLIC_RSVP_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    const res = apiError(
      'RATE_LIMITED',
      'Too many RSVP submissions. Please wait a few minutes and try again.',
      { retryAfterSeconds: rateLimit.retryAfterSeconds },
    );
    res.headers.set('Retry-After', String(rateLimit.retryAfterSeconds));
    return res;
  }

  const raw = await req.json().catch(() => null);
  const parsed = createWeddingRsvpSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Please enter valid RSVP details.', {
      issues: parsed.error.flatten(),
    });
  }

  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Wedding invitation not found or unavailable.');
  }

  const { creation, share } = found;
  const revealAt = (share as { revealAt?: string | null }).revealAt ?? null;
  if (isShareRevealLocked(revealAt)) {
    return apiError('FORBIDDEN', 'This invitation is scheduled for a future reveal.');
  }

  if (share.hasPassword) {
    const unlocked =
      Boolean(share.passwordHash) &&
      isRequestUnlockedForSlug(req, slug, share.passwordHash!);
    if (!unlocked) {
      return apiError('FORBIDDEN', 'Unlock this invitation before submitting your RSVP.');
    }
  }

  if (creation.occasionSlug !== 'wedding') {
    return apiError('VALIDATION_ERROR', 'RSVP is only available for wedding invitations.');
  }

  const rsvp = await createWeddingRsvp({
    creationId: creation.id,
    guestName: parsed.data.guestName,
    attendance: parsed.data.attendance,
    guestCount: parsed.data.guestCount,
    mailingAddress: parsed.data.mailingAddress,
    note: parsed.data.note,
  });

  return NextResponse.json(
    { rsvp },
    {
      status: 201,
      headers: { 'Cache-Control': 'private, no-store' },
    },
  );
}
