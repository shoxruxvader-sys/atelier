import crypto from 'node:crypto';
import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';
import { GET as getMediaRoute } from '@/app/api/v1/media/[id]/route';
import { saveAudioMedia } from '@/lib/creations/media-repository';
import {
  createCreation,
  deleteCreationForActor,
  duplicateCreationForActor,
  listCreationsForActor,
  updateCreationWithVersion,
} from '@/lib/creations/repository';
import { getPublicShareBySlug,
  publishCreationForGuest } from '@/lib/creations/share-repository';
import { canAccessCreation, hasCreationActor } from '@/lib/security/creation-access';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import { createInMemoryRateLimiter } from '@/lib/security/rate-limit';
import { createUnlockToken, unlockCookieName } from '@/lib/security/unlock-cookie';
import { creationConfigSchema, isSafeHttpsUrl } from '@/lib/validation/creation';

const baseConfig = {
  schemaVersion: 1 as const,
  type: 'letter' as const,
  occasion: 'love',
  locale: 'uz' as const,
  design: { collectionId: null, templateId: null },
  stationery: { paperId: null, envelopeId: null },
  content: { title: 'Note', recipient: 'Friend', body: 'Hello', signature: 'Me' },
  decorations: [],
  opening: { preset: 'classic-envelope' as const, skipAllowed: true as const },
};

describe('Creation actor access helper', () => {
  it('allows guest owner, signed-in owner, and blocks strangers or missing actors', () => {
    const guestCreation = { ownerId: null, guestTokenHash: 'guest-hash-1' };
    const claimedCreation = { ownerId: 'user-1', guestTokenHash: null };

    expect(canAccessCreation(guestCreation, { guestTokenHash: 'guest-hash-1', ownerId: null })).toBe(true);
    expect(canAccessCreation(guestCreation, { guestTokenHash: 'guest-hash-2', ownerId: null })).toBe(false);
    expect(canAccessCreation(guestCreation, { guestTokenHash: null, ownerId: 'user-1' })).toBe(false);

    expect(canAccessCreation(claimedCreation, { guestTokenHash: null, ownerId: 'user-1' })).toBe(true);
    expect(canAccessCreation(claimedCreation, { guestTokenHash: 'guest-hash-1', ownerId: 'user-1' })).toBe(true);
    expect(canAccessCreation(claimedCreation, { guestTokenHash: null, ownerId: 'user-2' })).toBe(false);
    expect(canAccessCreation(claimedCreation, { guestTokenHash: 'guest-hash-1', ownerId: null })).toBe(false);

    expect(hasCreationActor({ guestTokenHash: null, ownerId: null })).toBe(false);
    expect(hasCreationActor({ guestTokenHash: 'guest-hash-1', ownerId: null })).toBe(true);
    expect(hasCreationActor({ guestTokenHash: null, ownerId: 'user-1' })).toBe(true);
  });
});

describe('Unlock rate limiter', () => {
  it('blocks on the 6th attempt within the window, resets on success, and expires after window', () => {
    const limiter = createInMemoryRateLimiter({ maxFailures: 5, windowMs: 10 * 60 * 1000 });
    const key = '203.0.113.10:my-letter';
    const t0 = 1_700_000_000_000;

    for (let i = 0; i < 5; i += 1) {
      expect(limiter.check(key, t0 + i * 1000).allowed).toBe(true);
      limiter.recordFailure(key, t0 + i * 1000);
    }

    const sixth = limiter.check(key, t0 + 5000);
    expect(sixth.allowed).toBe(false);
    expect(sixth.retryAfterSeconds).toBeGreaterThan(0);

    // Different slug or IP is unaffected
    expect(limiter.check('203.0.113.10:other-letter', t0 + 5000).allowed).toBe(true);

    // Expires after window
    expect(limiter.check(key, t0 + 10 * 60 * 1000 + 1).allowed).toBe(true);

    // Reset clears failures immediately
    for (let i = 0; i < 5; i += 1) {
      limiter.recordFailure(key, t0 + 20 * 60 * 1000);
    }
    expect(limiter.check(key, t0 + 20 * 60 * 1000).allowed).toBe(false);
    limiter.reset(key);
    expect(limiter.check(key, t0 + 20 * 60 * 1000).allowed).toBe(true);
  });
});

describe('Async scrypt password hashing', () => {
  it('round-trips async hashes and verifies legacy scryptSync salt:hash values', async () => {
    const hashed = await hashPassword('pass-1234');
    expect(await verifyPassword('pass-1234', hashed)).toBe(true);
    expect(await verifyPassword('wrong-pass', hashed)).toBe(false);

    // Legacy hash produced by synchronous crypto.scryptSync
    const legacySalt = crypto.randomBytes(16).toString('hex');
    const legacyHash = crypto.scryptSync('legacy-pass', legacySalt, 32).toString('hex');
    const legacyStored = `${legacySalt}:${legacyHash}`;

    expect(await verifyPassword('legacy-pass', legacyStored)).toBe(true);
    expect(await verifyPassword('not-legacy', legacyStored)).toBe(false);
    expect(await verifyPassword('legacy-pass', 'malformed')).toBe(false);
  });
});

describe('HTTPS-only music.externalUrl validation', () => {
  it('rejects javascript:, http:, and data: schemes and accepts https:', () => {
    expect(isSafeHttpsUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeHttpsUrl('http://example.com/song.mp3')).toBe(false);
    expect(isSafeHttpsUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeHttpsUrl('https://open.spotify.com/track/123')).toBe(true);

    const bad = creationConfigSchema.safeParse({
      ...baseConfig,
      music: { type: 'external', mediaId: null, externalUrl: 'javascript:alert(1)' },
    });
    expect(bad.success).toBe(false);

    const good = creationConfigSchema.safeParse({
      ...baseConfig,
      music: { type: 'external', mediaId: null, externalUrl: 'https://open.spotify.com/track/123' },
    });
    expect(good.success).toBe(true);

    const badSeal = creationConfigSchema.safeParse({
      ...baseConfig,
      stationery: { paperId: 'classic', envelopeId: 'classic', sealId: '../secret' },
    });
    expect(badSeal.success).toBe(false);
  });
});

describe('Owner-scoped creation lifecycle & password-protected media gating', () => {
  it('supports ownerId creations, duplicates, and cascade deletion in repository', async () => {
    const ownerId = `owner-${crypto.randomUUID()}`;
    const { creation } = await createCreation({
      ownerId,
      locale: 'ru',
      occasionSlug: 'friendship',
    });
    expect(creation.ownerId).toBe(ownerId);
    expect(creation.guestTokenHash).toBeNull();

    const listed = await listCreationsForActor({ ownerId, guestTokenHash: null });
    expect(listed.some((item) => item.id === creation.id)).toBe(true);

    const dup = await duplicateCreationForActor({
      creationId: creation.id,
      ownerId,
      guestTokenHash: null,
    });
    expect(dup.ok).toBe(true);
    if (dup.ok) {
      expect(dup.creation.ownerId).toBe(ownerId);
      await deleteCreationForActor(dup.creation.id, { ownerId, guestTokenHash: null });
    }

    const del = await deleteCreationForActor(creation.id, { ownerId, guestTokenHash: null });
    expect(del).toBe('OK');
  });

  it('blocks unauthenticated download of audio attached to a passcode-protected published letter until unlocked', async () => {
    const guestHash = `guest-media-guard-${crypto.randomUUID()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'love',
    });

    const media = await saveAudioMedia({
      creationId: creation.id,
      buffer: Buffer.from('ID3-mock-mp3-payload'),
      mimeType: 'audio/mpeg',
    });

    await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: guestHash,
      expectedVersion: 1,
      configPatch: {
        content: { title: 'Private Song', recipient: 'You', body: 'Listen closely', signature: 'Me' },
        music: { type: 'uploaded', mediaId: media.id, externalUrl: null },
      },
    });

    const pub = await publishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
      password: 'song-pass',
    });
    expect(pub.ok).toBe(true);
    if (!pub.ok) return;

    // Unauthenticated stranger without unlock cookie -> 403 Forbidden
    const lockedReq = new NextRequest(`http://localhost:3000/api/v1/media/${media.id}`);
    const lockedRes = await getMediaRoute(lockedReq, {
      params: Promise.resolve({ id: media.id }),
    });
    expect(lockedRes.status).toBe(403);

    // Recipient with valid slug-scoped unlock cookie -> 200 OK with private Cache-Control
    const unlockedReq = new NextRequest(`http://localhost:3000/api/v1/media/${media.id}`, {
      headers: {
        cookie: `${unlockCookieName(pub.slug)}=${createUnlockToken(pub.slug, (await getPublicShareBySlug(pub.slug))!.share.passwordHash!)}`,
      },
    });
    const unlockedRes = await getMediaRoute(unlockedReq, {
      params: Promise.resolve({ id: media.id }),
    });
    expect(unlockedRes.status).toBe(200);
    expect(unlockedRes.headers.get('Cache-Control')).toBe('private, no-store');

    await deleteCreationForActor(creation.id, { guestTokenHash: guestHash, ownerId: null });
  });
});
