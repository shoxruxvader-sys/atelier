import { describe, expect, it } from 'vitest';
import {
  createCreation,
  duplicateCreationForActor,
  listCreationsForActor,
} from '@/lib/creations/repository';
import { requireAdminUser } from '@/lib/security/auth-server';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Customer creations dashboard & admin auth guards', () => {
  it('lists and duplicates creations scoped to the guest actor', async () => {
    const guestHash = `guest-dash-${Date.now()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'birthday',
    });

    const listed = await listCreationsForActor({
      guestTokenHash: guestHash,
      ownerId: null,
    });
    expect(listed.some((c) => c.id === creation.id)).toBe(true);

    const dup = await duplicateCreationForActor({
      creationId: creation.id,
      guestTokenHash: guestHash,
      ownerId: null,
    });
    expect(dup.ok).toBe(true);

    const forbiddenDup = await duplicateCreationForActor({
      creationId: creation.id,
      guestTokenHash: 'another-guest-hash',
      ownerId: null,
    });
    expect(forbiddenDup).toEqual({ ok: false, reason: 'FORBIDDEN' });
  });

  it('denies admin access when Supabase Auth is not configured', async () => {
    const result = await requireAdminUser();
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe('SUPABASE_UNCONFIGURED');
    }
  });

  it('keeps dashboard, auth, and admin i18n keys identical across en, uz, and ru', () => {
    for (const section of ['dashboard', 'auth', 'admin'] as const) {
      const enKeys = Object.keys(en[section]).sort();
      const uzKeys = Object.keys(uz[section]).sort();
      const ruKeys = Object.keys(ru[section]).sort();
      expect(uzKeys).toEqual(enKeys);
      expect(ruKeys).toEqual(enKeys);
    }
  });
});
