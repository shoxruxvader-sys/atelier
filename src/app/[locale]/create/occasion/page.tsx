'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import type { OccasionItem } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';

export default function OccasionStepPage() {
  const t = useTranslations('wizard');
  const locale = useLocale() as AppLocale;
  const { config, isLoading, updateConfig } = useCreation();
  const [occasions, setOccasions] = useState<OccasionItem[]>([]);

  useEffect(() => {
    fetch('/api/v1/occasions')
      .then((r) => r.json())
      .then((d) => setOccasions(d.occasions || []))
      .catch(() => {});
  }, []);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('occasionTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('occasionSub')}</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {occasions.map((occ) => {
          const selected = config.occasion === occ.slug;
          return (
            <button
              key={occ.id}
              type="button"
              aria-pressed={selected}
              onClick={() => updateConfig({ occasion: occ.slug })}
              className={`rounded-[var(--radius-card)] border p-4 text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] hover:bg-[var(--color-surface-muted)]/40'
              }`}
            >
              <div className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {occ.title[locale] || occ.title.en}
              </div>
              <div className="mt-1 text-xs text-[var(--color-text-secondary)]">
                {occ.description[locale] || occ.description.en}
              </div>
            </button>
          );
        })}
      </div>

      <WizardNavigation currentStep="occasion" />
    </div>
  );
}
