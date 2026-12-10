'use client';

import React from 'react';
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
    <div className="flex flex-wrap items-center gap-3 text-xs">
      <span className={tone}>
        {t(`saveStates.${saveState}`)} · v{version}
      </span>
      <button
        type="button"
        onClick={() => saveNow()}
        className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1 text-[11px] uppercase tracking-wider hover:bg-[var(--color-surface-muted)] cursor-pointer"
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
    <div className="mb-6 rounded-[var(--radius-card)] border border-[var(--color-danger)] bg-[var(--color-surface)] p-4 text-sm">
      <p className="font-medium text-[var(--color-danger)]">
        {t('conflictBanner', { version: conflict.serverVersion })}
      </p>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => resolveConflict('keep-mine')}
          className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] cursor-pointer"
        >
          {t('keepMine')}
        </button>
        <button
          type="button"
          onClick={() => resolveConflict('load-server')}
          className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3.5 py-1.5 text-xs uppercase tracking-wider cursor-pointer"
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

  return (
    <nav aria-label="Creation steps" className="overflow-x-auto pb-2 snap-x">
      <ol className="flex min-w-max items-center gap-2">
        {WIZARD_STEPS.map((step, idx) => {
          const active = pathname.endsWith(`/create/${step.key}`);
          return (
            <li key={step.key} className="snap-start">
              <Link
                href={`/create/${step.key}${query}`}
                aria-current={active ? 'step' : undefined}
                className={`inline-flex items-center gap-1.5 rounded-[var(--radius-pill)] border px-3 py-1.5 text-xs transition-all ${
                  active
                    ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)] shadow-sm'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                <span className="opacity-70">{idx + 1}.</span>
                <span>{t(step.key)}</span>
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
    <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--color-border)] pt-6">
      <div>
        {prev && (
          <Link
            href={`/create/${prev}${query}`}
            className="inline-block rounded-[var(--radius-control)] border border-[var(--color-border)] px-5 py-2 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
          >
            ← {t('back')}
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {optional && next && (
          <Link
            href={`/create/${next}${query}`}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            {t('skip')}
          </Link>
        )}
        {next && (
          <Link
            href={`/create/${next}${query}`}
            aria-disabled={disableContinue}
            className={`rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] transition-opacity ${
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
