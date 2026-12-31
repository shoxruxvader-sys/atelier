'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { hasWeddingPublishableContent } from '@/lib/invitation/wedding-config';
import '@/styles/birthday-tokens.css';

const LetterExperience = dynamic(
  () => import('@/components/recipient/LetterExperience').then((m) => m.LetterExperience),
  { ssr: false },
);

const WeddingInvitationLivePreview = dynamic(
  () =>
    import('@/components/invitation/WeddingInvitationLivePreview').then(
      (m) => m.WeddingInvitationLivePreview,
    ),
  { ssr: false },
);

const NewYearLivePreview = dynamic(
  () =>
    import('@/components/newyear/NewYearLivePreview').then(
      (m) => m.NewYearLivePreview,
    ),
  { ssr: false },
);

export default function PreviewStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const { config, isLoading } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const isWedding = config.occasion === 'wedding';
  const isNewYear = config.occasion === 'newyear';
  const missingBody = isWedding
    ? !hasWeddingPublishableContent(config)
    : !config.content.body.trim();

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('previewTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('previewSub')}</p>

      {missingBody && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-warning)] bg-[var(--color-surface-muted)] p-3 text-sm text-[var(--color-warning)]">
          {t('missingBodyWarning')}
        </div>
      )}

      <div className="mt-6 rounded-[24px] border border-dashed border-[var(--color-gold)]/60 bg-[var(--color-surface-muted)]/30 p-3 sm:p-6">
        {isWedding ? (
          <WeddingInvitationLivePreview
            config={config}
            defaultScene="envelope"
            variant="full"
          />
        ) : isNewYear ? (
          <NewYearLivePreview config={config} variant="full" />
        ) : (
          <LetterExperience config={config} isPreview />
        )}
      </div>

      <WizardNavigation currentStep="preview" />
    </div>
  );
}
