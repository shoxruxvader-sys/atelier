'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { resolveSealImageUrl } from '@/lib/catalog/seals';
import {
  decomposeCountdown,
  formatRevealDateTime,
  padCountdownUnit,
  type CountdownParts,
} from '@/lib/recipient/engagement-helpers';

export interface TimeCapsuleGateProps {
  revealAt: string;
  envelopeColor?: string;
  sealId?: string;
  occasion?: string;
  onUnlockReady: () => void;
}

export function TimeCapsuleGate({
  revealAt,
  envelopeColor = '#6A2230',
  sealId = 'seal0',
  occasion,
  onUnlockReady,
}: TimeCapsuleGateProps) {
  const t = useTranslations('recipient');
  const locale = useLocale();
  const [countdown, setCountdown] = useState<CountdownParts>(() =>
    decomposeCountdown(revealAt),
  );
  const triggeredRef = useRef(false);
  const onUnlockReadyRef = useRef(onUnlockReady);
  onUnlockReadyRef.current = onUnlockReady;

  const sealImageUrl = resolveSealImageUrl(sealId);
  const formattedDate = useMemo(
    () => formatRevealDateTime(revealAt, locale),
    [revealAt, locale],
  );

  useEffect(() => {
    triggeredRef.current = false;
    const sync = () => {
      const next = decomposeCountdown(revealAt);
      setCountdown(next);
      if (next.isReady && !triggeredRef.current) {
        triggeredRef.current = true;
        onUnlockReadyRef.current();
      }
    };

    sync();
    const timerId = window.setInterval(sync, 1000);
    return () => {
      window.clearInterval(timerId);
    };
  }, [revealAt]);

  const units = [
    { key: 'days', value: padCountdownUnit(countdown.days), label: t('timeCapsuleDays') },
    { key: 'hours', value: padCountdownUnit(countdown.hours), label: t('timeCapsuleHours') },
    { key: 'minutes', value: padCountdownUnit(countdown.minutes), label: t('timeCapsuleMinutes') },
    { key: 'seconds', value: padCountdownUnit(countdown.seconds), label: t('timeCapsuleSeconds') },
  ];

  return (
    <section
      data-testid="time-capsule-gate"
      className="mx-auto max-w-lg rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-10 text-center shadow-[var(--shadow-card)] sm:px-10 sm:py-12"
    >
      {/* Sealed envelope with dynamic wax seal */}
      <div className="relative mx-auto w-full max-w-[240px]">
        <div
          className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-[10px] border border-[var(--color-gold)]/55 shadow-[var(--shadow-soft)]"
          style={{ backgroundColor: envelopeColor || '#6A2230' }}
        >
          <svg
            viewBox="0 0 240 144"
            className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M0 0 L120 82 L240 0" fill="none" stroke="#F4ECDD" strokeWidth="1.4" />
            <path
              d="M0 144 L96 68 M240 144 L144 68"
              fill="none"
              stroke="#F4ECDD"
              strokeWidth="1"
            />
          </svg>
          <div className="relative z-10 flex h-18 w-18 items-center justify-center rounded-full bg-[#f4ecdd]/15 ring-1 ring-[#c5a36b]/70">
            <img
              src={sealImageUrl}
              alt={sealId}
              className="atelier-seal-pulse h-14 w-14 object-contain drop-shadow-md"
            />
          </div>
        </div>
      </div>

      <p className="font-label-sans mt-6 text-[11px] uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
        {occasion ? `${t('timeCapsuleEyebrow')} · ${occasion}` : t('timeCapsuleEyebrow')}
      </p>

      <h1 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--color-text-primary)]">
        {t('timeCapsuleTitle')}
      </h1>

      <p className="mx-auto mt-2.5 max-w-md text-sm leading-relaxed text-[var(--color-text-secondary)]">
        {t('timeCapsuleBody')}
      </p>

      {/* Live Days / Hours / Minutes / Seconds countdown */}
      <div
        role="timer"
        aria-live="off"
        data-testid="time-capsule-countdown"
        className="mt-7 grid grid-cols-4 gap-2.5 sm:gap-3"
      >
        {units.map((unit) => (
          <div
            key={unit.key}
            className="rounded-[10px] border border-[var(--color-gold)]/45 bg-[var(--color-background)]/70 px-2 py-3 shadow-xs"
          >
            <p
              data-testid={`time-capsule-${unit.key}`}
              className="font-[family-name:var(--font-display)] text-2xl font-semibold tabular-nums text-[var(--color-text-primary)] sm:text-3xl"
            >
              {unit.value}
            </p>
            <p className="font-label-sans mt-1 text-[10px] uppercase tracking-[0.18em] text-[var(--color-accent-gold)]">
              {unit.label}
            </p>
          </div>
        ))}
      </div>

      <p className="font-label-sans mt-5 text-xs text-[var(--color-text-secondary)]">
        {t('timeCapsuleRevealAt', { date: formattedDate })}
      </p>

      {countdown.isReady && (
        <div className="mt-5">
          <p className="text-xs italic text-[var(--color-accent-gold)]">
            {t('timeCapsuleOpeningNow')}
          </p>
          <button
            type="button"
            onClick={() => onUnlockReady()}
            className="font-label-sans mt-3 inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-accent-contrast)] hover:opacity-90"
          >
            {t('timeCapsuleOpenNowBtn')}
          </button>
        </div>
      )}
    </section>
  );
}
