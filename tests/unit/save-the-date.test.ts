import { describe, expect, it } from 'vitest';
import {
  computeCountdownParts,
  cover,
  deriveLocketInitials,
  enter,
  envelope,
  fitScriptSize,
  formatSaveTheDate,
  FPS,
  mailing,
  progress,
} from '@/components/invitation/save-the-date/timeline';
import {
  buildDefaultSaveTheDateData,
  DEFAULT_SAVE_THE_DATE_PHOTOS,
} from '@/components/invitation/save-the-date/types';
import { buildSaveTheDateDataFromCreation } from '@/lib/invitation/wedding-config';
import { createWeddingRsvp, listWeddingRsvps } from '@/lib/creations/engagement-repository';
import { createCreation } from '@/lib/creations/repository';
import { weddingConfigSchema } from '@/lib/validation/creation';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Save the Date 30fps timeline & helpers', () => {
  it('uses 30fps and clamps progress cleanly across linear and ease-out tracks', () => {
    expect(FPS).toBe(30);
    expect(progress(0, cover.film)).toBe(0);
    expect(progress(48, cover.film)).toBeCloseTo(0.5, 5);
    expect(progress(96, cover.film)).toBe(1);
    expect(progress(150, cover.film)).toBe(1);

    expect(progress(10, envelope.title)).toBe(0);
    expect(progress(30, envelope.title)).toBe(1);

    const midBlur = enter(18, cover.names);
    expect(midBlur.opacity).toBeGreaterThan(0);
    expect(midBlur.filter).toMatch(/^blur\(/);
    expect(enter(27, cover.names).filter).toBeUndefined();

    expect(progress(15, mailing.fields)).toBe(0);
    expect(progress(30, mailing.fields)).toBe(1);
  });

  it('computes countdown parts accurately for future and past dates', () => {
    const now = Date.parse('2027-10-18T15:30:15+05:00');
    const future = computeCountdownParts('2027-10-19T17:00:00+05:00', now);
    expect(future).toEqual({
      days: '1',
      hours: '01',
      minutes: '29',
      seconds: '45',
      isPast: false,
    });

    const past = computeCountdownParts('2024-01-01T12:00:00+05:00', now);
    expect(past).toEqual({
      days: '0',
      hours: '00',
      minutes: '00',
      seconds: '00',
      isPast: true,
    });
  });

  it('derives initials, formats dates, and auto-fits long Uzbek/Russian names', () => {
    expect(deriveLocketInitials(['Aziza', 'Timur'])).toEqual(['A', 'T']);
    expect(deriveLocketInitials(['O‘ktam', 'G‘ayrat'])).toEqual(['O', 'G']);
    expect(deriveLocketInitials(['Александра', 'Дмитрий'])).toEqual(['А', 'Д']);

    expect(formatSaveTheDate('2027-10-19', 'en')).toContain('2027');
    expect(formatSaveTheDate('2027-10-19', 'uz')).toBe('19-oktyabr, 2027');
    expect(formatSaveTheDate('2027-10-19', 'ru')).toContain('2027');

    const shortSize = fitScriptSize('Aziza & Timur', 120);
    const longSize = fitScriptSize('O‘g‘iloy Abdurahmonova & G‘iyosiddin Rahmatullayev', 120);
    expect(shortSize).toBeGreaterThan(longSize);
    expect(longSize).toBeGreaterThanOrEqual(56);
  });

  it('maps creation config to SaveTheDateData and validates schema defaults', () => {
    const parsed = weddingConfigSchema.parse({});
    expect(parsed.template ?? 'editorial-collage').toBe('editorial-collage');

    const std = buildDefaultSaveTheDateData('uz');
    expect(std.names).toEqual(['Aziza', 'Timur']);
    expect(std.photos).toHaveLength(5);

    const mapped = buildSaveTheDateDataFromCreation(
      {
        schemaVersion: 1,
        type: 'letter',
        occasion: 'wedding',
        locale: 'uz',
        design: { collectionId: null, templateId: null },
        stationery: { paperId: 'classic', envelopeId: null },
        content: { title: 'Test', recipient: '', body: 'Test', signature: '' },
        decorations: [],
        music: { type: 'none', mediaId: null, externalUrl: null },
        opening: { preset: 'classic-envelope', skipAllowed: true },
        wedding: {
          ...parsed,
          template: 'save-the-date',
          brideName: 'O‘g‘iloy',
          groomName: 'G‘ayrat',
          eventDateIso: '2027-10-19',
          overline: 'MAXSUS TAKLIF',
          saveTheDateTitle: 'Sanani saqlang',
          tapLabel: 'OCHISH',
        },
      },
      'uz',
    );
    expect(mapped.names).toEqual(['O‘g‘iloy', 'G‘ayrat']);
    expect(mapped.texts.overline).toBe('MAXSUS TAKLIF');
    expect(mapped.photos).toEqual(DEFAULT_SAVE_THE_DATE_PHOTOS);
  });

  it('persists mailingAddress on wedding_rsvps in SQLite dev store', async () => {
    const { creation } = await createCreation({
      guestTokenHash: `guest-std-${Date.now()}`,
      locale: 'uz',
      occasionSlug: 'wedding',
    });

    const saved = await createWeddingRsvp({
      creationId: creation.id,
      guestName: 'Dilnoza Karimova',
      attendance: 'attending',
      guestCount: 2,
      mailingAddress: 'Toshkent sh., Amir Temur ko‘chasi 15-uy',
      note: 'Tabriklaymiz!',
    });

    expect(saved.mailingAddress).toBe('Toshkent sh., Amir Temur ko‘chasi 15-uy');
    const listed = await listWeddingRsvps(creation.id);
    expect(listed[0]?.mailingAddress).toBe('Toshkent sh., Amir Temur ko‘chasi 15-uy');
  });

  it('keeps wizard i18n keys identical across en, uz, and ru', () => {
    const enKeys = Object.keys(en.wizard).sort();
    const uzKeys = Object.keys(uz.wizard).sort();
    const ruKeys = Object.keys(ru.wizard).sort();
    expect(uzKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
  });
});
