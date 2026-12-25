import { describe, expect, it } from 'vitest';
import {
  buildDefaultWeddingConfig,
  buildInvitationContentFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  hasWeddingPublishableContent,
} from '@/lib/invitation/wedding-config';
import {
  buildDefaultConfig,
  createCreation,
  deleteCreationForGuest,
  updateCreationWithVersion,
} from '@/lib/creations/repository';
import {
  getPublicShareBySlug,
  publishCreationForGuest,
} from '@/lib/creations/share-repository';
import { creationConfigSchema } from '@/lib/validation/creation';
import { getStepNeighbors, getWizardStepsForOccasion } from '@/features/creation/wizard-steps';

describe('Editable Wedding Invitation — config, validation, save & share', () => {
  it('routes wedding through editable wizard steps without altering other occasions', () => {
    expect(getStepNeighbors('occasion', 'wedding').next).toBe('content');
    expect(getStepNeighbors('content', 'wedding').next).toBe('stationery');
    expect(getStepNeighbors('stationery', 'wedding').next).toBe('music');
    expect(getStepNeighbors('music', 'wedding').next).toBe('preview');
    expect(getStepNeighbors('preview', 'wedding').next).toBe('publish');
    expect(getWizardStepsForOccasion('wedding').map((s) => s.key)).toEqual([
      'occasion',
      'content',
      'stationery',
      'music',
      'preview',
      'publish',
    ]);

    // Standard occasions keep all 10 steps intact
    expect(getStepNeighbors('occasion', 'love').next).toBe('design');
    expect(getWizardStepsForOccasion('love')).toHaveLength(10);
  });

  it('validates mapUrl as https-only while accepting empty string', () => {
    const base = buildDefaultConfig({ occasion: 'wedding', locale: 'en' });
    expect(base.stationery.envelopeColor).toBe(DEFAULT_WEDDING_ENVELOPE_COLOR);
    expect(base.wedding?.brideName).toBe('Name One');

    const validResult = creationConfigSchema.safeParse({
      ...base,
      wedding: {
        ...buildDefaultWeddingConfig('en'),
        mapUrl: 'https://maps.google.com/?q=Tashkent',
      },
    });
    expect(validResult.success).toBe(true);

    const invalidResult = creationConfigSchema.safeParse({
      ...base,
      wedding: {
        ...buildDefaultWeddingConfig('en'),
        mapUrl: 'javascript:alert(1)',
      },
    });
    expect(invalidResult.success).toBe(false);
  });

  it('saves, publishes, and serves edited wedding fields and stationery via shared slug', async () => {
    const guestHash = `wedding-test-${Date.now()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'wedding',
    });

    try {
      const updated = await updateCreationWithVersion({
        id: creation.id,
        guestTokenHash: guestHash,
        expectedVersion: creation.version,
        title: 'Madina & Jasur',
        configPatch: {
          stationery: {
            ...creation.config.stationery,
            envelopeColor: '#4A553B',
            sealId: 'seal2',
            fontId: 'ebgaramond',
          },
          wedding: {
            brideName: 'Madina Karimova',
            groomName: 'Jasur Rahimov',
            heading: 'TOGETHER WITH OUR FAMILIES',
            message: 'Joyfully invite you to celebrate our wedding evening under the stars.',
            date: '14 August 2027',
            time: '18:00 - 23:00',
            venueName: 'Samarkand Silk Pavilion',
            venueAddress: '45 Registan Boulevard, Samarkand',
            mapUrl: 'https://maps.google.com/?q=Registan+Samarkand',
            rsvpContactName: 'Aziza Karimova',
            rsvpContactPhone: '+998 90 123 45 67',
            rsvpDeadline: '20 July 2027',
            website: 'madina-jasur.example.com',
          },
          content: {
            ...creation.config.content,
            title: 'Madina & Jasur',
            body: '',
          },
        },
      });

      expect(updated.ok).toBe(true);
      if (!updated.ok) return;
      expect(hasWeddingPublishableContent(updated.creation.config)).toBe(true);

      const pub = await publishCreationForGuest({
        creationId: creation.id,
        guestTokenHash: guestHash,
      });
      expect(pub.ok).toBe(true);
      if (!pub.ok) return;

      const shared = await getPublicShareBySlug(pub.slug);
      expect(shared).not.toBeNull();
      expect(shared!.creation.config.occasion).toBe('wedding');
      expect(shared!.creation.config.stationery.envelopeColor).toBe('#4A553B');
      expect(shared!.creation.config.stationery.sealId).toBe('seal2');
      expect(shared!.creation.config.stationery.fontId).toBe('ebgaramond');

      const hydrated = buildInvitationContentFromCreation(shared!.creation.config, 'en');
      expect(hydrated.sampleNames).toEqual({
        first: 'Madina Karimova',
        second: 'Jasur Rahimov',
      });
      expect(hydrated.languages.en.invitedLine).toBe('TOGETHER WITH OUR FAMILIES');
      expect(hydrated.languages.en.gettingMarried).toContain('celebrate our wedding evening');
      expect(hydrated.venueName).toBe('Samarkand Silk Pavilion');
      expect(hydrated.mapUrl).toBe('https://maps.google.com/?q=Registan+Samarkand');
      expect(hydrated.rsvpDeadline).toBe('20 July 2027');
      expect(hydrated.contactPhone).toBe('+998 90 123 45 67');
    } finally {
      await deleteCreationForGuest(creation.id, guestHash);
    }
  });
});
