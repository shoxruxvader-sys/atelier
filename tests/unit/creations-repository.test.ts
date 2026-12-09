import { describe, expect, it } from 'vitest';
import {
  createCreation,
  deleteCreationForGuest,
  getCreationById,
  updateCreationWithVersion,
} from '@/lib/creations/repository';
import { generateGuestToken, hashGuestToken } from '@/lib/security/guest-session';

describe('Creations repository & guest ownership', () => {
  it('creates, isolates by guest token hash, detects version conflicts, and deletes', async () => {
    const ownerHash = hashGuestToken(generateGuestToken());
    const otherGuestHash = hashGuestToken(generateGuestToken());

    const { creation } = await createCreation({
      guestTokenHash: ownerHash,
      locale: 'uz',
      occasionSlug: 'birthday',
    });

    expect(creation.version).toBe(1);
    expect(creation.occasionSlug).toBe('birthday');

    // Another guest cannot update
    const forbidden = await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: otherGuestHash,
      expectedVersion: 1,
      configPatch: { content: { title: 'Hacked', recipient: '', body: 'No', signature: '' } },
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.reason).toBe('FORBIDDEN');

    // Owner updates with expectedVersion = 1 -> increments to 2
    const updated = await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: ownerHash,
      expectedVersion: 1,
      configPatch: { content: { title: 'Happy Day', recipient: 'Ali', body: 'Best wishes', signature: 'Vali' } },
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.creation.version).toBe(2);
      expect(updated.creation.config.content.title).toBe('Happy Day');
    }

    // Stale expectedVersion = 1 triggers VERSION_CONFLICT
    const conflict = await updateCreationWithVersion({
      id: creation.id,
      guestTokenHash: ownerHash,
      expectedVersion: 1,
      configPatch: { content: { title: 'Stale', recipient: '', body: 'Stale', signature: '' } },
    });
    expect(conflict.ok).toBe(false);
    if (!conflict.ok) {
      expect(conflict.reason).toBe('VERSION_CONFLICT');
      expect(conflict.serverCreation?.version).toBe(2);
    }

    // Cleanup
    const delForbidden = await deleteCreationForGuest(creation.id, otherGuestHash);
    expect(delForbidden).toBe('FORBIDDEN');
    const delOk = await deleteCreationForGuest(creation.id, ownerHash);
    expect(delOk).toBe('OK');
    expect(await getCreationById(creation.id)).toBeNull();
  });
});
