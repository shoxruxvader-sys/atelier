import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('next-intl', () => ({
  useLocale: () => 'uz',
  useTranslations: (namespace?: string) => (key: string, values?: Record<string, unknown>) => {
    const base = namespace ? `${namespace}.${key}` : key;
    if (!values) return base;
    return `${base}(${Object.entries(values)
      .map(([k, v]) => `${k}=${String(v)}`)
      .join(',')})`;
  },
}));

import {
  REPLY_MESSAGE_MAX,
  REPLY_SENDER_MAX,
  RSVP_NAME_MAX,
  RSVP_NOTE_MAX,
  decomposeCountdown,
  formatRevealDateTime,
  padCountdownUnit,
  validateReplyInput,
  validateWeddingRsvpInput,
} from '@/lib/recipient/engagement-helpers';
import { ViralCreateCta } from '@/components/recipient/ViralCreateCta';
import { TimeCapsuleGate } from '@/components/recipient/TimeCapsuleGate';
import { LetterReplyCard } from '@/components/recipient/LetterReplyCard';
import { WeddingRsvpForm } from '@/components/invitation/WeddingRsvpForm';

describe('Time Capsule countdown decomposition helper', () => {
  it('accurately decomposes future timestamps into days, hours, minutes, and seconds', () => {
    const now = Date.parse('2027-01-01T00:00:00.000Z');
    const target = '2027-01-03T04:05:06.000Z';
    const result = decomposeCountdown(target, now);

    expect(result).toEqual({
      totalMs: ((2 * 86400 + 4 * 3600 + 5 * 60 + 6) * 1000),
      days: 2,
      hours: 4,
      minutes: 5,
      seconds: 6,
      isReady: false,
    });
    expect(padCountdownUnit(result.days)).toBe('02');
    expect(padCountdownUnit(result.hours)).toBe('04');
    expect(padCountdownUnit(result.minutes)).toBe('05');
    expect(padCountdownUnit(result.seconds)).toBe('06');
  });

  it('rounds sub-second positive remainder up to 1 second while still locked', () => {
    const now = Date.parse('2027-01-01T00:00:00.500Z');
    const target = '2027-01-01T00:00:01.000Z';
    const result = decomposeCountdown(target, now);

    expect(result.isReady).toBe(false);
    expect(result.days).toBe(0);
    expect(result.hours).toBe(0);
    expect(result.minutes).toBe(0);
    expect(result.seconds).toBe(1);
  });

  it('returns ready state with zeroes for past, exact-now, or invalid timestamps', () => {
    const now = Date.parse('2027-06-01T12:00:00.000Z');
    expect(decomposeCountdown('2027-06-01T12:00:00.000Z', now)).toEqual({
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isReady: true,
    });
    expect(decomposeCountdown('2027-05-01T00:00:00.000Z', now).isReady).toBe(true);
    expect(decomposeCountdown('not-a-date', now).isReady).toBe(true);
  });

  it('formats reveal dates cleanly across uz, en, and ru without throwing', () => {
    const iso = '2027-10-20T14:30:00.000Z';
    for (const locale of ['uz', 'en', 'ru']) {
      const formatted = formatRevealDateTime(iso, locale);
      expect(formatted.length).toBeGreaterThan(6);
      expect(formatted).toContain('2027');
    }
    expect(formatRevealDateTime('invalid-date', 'uz')).toBe('invalid-date');
  });
});

describe('Classic letter reply client validation', () => {
  it('accepts valid trimmed reply with or without optional senderLabel', () => {
    expect(validateReplyInput({ senderLabel: '  Aziza  ', message: '  Rahmat!  ' })).toEqual({
      ok: true,
      data: { senderLabel: 'Aziza', message: 'Rahmat!' },
    });

    expect(validateReplyInput({ senderLabel: '   ', message: 'Warm thanks' })).toEqual({
      ok: true,
      data: { message: 'Warm thanks' },
    });
  });

  it('rejects empty messages and overly long sender/message inputs', () => {
    expect(validateReplyInput({ message: '   ' })).toEqual({
      ok: false,
      error: 'message_required',
    });
    expect(validateReplyInput({ message: 'a'.repeat(REPLY_MESSAGE_MAX + 1) })).toEqual({
      ok: false,
      error: 'message_too_long',
    });
    expect(
      validateReplyInput({ senderLabel: 'b'.repeat(REPLY_SENDER_MAX + 1), message: 'Hi' }),
    ).toEqual({
      ok: false,
      error: 'sender_too_long',
    });
  });
});

describe('Wedding RSVP client validation', () => {
  it('accepts attending, maybe, and declined payloads and normalizes declined guestCount to 1', () => {
    expect(
      validateWeddingRsvpInput({
        guestName: '  Dilshod Karimov ',
        attendance: 'attending',
        guestCount: 3,
        note: '  Baxtli bo‘linglar!  ',
      }),
    ).toEqual({
      ok: true,
      data: {
        guestName: 'Dilshod Karimov',
        attendance: 'attending',
        guestCount: 3,
        note: 'Baxtli bo‘linglar!',
      },
    });

    expect(
      validateWeddingRsvpInput({
        guestName: 'Malika',
        attendance: 'declined',
        guestCount: 0,
        note: '',
      }),
    ).toEqual({
      ok: true,
      data: {
        guestName: 'Malika',
        attendance: 'declined',
        guestCount: 1,
        note: '',
      },
    });
  });

  it('rejects missing/oversized name, invalid attendance, invalid guest count, and oversized note', () => {
    expect(
      validateWeddingRsvpInput({ guestName: '   ', attendance: 'attending', guestCount: 1 }),
    ).toEqual({ ok: false, error: 'name_required' });

    expect(
      validateWeddingRsvpInput({
        guestName: 'x'.repeat(RSVP_NAME_MAX + 1),
        attendance: 'attending',
        guestCount: 1,
      }),
    ).toEqual({ ok: false, error: 'name_too_long' });

    expect(
      validateWeddingRsvpInput({ guestName: 'Ali', attendance: 'unknown', guestCount: 1 }),
    ).toEqual({ ok: false, error: 'invalid_attendance' });

    expect(
      validateWeddingRsvpInput({ guestName: 'Ali', attendance: 'maybe', guestCount: 11 }),
    ).toEqual({ ok: false, error: 'invalid_guest_count' });

    expect(
      validateWeddingRsvpInput({
        guestName: 'Ali',
        attendance: 'attending',
        guestCount: 2,
        note: 'n'.repeat(RSVP_NOTE_MAX + 1),
      }),
    ).toEqual({ ok: false, error: 'note_too_long' });
  });
});

describe('Recipient engagement UI rendering smoke tests', () => {
  it('renders ViralCreateCta in both light and dark variants linking to /create', () => {
    const lightHtml = renderToStaticMarkup(
      React.createElement(ViralCreateCta, { variant: 'light' }),
    );
    expect(lightHtml).toContain('data-testid="viral-create-cta"');
    expect(lightHtml).toContain('data-variant="light"');
    expect(lightHtml).toContain('href="/create"');
    expect(lightHtml).toContain('recipient.viralCtaLink');

    const darkHtml = renderToStaticMarkup(
      React.createElement(ViralCreateCta, { variant: 'dark' }),
    );
    expect(darkHtml).toContain('data-variant="dark"');
    expect(darkHtml).toContain('href="/create"');
  });

  it('renders TimeCapsuleGate with resolved dynamic wax seal and countdown units', () => {
    const customSealUuid = '550e8400-e29b-41d4-a716-446655440000';
    const html = renderToStaticMarkup(
      React.createElement(TimeCapsuleGate, {
        revealAt: '2029-12-31T23:59:59.000Z',
        envelopeColor: '#6A2230',
        sealId: customSealUuid,
        occasion: 'love',
        onUnlockReady: () => {},
      }),
    );

    expect(html).toContain('data-testid="time-capsule-gate"');
    expect(html).toContain(`/api/v1/assets/${customSealUuid}`);
    expect(html).toContain('data-testid="time-capsule-days"');
    expect(html).toContain('data-testid="time-capsule-seconds"');
  });

  it('renders LetterReplyCard form with sender and message fields', () => {
    const html = renderToStaticMarkup(
      React.createElement(LetterReplyCard, { shareSlug: 'sample-slug' }),
    );
    expect(html).toContain('data-testid="letter-reply-card"');
    expect(html).toContain('recipient.replyTitle');
    expect(html).toContain('data-testid="letter-reply-submit"');
  });

  it('renders WeddingRsvpForm in both live shareSlug mode and demo preview mode', () => {
    const liveHtml = renderToStaticMarkup(
      React.createElement(WeddingRsvpForm, { shareSlug: 'wedding-slug' }),
    );
    expect(liveHtml).toContain('data-testid="wedding-rsvp-form-card"');
    expect(liveHtml).toContain('data-testid="wedding-rsvp-attendance-attending"');
    expect(liveHtml).toContain('data-testid="wedding-rsvp-attendance-maybe"');
    expect(liveHtml).toContain('data-testid="wedding-rsvp-attendance-declined"');
    expect(liveHtml).not.toContain('data-testid="wedding-rsvp-preview-note"');

    const previewHtml = renderToStaticMarkup(React.createElement(WeddingRsvpForm));
    expect(previewHtml).toContain('data-testid="wedding-rsvp-preview-note"');
  });
});
