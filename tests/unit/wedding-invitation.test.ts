import { describe, expect, it } from 'vitest';
import {
  buildDefaultWeddingConfig,
  buildInvitationContentFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
  deriveWeddingMonogram,
  formatHeartDate,
  formatLocalizedWeekdayDate,
  hasWeddingPublishableContent,
  splitAddressTwoLines,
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

describe('Editorial Scrapbook Collage Wedding Invitation — schema, dates, photos & share', () => {
  it('routes wedding through 6 focused wizard steps without altering other occasions', () => {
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

    expect(getStepNeighbors('occasion', 'love').next).toBe('design');
    expect(getWizardStepsForOccasion('love')).toHaveLength(10);
  });

  it('auto-formats ISO date into MM.DD.YY heart date and localized EN/UZ/RU weekday dates', () => {
    expect(formatHeartDate('2027-10-20')).toBe('10.20.27');
    expect(formatLocalizedWeekdayDate('2027-10-20', 'en')).toBe('WEDNESDAY, 20 OCTOBER');
    expect(formatLocalizedWeekdayDate('2027-10-20', 'uz')).toBe('CHORSHANBA, 20 OKTYABR');
    expect(formatLocalizedWeekdayDate('2027-10-20', 'ru')).toBe('СРЕДА, 20 ОКТЯБРЯ');

    expect(
      deriveWeddingMonogram({ monogram: '', brideName: 'Sophia Kelly', groomName: 'Kevin Smith' }),
    ).toBe('K');
    expect(
      deriveWeddingMonogram({ monogram: 's', brideName: 'Sophia Kelly', groomName: 'Kevin Smith' }),
    ).toBe('S');

    expect(
      splitAddressTwoLines('VIA COMOEDIA, 5, 22010 OSSUCCIO,\nTREMEZZINA, LAKE COMO, ITALY'),
    ).toEqual(['VIA COMOEDIA, 5, 22010 OSSUCCIO,', 'TREMEZZINA, LAKE COMO, ITALY']);
  });

  it('defaults to burgundy envelope + classic-script font and validates https-only mapUrl', () => {
    const base = buildDefaultConfig({ occasion: 'wedding', locale: 'en' });
    expect(base.stationery.envelopeColor).toBe(DEFAULT_WEDDING_ENVELOPE_COLOR);
    expect(base.stationery.fontId).toBe(DEFAULT_WEDDING_FONT_ID);

    const validResult = creationConfigSchema.safeParse({
      ...base,
      wedding: {
        ...buildDefaultWeddingConfig('en'),
        mapUrl: 'https://maps.google.com/?q=Lake+Como',
        photos: {
          strip1: '11111111-1111-4111-8111-111111111111',
          oval: '22222222-2222-4222-8222-222222222222',
        },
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

  it('saves, publishes, and hydrates edited wedding fields, photos, and stationery via shared slug', async () => {
    const guestHash = `wedding-collage-test-${Date.now()}`;
    const { creation } = await createCreation({
      guestTokenHash: guestHash,
      locale: 'en',
      occasionSlug: 'wedding',
    });

    const ovalPhotoId = '33333333-3333-4333-8333-333333333333';
    const vinylPhotoId = '44444444-4444-4444-8444-444444444444';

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
            fontId: 'classic-script',
          },
          wedding: {
            brideName: 'Madina Karimova',
            groomName: 'Jasur Rahimov',
            monogram: 'K',
            heading: 'PLEASE JOIN US',
            message: 'Joyfully invite you to celebrate our wedding evening under the stars.',
            eventDateIso: '2027-10-20',
            date: 'WEDNESDAY, 20 OCTOBER',
            time: 'ONE THIRTY IN THE AFTERNOON',
            venueName: 'Villa Balbiano',
            venueAddress: 'VIA COMOEDIA, 5, 22010 OSSUCCIO,\nTREMEZZINA, LAKE COMO, ITALY',
            mapUrl: 'https://maps.google.com/?q=Villa+Balbiano',
            rsvpContactName: 'Aziza Karimova',
            rsvpContactPhone: '+998 90 123 45 67',
            rsvpDeadline: '20 September 2027',
            website: 'madina-jasur.example.com',
            photos: {
              oval: ovalPhotoId,
              vinyl: vinylPhotoId,
            },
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

      const hydrated = buildInvitationContentFromCreation(shared!.creation.config, 'en');
      expect(hydrated.heartDate).toBe('10.20.27');
      expect(hydrated.date).toBe('WEDNESDAY, 20 OCTOBER');
      expect(hydrated.monogram).toBe('K');
      expect(hydrated.photos?.oval).toBe(`/api/v1/media/${ovalPhotoId}`);
      expect(hydrated.photos?.vinyl).toBe(`/api/v1/media/${vinylPhotoId}`);
      expect(hydrated.mapUrl).toBe('https://maps.google.com/?q=Villa+Balbiano');
    } finally {
      await deleteCreationForGuest(creation.id, guestHash);
    }
  });
});
