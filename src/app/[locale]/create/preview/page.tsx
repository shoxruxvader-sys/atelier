'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { LetterExperience } from '@/components/recipient/LetterExperience';

export default function PreviewStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  const missingBody = !config.content.body.trim();

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('previewTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('previewSub')}</p>

      {missingBody && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-warning)] bg-[var(--color-surface-muted)] p-3 text-sm text-[var(--color-warning)]">
          {t('missingBodyWarning')}
        </div>
      )}

      <div className="mt-6">
        <LetterExperience config={config} isPreview />
      </div>

      <WizardNavigation currentStep="preview" />
    </div>
  );
}
