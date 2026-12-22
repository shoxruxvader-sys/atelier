'use client';

import React, { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { useCreation } from '@/features/creation/CreationProvider';
import { WIZARD_STEPS, getStepNeighbors, type WizardStepKey } from '@/features/creation/wizard-steps';

export function AutosaveIndicator() {
  const t = useTranslations('wizard');
  const { saveState, version, saveNow } = useCreation();

  const tone =
    saveState === 'saved'
      ? 'text-[var(--color-success)]'
      : saveState === 'offline' || saveState === 'conflict'
      ? 'text-[var(--color-danger)]'
      : 'text-[var(--color-text-secondary)]';

  return (
    <div className="font-label-sans flex flex-wrap items-center gap-3 text-xs">
      <span className={tone}>
        {t(`saveStates.${saveState}`)} · v{version}
      </span>
      <button
        type="button"
        onClick={() => saveNow()}
        className="min-h-[44px] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3.5 py-1.5 text-[11px] uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
      >
        {t('saveDraft')}
      </button>
    </div>
  );
}

export function ConflictBanner() {
  const t = useTranslations('wizard');
  const { conflict, resolveConflict } = useCreation();

  if (!conflict) return null;

  return (
    <div className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 text-sm shadow-[var(--shadow-soft)]">
      <p className="font-medium text-[var(--color-danger)]">
        {t('conflictBanner', { version: conflict.serverVersion })}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => resolveConflict('keep-mine')}
          className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] cursor-pointer"
        >
          {t('keepMine')}
        </button>
        <button
          type="button"
          onClick={() => resolveConflict('load-server')}
          className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider cursor-pointer"
        >
          {t('loadServer')}
        </button>
      </div>
    </div>
  );
}

export function WizardProgress() {
  const t = useTranslations('wizard.steps');
  const pathname = usePathname();
  const { creationId } = useCreation();
  const query = creationId ? `?draftId=${creationId}` : '';

  const activeIdx = WIZARD_STEPS.findIndex((s) => pathname.endsWith(`/create/${s.key}`));
  const railRef = useRef<HTMLElement | null>(null);
  const activeStepRef = useRef<HTMLAnchorElement | null>(null);

  useEffect(() => {
    const rail = railRef.current;
    const item = activeStepRef.current;
    if (!rail || !item) return;
    if (typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
    } else if (rail.scrollWidth > rail.clientWidth) {
      const targetLeft = item.offsetLeft - (rail.clientWidth - item.clientWidth) / 2;
      rail.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [activeIdx, pathname]);

  return (
    <nav
      ref={railRef}
      aria-label="Creation steps"
      className="atelier-nav-scroll w-full overflow-x-auto py-2 snap-x"
    >
      <ol className="relative flex min-w-max items-center gap-1.5 px-1">
        {WIZARD_STEPS.map((step, idx) => {
          const active = idx === activeIdx;
          const completed = activeIdx >= 0 && idx < activeIdx;

          return (
            <li key={step.key} className="relative flex items-center snap-start">
              {idx > 0 && (
                <span
                  aria-hidden="true"
                  className="mr-1.5 hidden h-px w-3 border-t border-dashed border-[var(--color-gold)]/70 sm:inline-block"
                />
              )}
              <Link
                ref={active ? activeStepRef : undefined}
                href={`/create/${step.key}${query}`}
                aria-current={active ? 'step' : undefined}
                className={`group inline-flex min-h-[44px] items-center gap-1.5 rounded-full px-1.5 py-1 transition-transform duration-300 ${
                  active
                    ? 'scale-105'
                    : 'hover:-translate-y-0.5'
                }`}
              >
                {/* Round Wax-Seal / Stamp Medallion */}
                <span
                  className={`font-label-sans relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold transition-all duration-300 ${
                    active
                      ? 'h-9 w-9 bg-[var(--color-burgundy)] text-[#fbf6ee] ring-4 ring-[var(--color-blush)]/70 shadow-md'
                      : completed
                        ? 'bg-[var(--color-olive)] text-[#fbf6ee] ring-2 ring-[var(--color-gold)]/60'
                        : 'border border-dashed border-[var(--color-gold)] bg-[var(--sticker-bg)] text-[#2d181c]'
                  }`}
                >
                  {completed ? (
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
                      <path
                        d="M3.5 8.5L6.5 11.5L12.5 4.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : (
                    idx + 1
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute -inset-1 rounded-full border border-dashed border-[var(--color-gold)]"
                    />
                  )}
                </span>

                <span
                  className={`font-label-sans whitespace-nowrap text-[11px] uppercase tracking-wider transition-colors ${
                    active
                      ? 'font-semibold text-[var(--color-text-primary)]'
                      : 'text-[var(--color-text-secondary)] group-hover:text-[var(--color-text-primary)]'
                  }`}
                >
                  {t(step.key)}
                </span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export function WizardNavigation({
  currentStep,
  disableContinue = false,
}: {
  currentStep: WizardStepKey;
  disableContinue?: boolean;
}) {
  const t = useTranslations('wizard');
  const { creationId } = useCreation();
  const { prev, next, optional } = getStepNeighbors(currentStep);
  const query = creationId ? `?draftId=${creationId}` : '';

  return (
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-[var(--color-border)] pt-6">
      <div>
        {prev && (
          <Link
            href={`/create/${prev}${query}`}
            className="font-label-sans inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-5 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-accent)]"
          >
            ← {t('back')}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {optional && next && (
          <Link
            href={`/create/${next}${query}`}
            className="font-label-sans inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            {t('skip')}
          </Link>
        )}
        {next && (
          <Link
            href={`/create/${next}${query}`}
            aria-disabled={disableContinue}
            className={`font-label-sans inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-6 py-2 text-xs font-medium uppercase tracking-wider text-[var(--color-accent-contrast)] shadow-sm transition-all ${
              disableContinue ? 'pointer-events-none opacity-45' : 'hover:opacity-90'
            }`}
          >
            {t('continue')} →
          </Link>
        )}
      </div>
    </div>
  );
}
