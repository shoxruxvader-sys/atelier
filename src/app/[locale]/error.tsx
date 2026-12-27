'use client';

import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function LocaleErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('errors');

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SENTRY_DSN) {
      void import('@sentry/nextjs')
        .then((Sentry) => {
          Sentry.captureException(error);
        })
        .catch(() => {
          // Monitoring is optional; ignore client import failures.
        });
    }
  }, [error]);

  return (
    <section
      data-testid="locale-error"
      role="alert"
      className="mx-auto flex min-h-[72vh] max-w-2xl items-center justify-center px-4 py-16 sm:px-6"
    >
      <div className="relative w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-12 text-center shadow-[var(--shadow-card)] sm:px-12 sm:py-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-3 rounded-[8px] border border-[var(--color-gold)]/40"
        />

        {/* Heritage Burgundy Wax-Seal Emblem */}
        <div className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center">
          <svg
            viewBox="0 0 96 96"
            className="h-20 w-20 drop-shadow-[0_6px_14px_rgba(38,10,16,0.38)]"
            aria-hidden="true"
          >
            <path
              d="M48 4 C54 4 58 8 64 9 C70 10 76 11 80 16 C85 21 85 27 87 33 C89 39 92 43 92 49 C92 55 88 60 86 66 C84 72 83 78 78 82 C73 86 67 86 61 88 C55 90 52 93 46 92 C40 92 36 88 30 87 C24 86 18 85 14 80 C9 75 10 69 8 63 C6 57 3 52 4 46 C5 40 9 35 10 29 C11 23 13 17 18 13 C23 9 29 10 35 8 C41 6 43 4 48 4 Z"
              fill="#6A1628"
              stroke="#420A16"
              strokeWidth="2.5"
            />
            <circle
              cx="48"
              cy="48"
              r="30"
              fill="none"
              stroke="rgba(245, 230, 204, 0.38)"
              strokeWidth="1.5"
            />
            <text
              x="48"
              y="58"
              textAnchor="middle"
              fill="#F5E6CC"
              fontFamily="Georgia, serif"
              fontStyle="italic"
              fontSize="34"
            >
              A
            </text>
          </svg>
        </div>

        <p className="font-label-sans text-[11px] uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
          {t('errorEyebrow')}
        </p>

        <h1 className="mt-3 font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-4xl">
          {t('errorTitle')}
        </h1>

        <div
          aria-hidden="true"
          className="mx-auto my-5 flex items-center justify-center gap-3 text-[var(--color-accent-gold)]"
        >
          <span className="h-px w-12 bg-[var(--color-gold)]/55" />
          <span className="text-xs">✦</span>
          <span className="h-px w-12 bg-[var(--color-gold)]/55" />
        </div>

        <p className="mx-auto max-w-md text-base leading-relaxed text-[var(--color-text-secondary)]">
          {t('errorBody')}
        </p>

        {error?.digest ? (
          <p className="font-label-sans mt-4 text-[11px] tracking-wider text-[var(--color-text-secondary)]/80">
            {t('errorReference')}: {error.digest}
          </p>
        ) : null}

        <div className="relative z-10 mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="font-label-sans inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-accent-contrast)] shadow-sm transition-opacity hover:opacity-90"
          >
            {t('tryAgain')}
          </button>
          <Link
            href="/"
            className="font-label-sans inline-flex min-h-[44px] items-center justify-center rounded-[var(--radius-pill)] border border-[var(--color-gold)] bg-transparent px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-muted)]"
          >
            {t('backHome')}
          </Link>
        </div>
      </div>
    </section>
  );
}
