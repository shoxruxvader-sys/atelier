'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  RSVP_GUEST_COUNT_MAX,
  RSVP_GUEST_COUNT_MIN,
  RSVP_NAME_MAX,
  RSVP_NOTE_MAX,
  validateWeddingRsvpInput,
  type RsvpAttendance,
} from '@/lib/recipient/engagement-helpers';

export interface WeddingRsvpFormProps {
  shareSlug?: string;
}

const ATTENDANCE_OPTIONS: ReadonlyArray<{ value: RsvpAttendance; labelKey: string }> = [
  { value: 'attending', labelKey: 'rsvpAttending' },
  { value: 'maybe', labelKey: 'rsvpMaybe' },
  { value: 'declined', labelKey: 'rsvpDeclined' },
];

export function WeddingRsvpForm({ shareSlug }: WeddingRsvpFormProps) {
  const t = useTranslations('invitation');
  const [attendance, setAttendance] = useState<RsvpAttendance>('attending');
  const [guestName, setGuestName] = useState('');
  const [guestCount, setGuestCount] = useState(1);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const isPreview = !shareSlug;
  const showGuestCount = attendance === 'attending' || attendance === 'maybe';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validated = validateWeddingRsvpInput({
      guestName,
      attendance,
      guestCount,
      note,
    });
    if (!validated.ok) {
      if (validated.error === 'name_too_long') {
        setError(t('rsvpValidationNameTooLong'));
      } else if (validated.error === 'note_too_long') {
        setError(t('rsvpValidationNoteTooLong'));
      } else {
        setError(t('rsvpValidationNameRequired'));
      }
      return;
    }

    if (isPreview) {
      setSubmitted(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/v1/public/letters/${encodeURIComponent(shareSlug)}/rsvp`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validated.data),
        },
      );

      if (res.status === 429) {
        setError(t('rsvpRateLimited'));
        return;
      }
      if (!res.ok) {
        setError(t('rsvpError'));
        return;
      }

      setSubmitted(true);
    } catch {
      setError(t('rsvpError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      data-testid="wedding-rsvp-form-card"
      className="mt-7 border-t border-[#cfc5bc]/25 pt-7 text-left"
    >
      <div className="text-center">
        <h4 className="font-[family-name:var(--inv-font-caps)] text-lg uppercase tracking-[0.16em] text-[#efe6dc]">
          {t('rsvpFormTitle')}
        </h4>
        <p className="mt-1.5 font-[family-name:var(--inv-font-serif)] text-[15px] italic text-[#efe6dc]/80">
          {t('rsvpFormSubtitle')}
        </p>
        {isPreview && (
          <p
            data-testid="wedding-rsvp-preview-note"
            className="mt-2 rounded-full border border-[#c5a36b]/40 bg-[#140204]/60 px-3 py-1 text-[11px] text-[#e3c794]"
          >
            {t('rsvpPreviewNote')}
          </p>
        )}
      </div>

      {submitted ? (
        <div
          data-testid="wedding-rsvp-success"
          className="mt-5 rounded-[8px] border border-[#c5a36b]/45 bg-[#140204]/60 px-5 py-6 text-center"
        >
          <p className="font-[family-name:var(--inv-font-serif)] text-lg text-[#f1eae0]">
            {t('rsvpSuccessTitle')}
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-[#efe6dc]/80">
            {isPreview ? t('rsvpPreviewSuccess') : t('rsvpSuccessBody')}
          </p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {/* Attendance selector */}
          <fieldset>
            <legend className="block text-[11px] uppercase tracking-[0.14em] text-[#cfc5bc]">
              {t('rsvpAttendanceLabel')}
            </legend>
            <div className="mt-2 grid grid-cols-3 gap-2" role="radiogroup">
              {ATTENDANCE_OPTIONS.map((opt) => {
                const active = attendance === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    data-testid={`wedding-rsvp-attendance-${opt.value}`}
                    onClick={() => setAttendance(opt.value)}
                    className={`min-h-[42px] cursor-pointer rounded-full border px-2 py-2 text-[11px] font-medium tracking-[0.04em] transition-colors ${
                      active
                        ? 'border-[#f1eae0] bg-[#f1eae0] text-[#2e060c]'
                        : 'border-[#cfc5bc]/40 bg-[#140204]/55 text-[#efe6dc] hover:border-[#c5a36b]'
                    }`}
                  >
                    {t(opt.labelKey)}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Guest name */}
          <div>
            <label
              htmlFor="wedding-rsvp-name"
              className="block text-[11px] uppercase tracking-[0.14em] text-[#cfc5bc]"
            >
              {t('rsvpNameLabel')}
            </label>
            <input
              id="wedding-rsvp-name"
              type="text"
              required
              maxLength={RSVP_NAME_MAX}
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              placeholder={t('rsvpNamePlaceholder')}
              className="mt-1.5 min-h-[42px] w-full rounded-[6px] border border-[#cfc5bc]/35 bg-[#140204]/65 px-3.5 py-2 text-sm text-[#efe6dc] placeholder:text-[#efe6dc]/45 focus:border-[#c5a36b] focus:outline-none"
            />
          </div>

          {/* Guest count (1-10, visible when attending or maybe) */}
          {showGuestCount && (
            <div>
              <label
                htmlFor="wedding-rsvp-count"
                className="block text-[11px] uppercase tracking-[0.14em] text-[#cfc5bc]"
              >
                {t('rsvpGuestCountLabel')}
              </label>
              <div className="mt-1.5 flex items-center gap-3">
                <button
                  type="button"
                  aria-label="Decrease guests"
                  disabled={guestCount <= RSVP_GUEST_COUNT_MIN}
                  onClick={() => setGuestCount((c) => Math.max(RSVP_GUEST_COUNT_MIN, c - 1))}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#cfc5bc]/40 bg-[#140204]/65 text-base text-[#efe6dc] disabled:opacity-40"
                >
                  −
                </button>
                <input
                  id="wedding-rsvp-count"
                  type="number"
                  min={RSVP_GUEST_COUNT_MIN}
                  max={RSVP_GUEST_COUNT_MAX}
                  value={guestCount}
                  onChange={(e) => {
                    const parsed = Number.parseInt(e.target.value, 10);
                    if (Number.isFinite(parsed)) {
                      setGuestCount(
                        Math.min(RSVP_GUEST_COUNT_MAX, Math.max(RSVP_GUEST_COUNT_MIN, parsed)),
                      );
                    }
                  }}
                  className="h-10 w-16 rounded-[6px] border border-[#cfc5bc]/35 bg-[#140204]/65 text-center text-sm text-[#efe6dc] tabular-nums"
                />
                <button
                  type="button"
                  aria-label="Increase guests"
                  disabled={guestCount >= RSVP_GUEST_COUNT_MAX}
                  onClick={() => setGuestCount((c) => Math.min(RSVP_GUEST_COUNT_MAX, c + 1))}
                  className="inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#cfc5bc]/40 bg-[#140204]/65 text-base text-[#efe6dc] disabled:opacity-40"
                >
                  +
                </button>
              </div>
            </div>
          )}

          {/* Optional wish/note */}
          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="wedding-rsvp-note"
                className="block text-[11px] uppercase tracking-[0.14em] text-[#cfc5bc]"
              >
                {t('rsvpNoteLabel')}
              </label>
              <span className="text-[11px] text-[#cfc5bc]/70">
                {note.length} / {RSVP_NOTE_MAX}
              </span>
            </div>
            <textarea
              id="wedding-rsvp-note"
              rows={3}
              maxLength={RSVP_NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={t('rsvpNotePlaceholder')}
              className="mt-1.5 w-full resize-y rounded-[6px] border border-[#cfc5bc]/35 bg-[#140204]/65 px-3.5 py-2 text-sm text-[#efe6dc] placeholder:text-[#efe6dc]/45 focus:border-[#c5a36b] focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" data-testid="wedding-rsvp-error" className="text-xs text-[#ffb8c2]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            data-testid="wedding-rsvp-submit"
            className="inv-details-btn inv-details-btn--primary w-full disabled:opacity-50"
          >
            {submitting ? t('rsvpSubmitting') : t('rsvpSubmitBtn')}
          </button>
        </form>
      )}
    </div>
  );
}
