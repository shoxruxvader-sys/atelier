import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it } from 'vitest';
import { GET as getCronCleanup, POST as postCronCleanup } from '@/app/api/cron/cleanup-drafts/route';
import { POST as postPublishRoute } from '@/app/api/v1/creations/[id]/publish/route';
import { GET as getPublicLetterRoute } from '@/app/api/v1/public/letters/[slug]/route';
import { POST as postPublicUnlockRoute } from '@/app/api/v1/public/letters/[slug]/unlock/route';
import {
  isStaleEmptyDraftCandidate,
  normalizeCleanupDays,
  verifyCronBearerToken,
} from '@/lib/creations/draft-cleanup';
import { saveAudioMedia } from '@/lib/creations/media-repository';
import {
  createCreation,
  deleteCreationForActor,
  getCreationById,
  getDevDb,
  updateCreationWithVersion,
} from '@/lib/creations/repository';
import {
  getShareMetaForCreation,
  isRevealLocked,
  publishCreationForGuest,
} from '@/lib/creations/share-repository';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  hashGuestToken,
} from '@/lib/security/guest-session';
import { isValidFutureRevealAt } from '@/lib/validation/creation';

const ORIGINAL_CRON_SECRET = process.env.CRON_SECRET;

afterEach(() => {
  if (ORIGINAL_CRON_SECRET === undefined) {
    delete process.env.CRON_SECRET;
  } else {
    process.env.CRON_SECRET = ORIGINAL_CRON_SECRET;
  }
});

describe('Time Capsule validation & server-side reveal locking', () => {
  it('validates future ISO-8601 revealAt strings and computes isRevealLocked accurately', () => {
    const now = 1_780_000_000_000;
    const futureIso = new Date(now + 60 * 60 * 1000).toISOString();
    const pastIso = new Date(now - 60 * 1000).toISOString();
    const tooFarIso = new Date(now + 10 * 365 * 24 * 60 * 60 * 1000).toISOString();

    expect(isValidFutureRevealAt(futureIso, now)).toBe(true);
    expect(isValidFutureRevealAt(pastIso, now)).toBe(false);
    expect(isValidFutureRevealAt(new Date(now).toISOString(), now)).toBe(false);
    expect(isValidFutureRevealAt(tooFarIso, now)).toBe(false);
    expect(isValidFutureRevealAt('2028-05-01T12:00', now)).toBe(false); // missing timezone
    expect(isValidFutureRevealAt('not-a-date', now)).toBe(false);

    expect(isRevealLocked(futureIso, now)).toBe(true);
    expect(isRevealLocked(pastIso, now)).toBe(false);
    expect(isRevealLocked(null, now)).toBe(false);
    expect(isRevealLocked(undefined, now)).toBe(false);
  });

  it('hides letter config server-side while scheduled, blocks /unlock bypass, and reveals + logs opened once revealAt passes', async () => {
    const rawGuestToken = generateGuestToken();
    const guestHash = hashGuestToken(rawGuestToken);
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });

    try {
      await updateCreationWithVersion({
        id: creation.id,
        guestTokenHash: guestHash,
        expectedVersion: 1,
        configPatch: {
          content: {
            title: 'Kelajakka maktub',
            recipient: 'Aziza',
            body: 'Bu maxfiy vaqt kapsulasi matni — vaqtidan oldin ko‘rinmasligi shart!',
            signature: 'Ali',
          },
        },
      });

      // Past revealAt is rejected with HTTP 400
      const pastReq = new NextRequest(
        `http://localhost:3000/api/v1/creations/${creation.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: JSON.stringify({
            revealAt: new Date(Date.now() - 3600_000).toISOString(),
          }),
        },
      );
      const pastRes = await postPublishRoute(pastReq, {
        params: Promise.resolve({ id: creation.id }),
      });
      expect(pastRes.status).toBe(400);

      // Future revealAt succeeds and persists in share_links.reveal_at
      const futureIso = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const pubReq = new NextRequest(
        `http://localhost:3000/api/v1/creations/${creation.id}/publish`,
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            cookie: `${GUEST_COOKIE_NAME}=${rawGuestToken}`,
          },
          body: JSON.stringify({ revealAt: futureIso }),
        },
      );
      const pubRes = await postPublishRoute(pubReq, {
        params: Promise.resolve({ id: creation.id }),
      });
      expect(pubRes.status).toBe(200);
      const pubJson = (await pubRes.json()) as { slug: string; revealAt: string | null };
      expect(pubJson.revealAt).toBe(futureIso);

      const meta = await getShareMetaForCreation(creation.id);
      expect(meta?.revealAt).toBe(futureIso);

      // Public GET MUST return scheduled: true WITHOUT config or letter body
      const lockedGetReq = new NextRequest(
        `http://localhost:3000/api/v1/public/letters/${pubJson.slug}`,
      );
      const lockedGetRes = await getPublicLetterRoute(lockedGetReq, {
        params: Promise.resolve({ slug: pubJson.slug }),
      });
      expect(lockedGetRes.status).toBe(200);
      const lockedPayload = (await lockedGetRes.json()) as Record<string, unknown>;
      expect(lockedPayload).toMatchObject({
        protected: false,
        scheduled: true,
        revealAt: futureIso,
        slug: pubJson.slug,
        locale: 'uz',
        occasion: 'love',
      });
      expect(lockedPayload.config).toBeUndefined();
      expect(JSON.stringify(lockedPayload)).not.toContain('maxfiy vaqt kapsulasi');

      // Unlock endpoint MUST refuse bypass while scheduled-locked
      const bypassUnlockReq = new NextRequest(
        `http://localhost:3000/api/v1/public/letters/${pubJson.slug}/unlock`,
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ password: 'any-passcode' }),
        },
      );
      const bypassUnlockRes = await postPublicUnlockRoute(bypassUnlockReq, {
        params: Promise.resolve({ slug: pubJson.slug }),
      });
      expect(bypassUnlockRes.status).toBe(403);

      // Simulate revealAt passing (update column directly in SQLite dev DB)
      const db = getDevDb();
      db.prepare('UPDATE share_links SET reveal_at = ? WHERE creation_id = ?').run(
        new Date(Date.now() - 10_000).toISOString(),
        creation.id,
      );

      const openGetRes = await getPublicLetterRoute(
        new NextRequest(`http://localhost:3000/api/v1/public/letters/${pubJson.slug}`),
        { params: Promise.resolve({ slug: pubJson.slug }) },
      );
      expect(openGetRes.status).toBe(200);
      const openPayload = (await openGetRes.json()) as {
        protected: boolean;
        scheduled?: boolean;
        config?: { content?: { body?: string } };
      };
      expect(openPayload.protected).toBe(false);
      expect(openPayload.scheduled).toBe(false);
      expect(openPayload.config?.content?.body).toContain('maxfiy vaqt kapsulasi');

      // Verify an 'opened' event was recorded in creation_events
      const openEvents = db
        .prepare(
          "SELECT COUNT(1) AS cnt FROM creation_events WHERE creation_id = ? AND event_type = 'opened'",
        )
        .get(creation.id) as { cnt: number };
      expect(Number(openEvents.cnt)).toBeGreaterThanOrEqual(1);
    } finally {
      await deleteCreationForActor(creation.id, { guestTokenHash: guestHash, ownerId: null });
    }
  });
});

describe('Draft cleanup cron auth, safety floor, dryRun, and storage pruning', () => {
  it('enforces CRON_SECRET auth (503 unset, 401 invalid) and 14-day minimum safety floor', async () => {
    delete process.env.CRON_SECRET;
    const res503 = await getCronCleanup(
      new NextRequest('http://localhost:3000/api/cron/cleanup-drafts?dryRun=true'),
    );
    expect(res503.status).toBe(503);

    process.env.CRON_SECRET = 'super-secret-cron-token-12345';
    const res401Missing = await getCronCleanup(
      new NextRequest('http://localhost:3000/api/cron/cleanup-drafts?dryRun=true'),
    );
    expect(res401Missing.status).toBe(401);

    const res401Wrong = await postCronCleanup(
      new NextRequest('http://localhost:3000/api/cron/cleanup-drafts?dryRun=true', {
        method: 'POST',
        headers: { authorization: 'Bearer wrong-token' },
      }),
    );
    expect(res401Wrong.status).toBe(401);

    expect(verifyCronBearerToken('Bearer super-secret-cron-token-12345', 'super-secret-cron-token-12345')).toBe(true);
    expect(verifyCronBearerToken('Bearer super-secret-cron-token-1234', 'super-secret-cron-token-12345')).toBe(false);

    // Safety floor: anything below 14 clamps to 14
    expect(normalizeCleanupDays('1')).toBe(14);
    expect(normalizeCleanupDays('0')).toBe(14);
    expect(normalizeCleanupDays('-5')).toBe(14);
    expect(normalizeCleanupDays(undefined)).toBe(45);
    expect(normalizeCleanupDays('60')).toBe(60);

    // Pure predicate rejects published, non-empty, share-linked, or fresh drafts
    const cutoffMs = Date.now() - 45 * 24 * 60 * 60 * 1000;
    const oldIso = new Date(cutoffMs - 86_400_000).toISOString();
    expect(
      isStaleEmptyDraftCandidate(
        {
          id: '1',
          status: 'draft',
          title: null,
          config: { content: { title: '', recipient: '', body: '', signature: '' } },
          updatedAt: oldIso,
          hasShareLink: false,
        },
        cutoffMs,
      ),
    ).toBe(true);
    expect(
      isStaleEmptyDraftCandidate(
        {
          id: '2',
          status: 'published',
          title: null,
          config: { content: { title: '', recipient: '', body: '', signature: '' } },
          updatedAt: oldIso,
          hasShareLink: false,
        },
        cutoffMs,
      ),
    ).toBe(false);
    expect(
      isStaleEmptyDraftCandidate(
        {
          id: '3',
          status: 'draft',
          title: 'Has title',
          config: { content: { title: '', recipient: '', body: '', signature: '' } },
          updatedAt: oldIso,
          hasShareLink: false,
        },
        cutoffMs,
      ),
    ).toBe(false);
    expect(
      isStaleEmptyDraftCandidate(
        {
          id: '4',
          status: 'draft',
          title: null,
          config: { content: { title: '', recipient: '', body: '', signature: '' } },
          updatedAt: oldIso,
          hasShareLink: true,
        },
        cutoffMs,
      ),
    ).toBe(false);
  });

  it('supports dryRun and deletes ONLY old empty drafts (plus media) while sparing published, non-empty, and recent drafts', async () => {
    process.env.CRON_SECRET = 'cron-test-secret-999';
    const guestHash = `cron-guest-${crypto.randomUUID()}`;
    const db = getDevDb();

    const sixtyDaysAgo = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();

    // 1. Eligible stale empty draft WITH attached media file
    const { creation: staleEmpty } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });
    const staleMedia = await saveAudioMedia({
      creationId: staleEmpty.id,
      buffer: Buffer.from('ID3-stale-draft-audio'),
      mimeType: 'audio/mpeg',
    });
    const staleMediaPath = path.join(process.cwd(), 'data', 'media', staleMedia.storagePath);
    db.prepare('UPDATE creations SET updated_at = ? WHERE id = ?').run(sixtyDaysAgo, staleEmpty.id);

    // 2. Old draft WITH user body (MUST BE PRESERVED)
    const { creation: staleWithBody } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });
    await updateCreationWithVersion({
      id: staleWithBody.id,
      guestTokenHash: guestHash,
      expectedVersion: 1,
      configPatch: {
        content: { title: '', recipient: '', body: 'Keep my draft text!', signature: '' },
      },
    });
    db.prepare('UPDATE creations SET updated_at = ? WHERE id = ?').run(
      sixtyDaysAgo,
      staleWithBody.id,
    );

    // 3. Old PUBLISHED letter (MUST BE PRESERVED)
    const { creation: oldPublished } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });
    await updateCreationWithVersion({
      id: oldPublished.id,
      guestTokenHash: guestHash,
      expectedVersion: 1,
      configPatch: {
        content: { title: 'Published', recipient: 'Friend', body: 'Published body', signature: 'Me' },
      },
    });
    await publishCreationForGuest({
      creationId: oldPublished.id,
      guestTokenHash: guestHash,
    });
    db.prepare('UPDATE creations SET updated_at = ? WHERE id = ?').run(
      sixtyDaysAgo,
      oldPublished.id,
    );

    // 4. Recent (5-day-old) empty draft — even with ?days=1, 14-day safety floor MUST PRESERVE IT
    const { creation: recentEmpty } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
    });
    db.prepare('UPDATE creations SET updated_at = ? WHERE id = ?').run(fiveDaysAgo, recentEmpty.id);

    try {
      expect(fs.existsSync(staleMediaPath)).toBe(true);

      // Dry-run with ?days=1 (clamped to 14): identifies staleEmpty but deletes NOTHING
      const dryRes = await getCronCleanup(
        new NextRequest('http://localhost:3000/api/cron/cleanup-drafts?dryRun=true&days=1', {
          headers: { authorization: 'Bearer cron-test-secret-999' },
        }),
      );
      expect(dryRes.status).toBe(200);
      const dryJson = (await dryRes.json()) as {
        ok: boolean;
        dryRun: boolean;
        days: number;
        deletedCount: number;
        eligibleIds: string[];
      };
      expect(dryJson.ok).toBe(true);
      expect(dryJson.dryRun).toBe(true);
      expect(dryJson.days).toBe(14);
      expect(dryJson.deletedCount).toBe(0);
      expect(dryJson.eligibleIds).toContain(staleEmpty.id);
      expect(dryJson.eligibleIds).not.toContain(staleWithBody.id);
      expect(dryJson.eligibleIds).not.toContain(oldPublished.id);
      expect(dryJson.eligibleIds).not.toContain(recentEmpty.id);
      expect(await getCreationById(staleEmpty.id)).not.toBeNull();

      // Real run with ?days=45: deletes ONLY staleEmpty and removes its media file
      const liveRes = await postCronCleanup(
        new NextRequest('http://localhost:3000/api/cron/cleanup-drafts?days=45', {
          method: 'POST',
          headers: { authorization: 'Bearer cron-test-secret-999' },
        }),
      );
      expect(liveRes.status).toBe(200);
      const liveJson = (await liveRes.json()) as {
        ok: boolean;
        dryRun: boolean;
        deletedCount: number;
        storageObjectsRemoved: number;
        eligibleIds: string[];
      };
      expect(liveJson.ok).toBe(true);
      expect(liveJson.dryRun).toBe(false);
      expect(liveJson.eligibleIds).toContain(staleEmpty.id);
      expect(liveJson.deletedCount).toBeGreaterThanOrEqual(1);
      expect(liveJson.storageObjectsRemoved).toBeGreaterThanOrEqual(1);

      expect(await getCreationById(staleEmpty.id)).toBeNull();
      expect(fs.existsSync(staleMediaPath)).toBe(false);
      expect(await getCreationById(staleWithBody.id)).not.toBeNull();
      expect(await getCreationById(oldPublished.id)).not.toBeNull();
      expect(await getCreationById(recentEmpty.id)).not.toBeNull();
    } finally {
      for (const id of [staleEmpty.id, staleWithBody.id, oldPublished.id, recentEmpty.id]) {
        await deleteCreationForActor(id, { guestTokenHash: guestHash, ownerId: null }).catch(
          () => {},
        );
      }
    }
  });
});
