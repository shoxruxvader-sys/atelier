import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  createCreationReplySchema,
  createWeddingRsvpSchema,
  getCreationOpenStats,
  getCreationReplyCounts,
  getWeddingRsvpSummaries,
  isShareRevealLocked,
  summarizeWeddingRsvps,
} from '@/lib/creations/engagement-repository';
import { createCreation, updateCreationWithVersion } from '@/lib/creations/repository';
import {
  getPublicShareBySlug,
  logCreationEvent,
  publishCreationForGuest,
} from '@/lib/creations/share-repository';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  hashGuestToken,
} from '@/lib/security/guest-session';
import { resetServerlessRateLimitMemory } from '@/lib/security/rate-limit';
import { createUnlockToken, unlockCookieName } from '@/lib/security/unlock-cookie';
import { POST as postPublicRsvp } from '@/app/api/v1/public/letters/[slug]/rsvp/route';
import { POST as postPublicReply } from '@/app/api/v1/public/letters/[slug]/replies/route';
import { GET as getOwnerRsvps } from '@/app/api/v1/creations/[id]/rsvps/route';
import { GET as getOwnerReplies } from '@/app/api/v1/creations/[id]/replies/route';
import { GET as getOwnerCreations } from '@/app/api/v1/creations/route';

function makeGuestCookieRequest(
  url: string,
  rawToken: string,
  extraHeaders?: Record<string, string>,
): NextRequest {
  return new NextRequest(url, {
    headers: {
      cookie: `${GUEST_COOKIE_NAME}=${rawToken}`,
      ...(extraHeaders ?? {}),
    },
  });
}

describe('Wedding RSVP, classic replies & read-receipt engagement flow', () => {
  beforeEach(() => {
    resetServerlessRateLimitMemory();
  });

  it('validates RSVP & reply schemas, reveal lock helper, and RSVP summary math', () => {
    expect(
      createWeddingRsvpSchema.safeParse({
        guestName: 'Dilshod Karimov',
        attendance: 'attending',
        guestCount: 3,
        note: 'Baxtli bo‘linglar!',
      }).success,
    ).toBe(true);

    expect(
      createWeddingRsvpSchema.safeParse({
        guestName: '   ',
        attendance: 'attending',
        guestCount: 1,
      }).success,
    ).toBe(false);

    expect(
      createWeddingRsvpSchema.safeParse({
        guestName: 'Guest',
        attendance: 'attending',
        guestCount: 25,
      }).success,
    ).toBe(false);

    expect(
      createCreationReplySchema.safeParse({
        senderLabel: 'Madina',
        message: 'Thank you so much for this letter!',
      }).success,
    ).toBe(true);

    expect(
      createCreationReplySchema.safeParse({
        message: '   ',
      }).success,
    ).toBe(false);

    const now = Date.UTC(2026, 5, 1, 12, 0, 0);
    expect(isShareRevealLocked(null, now)).toBe(false);
    expect(isShareRevealLocked(new Date(now - 60_000).toISOString(), now)).toBe(false);
    expect(isShareRevealLocked(new Date(now + 60_000).toISOString(), now)).toBe(true);

    expect(
      summarizeWeddingRsvps([
        { attendance: 'attending', guestCount: 2 },
        { attendance: 'attending', guestCount: 4 },
        { attendance: 'maybe', guestCount: 3 },
        { attendance: 'declined', guestCount: 2 },
      ]),
    ).toEqual({
      totalResponses: 4,
      attendingGuests: 6,
      attendingCount: 2,
      declinedCount: 1,
      maybeCount: 1,
    });
  });

  it('submits wedding RSVPs, enforces occasion/password/rate-limit, and gates owner-only GET', async () => {
    const ownerToken = generateGuestToken();
    const ownerHash = hashGuestToken(ownerToken);
    const strangerToken = generateGuestToken();

    const { creation: weddingCreation } = await createCreation({
      guestTokenHash: ownerHash,
      locale: 'uz',
      occasionSlug: 'wedding',
    });

    const pub = await publishCreationForGuest({
      creationId: weddingCreation.id,
      guestTokenHash: ownerHash,
      password: 'wedding2026',
    });
    expect(pub.ok).toBe(true);
    if (!pub.ok) return;

    const share = await getPublicShareBySlug(pub.slug);
    expect(share).not.toBeNull();
    const unlockToken = createUnlockToken(pub.slug, share!.share.passwordHash!);

    // Locked passcode-protected wedding rejects RSVP with 403
    const lockedRes = await postPublicRsvp(
      new NextRequest(`http://localhost/api/v1/public/letters/${pub.slug}/rsvp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-real-ip': '203.0.113.10',
        },
        body: JSON.stringify({
          guestName: 'Aziza',
          attendance: 'attending',
          guestCount: 2,
        }),
      }),
      { params: Promise.resolve({ slug: pub.slug }) },
    );
    expect(lockedRes.status).toBe(403);

    // Unlocked RSVP submissions succeed
    const rsvpPayloads = [
      { guestName: 'Aziza', attendance: 'attending', guestCount: 2, note: 'Tabriklayman!' },
      { guestName: 'Bobur', attendance: 'attending', guestCount: 3, note: '' },
      { guestName: 'Sardor', attendance: 'maybe', guestCount: 1, note: 'Harakat qilaman' },
      { guestName: 'Malika', attendance: 'declined', guestCount: 1, note: 'Safardaman' },
    ];

    for (const payload of rsvpPayloads) {
      const res = await postPublicRsvp(
        new NextRequest(`http://localhost/api/v1/public/letters/${pub.slug}/rsvp`, {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'x-real-ip': '203.0.113.10',
            cookie: `${unlockCookieName(pub.slug)}=${unlockToken}`,
          },
          body: JSON.stringify(payload),
        }),
        { params: Promise.resolve({ slug: pub.slug }) },
      );
      expect(res.status).toBe(201);
      const body = (await res.json()) as { rsvp: { guestName: string; attendance: string } };
      expect(body.rsvp.guestName).toBe(payload.guestName);
    }

    // 6th submission from same IP+slug (1 locked + 4 unlocked = 5 already consumed) hits 429
    const rateLimitedRes = await postPublicRsvp(
      new NextRequest(`http://localhost/api/v1/public/letters/${pub.slug}/rsvp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-real-ip': '203.0.113.10',
          cookie: `${unlockCookieName(pub.slug)}=${unlockToken}`,
        },
        body: JSON.stringify({
          guestName: 'Too Many',
          attendance: 'attending',
          guestCount: 1,
        }),
      }),
      { params: Promise.resolve({ slug: pub.slug }) },
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(Number(rateLimitedRes.headers.get('retry-after'))).toBeGreaterThan(0);

    // Owner-only GET gating: unauthenticated -> 401
    const unauthGet = await getOwnerRsvps(
      new NextRequest(`http://localhost/api/v1/creations/${weddingCreation.id}/rsvps`),
      { params: Promise.resolve({ id: weddingCreation.id }) },
    );
    expect(unauthGet.status).toBe(401);

    // Stranger guest -> 403
    const strangerGet = await getOwnerRsvps(
      makeGuestCookieRequest(
        `http://localhost/api/v1/creations/${weddingCreation.id}/rsvps`,
        strangerToken,
      ),
      { params: Promise.resolve({ id: weddingCreation.id }) },
    );
    expect(strangerGet.status).toBe(403);

    // Owner -> 200 with full list & accurate summary
    const ownerGet = await getOwnerRsvps(
      makeGuestCookieRequest(
        `http://localhost/api/v1/creations/${weddingCreation.id}/rsvps`,
        ownerToken,
      ),
      { params: Promise.resolve({ id: weddingCreation.id }) },
    );
    expect(ownerGet.status).toBe(200);
    const ownerBody = (await ownerGet.json()) as {
      rsvps: Array<{ guestName: string }>;
      summary: {
        totalResponses: number;
        attendingGuests: number;
        attendingCount: number;
        declinedCount: number;
        maybeCount: number;
      };
    };
    expect(ownerBody.rsvps).toHaveLength(4);
    expect(ownerBody.summary).toEqual({
      totalResponses: 4,
      attendingGuests: 5,
      attendingCount: 2,
      declinedCount: 1,
      maybeCount: 1,
    });

    const summariesMap = await getWeddingRsvpSummaries([weddingCreation.id]);
    expect(summariesMap.get(weddingCreation.id)).toEqual(ownerBody.summary);
  });

  it('rejects RSVP on non-wedding letters, accepts classic replies, enforces owner gating, and aggregates open stats', async () => {
    const ownerToken = generateGuestToken();
    const ownerHash = hashGuestToken(ownerToken);
    const strangerToken = generateGuestToken();

    const { creation: loveLetter } = await createCreation({
      guestTokenHash: ownerHash,
      locale: 'en',
      occasionSlug: 'love',
    });

    await updateCreationWithVersion({
      id: loveLetter.id,
      guestTokenHash: ownerHash,
      expectedVersion: 1,
      configPatch: {
        content: {
          title: 'Evening Letter',
          recipient: 'Dearest',
          body: 'Thinking of you always.',
          signature: 'Yours',
        },
      },
    });

    const pub = await publishCreationForGuest({
      creationId: loveLetter.id,
      guestTokenHash: ownerHash,
    });
    expect(pub.ok).toBe(true);
    if (!pub.ok) return;

    // RSVP on a love letter is rejected with 400
    const nonWeddingRsvp = await postPublicRsvp(
      new NextRequest(`http://localhost/api/v1/public/letters/${pub.slug}/rsvp`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-real-ip': '203.0.113.20',
        },
        body: JSON.stringify({
          guestName: 'Test',
          attendance: 'attending',
          guestCount: 1,
        }),
      }),
      { params: Promise.resolve({ slug: pub.slug }) },
    );
    expect(nonWeddingRsvp.status).toBe(400);

    // Classic letter reply succeeds -> 201
    const replyRes = await postPublicReply(
      new NextRequest(`http://localhost/api/v1/public/letters/${pub.slug}/replies`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-real-ip': '203.0.113.21',
        },
        body: JSON.stringify({
          senderLabel: 'Laylo',
          message: 'This made my entire week, thank you!',
        }),
      }),
      { params: Promise.resolve({ slug: pub.slug }) },
    );
    expect(replyRes.status).toBe(201);
    const replyJson = (await replyRes.json()) as {
      reply: { senderLabel: string | null; message: string };
    };
    expect(replyJson.reply.senderLabel).toBe('Laylo');
    expect(replyJson.reply.message).toBe('This made my entire week, thank you!');

    // Owner-only GET replies: stranger -> 403, owner -> 200
    const strangerReplies = await getOwnerReplies(
      makeGuestCookieRequest(
        `http://localhost/api/v1/creations/${loveLetter.id}/replies`,
        strangerToken,
      ),
      { params: Promise.resolve({ id: loveLetter.id }) },
    );
    expect(strangerReplies.status).toBe(403);

    const ownerReplies = await getOwnerReplies(
      makeGuestCookieRequest(
        `http://localhost/api/v1/creations/${loveLetter.id}/replies`,
        ownerToken,
      ),
      { params: Promise.resolve({ id: loveLetter.id }) },
    );
    expect(ownerReplies.status).toBe(200);
    const repliesPayload = (await ownerReplies.json()) as {
      replies: Array<{ senderLabel: string | null; message: string }>;
    };
    expect(repliesPayload.replies).toHaveLength(1);
    expect(repliesPayload.replies[0]?.senderLabel).toBe('Laylo');

    // Open-event aggregation (opened events counted, other event types ignored)
    await logCreationEvent(loveLetter.id, 'opened');
    await logCreationEvent(loveLetter.id, 'music_played');
    await logCreationEvent(loveLetter.id, 'opened');

    const openStatsMap = await getCreationOpenStats([loveLetter.id]);
    const stats = openStatsMap.get(loveLetter.id);
    expect(stats?.openCount).toBe(2);
    expect(stats?.lastOpenedAt).toBeTruthy();

    const replyCountMap = await getCreationReplyCounts([loveLetter.id]);
    expect(replyCountMap.get(loveLetter.id)).toBe(1);

    // GET /api/v1/creations includes openCount, lastOpenedAt, classicReplyCount, rsvpSummary
    const listRes = await getOwnerCreations(
      makeGuestCookieRequest('http://localhost/api/v1/creations', ownerToken),
    );
    expect(listRes.status).toBe(200);
    const listJson = (await listRes.json()) as {
      creations: Array<{
        id: string;
        openCount: number;
        lastOpenedAt: string | null;
        classicReplyCount: number;
        rsvpSummary: unknown;
      }>;
    };
    const listed = listJson.creations.find((c) => c.id === loveLetter.id);
    expect(listed).toBeDefined();
    expect(listed?.openCount).toBe(2);
    expect(listed?.lastOpenedAt).toBeTruthy();
    expect(listed?.classicReplyCount).toBe(1);
    expect(listed?.rsvpSummary).toBeNull();
  });
});
