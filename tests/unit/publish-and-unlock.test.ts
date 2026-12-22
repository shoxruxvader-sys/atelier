import { describe, expect, it } from 'vitest';
import { createCreation, updateCreationWithVersion } from '@/lib/creations/repository';
import {
  getPublicShareBySlug,
  isShareExpired,
  publishCreationForGuest,
  unpublishCreationForGuest,
} from '@/lib/creations/share-repository';
import { getDevDb } from '@/lib/creations/repository';
import { verifyPassword } from '@/lib/security/password';
import { createUnlockToken, verifyUnlockToken } from '@/lib/security/unlock-cookie';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Publish, password protection & unlock token flow', () => {
  it('blocks publishing an empty letter body and publishes when body is present', async () => {
    const guestHash = 'guest-hash-publish-test';
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'love',
    });

    const emptyAttempt = await publishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
    });
    expect(emptyAttempt).toEqual({ ok: false, reason: 'EMPTY_BODY' });

    const updated = await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: guestHash,
      expectedVersion: 1,
      configPatch: {
        content: {
          title: 'Autumn Note',
          recipient: 'Dear friend,',
          body: 'Thank you for being there.',
          signature: 'Atelier',
        },
      },
    });
    expect(updated.ok).toBe(true);

    const published = await publishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
      password: 'secret-pass',
    });
    expect(published.ok).toBe(true);
    if (!published.ok) return;
    expect(published.hasPassword).toBe(true);

    const publicShare = await getPublicShareBySlug(published.slug);
    expect(publicShare).not.toBeNull();
    expect(publicShare?.share.hasPassword).toBe(true);
    expect(await verifyPassword('secret-pass', publicShare!.share.passwordHash!)).toBe(true);
    expect(await verifyPassword('wrong-pass', publicShare!.share.passwordHash!)).toBe(false);

    const unpub = await unpublishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
    });
    expect(unpub).toBe('OK');

    const afterUnpub = await getPublicShareBySlug(published.slug);
    expect(afterUnpub).toBeNull();
  });

  it('preserves existing password on republish with keepExistingPassword and enforces share expiry', async () => {
    const guestHash = `guest-hash-keep-pass-${Date.now()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'uz',
      occasionSlug: 'love',
      collectionId: 'burgundy-heirloom',
      templateId: 'crimson-wax',
    });

    // Template preset applied on creation
    expect(creation.config.stationery.envelopeColor).toBe('#6A2230');
    expect(creation.config.stationery.paperColor).toBe('#EFE6D5');

    await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: guestHash,
      expectedVersion: 1,
      configPatch: {
        content: {
          title: 'Bordo maktub',
          recipient: 'Azizim,',
          body: 'Samimiy tilaklar bilan.',
          signature: 'Atelier',
        },
      },
    });

    const firstPub = await publishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
      password: 'keep-me',
    });
    expect(firstPub.ok).toBe(true);
    if (!firstPub.ok) return;
    expect(firstPub.hasPassword).toBe(true);

    // Republish without re-entering password while keepExistingPassword is true
    const secondPub = await publishCreationForGuest({
      creationId: creation.id,
      guestTokenHash: guestHash,
      password: null,
      keepExistingPassword: true,
    });
    expect(secondPub).toEqual({ ok: true, slug: firstPub.slug, hasPassword: true });

    const activeShare = await getPublicShareBySlug(firstPub.slug);
    expect(activeShare?.share.hasPassword).toBe(true);
    expect(await verifyPassword('keep-me', activeShare!.share.passwordHash!)).toBe(true);

    // Expired share links are rejected by getPublicShareBySlug
    const pastIso = new Date(Date.now() - 60_000).toISOString();
    expect(isShareExpired(pastIso)).toBe(true);
    getDevDb()
      .prepare('UPDATE share_links SET expires_at = ? WHERE slug = ?')
      .run(pastIso, firstPub.slug);
    expect(await getPublicShareBySlug(firstPub.slug)).toBeNull();
  });

  it('signs and verifies slug-scoped unlock tokens', () => {
    const token = createUnlockToken('autumn-note-1234', 'hash-a');
    expect(verifyUnlockToken('autumn-note-1234', token, 'hash-a')).toBe(true);
    // a changed passcode invalidates earlier unlocks
    expect(verifyUnlockToken('autumn-note-1234', token, 'hash-b')).toBe(false);
    expect(verifyUnlockToken('other-slug', token, 'hash-a')).toBe(false);
    expect(verifyUnlockToken('autumn-note-1234', `${token}tampered`, 'hash-a')).toBe(false);
  });

  it('keeps recipient i18n keys identical across en, uz, and ru', () => {
    const enKeys = Object.keys(en.recipient).sort();
    const uzKeys = Object.keys(uz.recipient).sort();
    const ruKeys = Object.keys(ru.recipient).sort();
    expect(uzKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
  });
});
