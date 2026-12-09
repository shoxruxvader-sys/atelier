import { describe, expect, it } from 'vitest';
import { createCreation, updateCreationWithVersion } from '@/lib/creations/repository';
import {
  getPublicShareBySlug,
  publishCreationForGuest,
  unpublishCreationForGuest,
} from '@/lib/creations/share-repository';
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

  it('signs and verifies slug-scoped unlock tokens', () => {
    const token = createUnlockToken('autumn-note-1234');
    expect(verifyUnlockToken('autumn-note-1234', token)).toBe(true);
    expect(verifyUnlockToken('other-slug', token)).toBe(false);
    expect(verifyUnlockToken('autumn-note-1234', `${token}tampered`)).toBe(false);
  });

  it('keeps recipient i18n keys identical across en, uz, and ru', () => {
    const enKeys = Object.keys(en.recipient).sort();
    const uzKeys = Object.keys(uz.recipient).sort();
    const ruKeys = Object.keys(ru.recipient).sort();
    expect(uzKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
  });
});
