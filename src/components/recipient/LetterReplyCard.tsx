'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  REPLY_MESSAGE_MAX,
  REPLY_SENDER_MAX,
  validateReplyInput,
} from '@/lib/recipient/engagement-helpers';

export interface LetterReplyCardProps {
  shareSlug: string;
}

export function LetterReplyCard({ shareSlug }: LetterReplyCardProps) {
  const t = useTranslations('recipient');
  const [senderLabel, setSenderLabel] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validated = validateReplyInput({ senderLabel, message });
    if (!validated.ok) {
      if (validated.error === 'sender_too_long') {
        setError(t('replyValidationNameTooLong'));
      } else if (validated.error === 'message_too_long') {
        setError(t('replyValidationTooLong'));
      } else {
        setError(t('replyValidationRequired'));
      }
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/v1/public/letters/${encodeURIComponent(shareSlug)}/replies`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(validated.data),
        },
      );

      if (res.status === 429) {
        setError(t('replyRateLimited'));
        return;
      }
      if (!res.ok) {
        setError(t('replyError'));
        return;
      }

      setSubmitted(true);
      setMessage('');
    } catch {
      setError(t('replyError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section
      data-testid="letter-reply-card"
      className="mx-auto mt-8 w-full max-w-[460px] rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)] sm:p-7"
    >
      <p className="font-label-sans text-center text-[11px] uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
        {t('replyEyebrow')}
      </p>

      {submitted ? (
        <div data-testid="letter-reply-success" className="mt-3 text-center">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-text-primary)]">
            {t('replySentTitle')}
          </h2>
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
            {t('replySentBody')}
          </p>
          <button
            type="button"
            onClick={() => {
              setSubmitted(false);
              setError(null);
            }}
            className="font-label-sans mt-5 inline-flex min-h-[40px] cursor-pointer items-center justify-center rounded-[var(--radius-pill)] border border-[var(--color-border)] px-4 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:border-[var(--color-accent)] hover:text-[var(--color-text-primary)]"
          >
            {t('replySendAnother')}
          </button>
        </div>
      ) : (
        <>
          <h2 className="mt-2 text-center font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-text-primary)]">
            {t('replyTitle')}
          </h2>
          <p className="mt-1 text-center text-sm text-[var(--color-text-secondary)]">
            {t('replySubtitle')}
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="letter-reply-sender"
                className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]"
              >
                {t('replyNameLabel')}
              </label>
              <input
                id="letter-reply-sender"
                type="text"
                maxLength={REPLY_SENDER_MAX}
                value={senderLabel}
                onChange={(e) => setSenderLabel(e.target.value)}
                placeholder={t('replyNamePlaceholder')}
                className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-background)]/45 px-3.5 py-2.5 text-sm text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)]/65"
              />
            </div>

            <div>
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="letter-reply-message"
                  className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[var(--color-text-secondary)]"
                >
                  {t('replyMessageLabel')}
                </label>
                <span className="font-label-sans text-[11px] text-[var(--color-text-secondary)]/75">
                  {message.length} / {REPLY_MESSAGE_MAX}
                </span>
              </div>
              <textarea
                id="letter-reply-message"
                rows={4}
                required
                maxLength={REPLY_MESSAGE_MAX}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t('replyMessagePlaceholder')}
                className="mt-1.5 w-full resize-y rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-background)]/45 px-3.5 py-2.5 text-sm leading-relaxed text-[var(--color-text-primary)] placeholder:text-[var(--color-text-secondary)]/65"
              />
            </div>

            {error && (
              <p role="alert" data-testid="letter-reply-error" className="text-xs text-[var(--color-danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              data-testid="letter-reply-submit"
              className="font-label-sans min-h-[44px] w-full cursor-pointer rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-5 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-accent-contrast)] shadow-xs transition-opacity hover:opacity-90 disabled:opacity-45"
            >
              {submitting ? t('replySending') : t('replySubmitBtn')}
            </button>
          </form>
        </>
      )}
    </section>
  );
}
