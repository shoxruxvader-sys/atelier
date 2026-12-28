import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import {
  listBirthdayLettersForActor,
  listBirthdayReplies,
} from '@/lib/birthday/repository';
import {
  createEmptyWeddingRsvpSummary,
  getCreationOpenStats,
  getCreationReplyCounts,
  getWeddingRsvpSummaries,
} from '@/lib/creations/engagement-repository';
import { createCreation, listCreationsForActor } from '@/lib/creations/repository';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  getGuestCookieOptions,
  getGuestTokenHashFromRequest,
  hashGuestToken,
} from '@/lib/security/guest-session';
import {
  enforceDualRateLimit,
  extractClientIp,
} from '@/lib/security/rate-limit';
import { isSupabaseConfigured } from '@/lib/supabase/server';
import { localeSchema } from '@/lib/validation/creation';

const CREATIONS_POST_IP_LIMIT = 30;
const CREATIONS_POST_ACTOR_LIMIT = 20;
const CREATIONS_POST_WINDOW_SECONDS = 10 * 60; // 10 minutes

export async function GET(req: NextRequest) {
  const guestTokenHash = getGuestTokenHashFromRequest(req);
  const user = await getAuthenticatedUser();
  const [items, birthdayLetters] = await Promise.all([
    listCreationsForActor({
      guestTokenHash,
      ownerId: user?.id ?? null,
    }),
    listBirthdayLettersForActor({
      guestTokenHash,
      ownerId: user?.id ?? null,
    }),
  ]);

  const birthdayByCreationId = new Map(
    birthdayLetters
      .filter((b) => Boolean(b.creationId))
      .map((b) => [b.creationId!, b]),
  );

  const creationIds = items.map((item) => item.id);
  const weddingCreationIds = items
    .filter((item) => item.occasionSlug === 'wedding')
    .map((item) => item.id);

  const replyCounts = new Map<string, number>();
  const [, openStatsMap, classicReplyCountsMap, rsvpSummariesMap] = await Promise.all([
    Promise.all(
      birthdayLetters.map(async (b) => {
        const replies = await listBirthdayReplies(b.id);
        replyCounts.set(b.id, replies.length);
      }),
    ),
    getCreationOpenStats(creationIds),
    getCreationReplyCounts(creationIds),
    getWeddingRsvpSummaries(weddingCreationIds),
  ]);

  return NextResponse.json({
    creations: items.map((item) => {
      const bday = birthdayByCreationId.get(item.id);
      const openStats = openStatsMap.get(item.id) ?? { openCount: 0, lastOpenedAt: null };
      const classicReplyCount = classicReplyCountsMap.get(item.id) ?? 0;
      const rsvpSummary =
        item.occasionSlug === 'wedding'
          ? (rsvpSummariesMap.get(item.id) ?? createEmptyWeddingRsvpSummary())
          : null;
      return {
        id: item.id,
        title:
          (bday && bday.recipientName ? bday.recipientName : null) ||
          item.title ||
          item.config.content.title ||
          null,
        occasion: item.occasionSlug,
        locale: item.locale,
        status: item.status,
        version: item.version,
        shareSlug: bday?.shareToken ?? item.shareSlug,
        hasPassword: bday ? bday.hasPassword : item.hasPassword,
        revokedAt: item.revokedAt,
        updatedAt: item.updatedAt,
        birthdayLetterId: bday?.id ?? null,
        replyCount: bday ? (replyCounts.get(bday.id) ?? 0) : 0,
        classicReplyCount,
        openCount: openStats.openCount,
        lastOpenedAt: openStats.lastOpenedAt,
        rsvpSummary,
      };
    }),
    authConfigured: isSupabaseConfigured(),
    user,
  });
}

const postBodySchema = z.object({
  type: z.literal('letter').default('letter'),
  occasion: z.string().min(1).max(64).optional(),
  collectionId: z.string().max(128).nullable().optional(),
  templateId: z.string().max(128).nullable().optional(),
  locale: localeSchema.default('uz'),
});

export async function POST(req: NextRequest) {
  const user = await getAuthenticatedUser();
  const existingGuestTokenHash = !user ? getGuestTokenHashFromRequest(req) : null;

  const rateLimit = await enforceDualRateLimit({
    scope: 'creations:create',
    ip: extractClientIp(req),
    actor: {
      ownerId: user?.id ?? null,
      guestTokenHash: existingGuestTokenHash,
    },
    ipLimit: CREATIONS_POST_IP_LIMIT,
    actorLimit: CREATIONS_POST_ACTOR_LIMIT,
    windowSeconds: CREATIONS_POST_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    const res = apiError(
      'RATE_LIMITED',
      'Too many letters created. Please wait a moment and try again.',
      { retryAfterSeconds: rateLimit.retryAfterSeconds },
    );
    res.headers.set('Retry-After', String(rateLimit.retryAfterSeconds));
    return res;
  }

  let body: unknown = {};
  try {
    body = await req.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body.');
  }

  const parsed = postBodySchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid creation parameters.', {
      issues: parsed.error.flatten(),
    });
  }

  let rawToken = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  let isNewCookie = false;
  if (!user && (!rawToken || rawToken.length < 32)) {
    rawToken = generateGuestToken();
    isNewCookie = true;
  }

  const guestTokenHash = !user && rawToken ? hashGuestToken(rawToken) : null;
  const { creation, storage } = await createCreation({
    ownerId: user?.id ?? null,
    guestTokenHash,
    locale: parsed.data.locale,
    occasionSlug: parsed.data.occasion,
    collectionId: parsed.data.collectionId,
    templateId: parsed.data.templateId,
  });

  const res = NextResponse.json(
    {
      id: creation.id,
      status: creation.status,
      version: creation.version,
      config: creation.config,
      createdAt: creation.createdAt,
      updatedAt: creation.updatedAt,
      storage,
    },
    { status: 201 }
  );

  if (isNewCookie && rawToken) {
    res.cookies.set(GUEST_COOKIE_NAME, rawToken, getGuestCookieOptions());
  }

  return res;
}
