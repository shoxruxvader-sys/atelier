'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

const PRESETS = [
  { id: 'classic-envelope', label: 'Classic Envelope Opening', desc: 'Wax seal breaks, flap opens, letter slides out.' },
  { id: 'unfolding-stationery', label: 'Unfolding Stationery', desc: 'Layered paper unfolds softly into view.' },
  { id: 'minimal-reveal', label: 'Minimal Reveal', desc: 'Quiet editorial fade-in with reduced motion.' },
] as const;

export default function OpeningStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('openingTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('openingSub')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {PRESETS.map((preset) => {
          const selected = config.opening.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() =>
                updateConfig({ opening: { preset: preset.id, skipAllowed: true } })
              }
              className={`rounded-[var(--radius-card)] border p-5 text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                  : 'border-[var(--color-border)] hover:bg-[var(--color-surface-muted)]/40'
              }`}
            >
              <div className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {preset.label}
              </div>
              <div className="mt-1 text-xs text-[var(--color-text-secondary)]">{preset.desc}</div>
            </button>
          );
        })}
      </div>

      <WizardNavigation currentStep="opening" />
    </div>
  );
}
