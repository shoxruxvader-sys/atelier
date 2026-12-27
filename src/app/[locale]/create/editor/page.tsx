'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

const LetterCanvasEditor = dynamic(
  () =>
    import('@/components/editor/LetterCanvasEditor').then(
      (m) => m.LetterCanvasEditor,
    ),
  { ssr: false },
);

export default function EditorStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const router = useRouter();
  const { config, creationId, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const query = creationId ? `?draftId=${creationId}` : '';

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('editorTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('editorSub')}</p>

      <div className="mt-6 rounded-[18px] border border-dashed border-[var(--color-gold)]/55 bg-[var(--color-surface-muted)]/30 p-3 sm:p-5">
        <LetterCanvasEditor
          config={config}
          onChangeDecorations={(decorations) => updateConfig({ decorations })}
          onGoToDecorate={() => router.push(`/create/decorate${query}`)}
          onGoToPreview={() => router.push(`/create/preview${query}`)}
        />
      </div>

      <WizardNavigation currentStep="editor" />
    </div>
  );
}
