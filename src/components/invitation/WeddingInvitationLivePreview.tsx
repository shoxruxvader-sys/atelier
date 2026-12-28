'use client';

import React, { useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import { useLocale, useTranslations } from 'next-intl';
import {
  InvitationExperience,
  type InvitationPreviewScene,
} from '@/components/invitation/InvitationExperience';
import type { SaveTheDateScene } from '@/components/invitation/save-the-date/SaveTheDateExperience';
import type { InvitationLocale } from '@/components/invitation/demoContent';
import {
  buildInvitationContentFromCreation,
  buildSaveTheDateDataFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
} from '@/lib/invitation/wedding-config';
import type { CreationConfig } from '@/lib/validation/creation';

const SaveTheDateExperience = dynamic(
  () =>
    import('@/components/invitation/save-the-date/SaveTheDateExperience').then(
      (m) => m.SaveTheDateExperience,
    ),
  { ssr: false },
);

const PREVIEW_MODES: Array<{ key: InvitationPreviewScene; labelKey: string }> = [
  { key: 'envelope', labelKey: 'weddingSceneEnvelope' },
  { key: 'collage', labelKey: 'weddingSceneCollage' },
];

const SAVE_THE_DATE_MODES: Array<{ key: SaveTheDateScene; labelKey: string }> = [
  { key: 'cover', labelKey: 'weddingStdSceneCover' },
  { key: 'envelope', labelKey: 'weddingSceneEnvelope' },
  { key: 'mailing', labelKey: 'weddingSceneRsvp' },
];

export interface WeddingInvitationLivePreviewProps {
  config: CreationConfig;
  defaultScene?: InvitationPreviewScene;
  variant?: 'sidebar' | 'full';
}

export function WeddingInvitationLivePreview({
  config,
  defaultScene = 'collage',
  variant = 'sidebar',
}: WeddingInvitationLivePreviewProps) {
  const t = useTranslations('wizard');
  const locale = useLocale() as InvitationLocale;
  const [scene, setScene] = useState<InvitationPreviewScene | null>(defaultScene);
  const [stdScene, setStdScene] = useState<SaveTheDateScene>('cover');
  const [replaySignal, setReplaySignal] = useState(0);

  const isSaveTheDate = config.wedding?.template === 'save-the-date';

  const invitationContent = useMemo(
    () => buildInvitationContentFromCreation(config, locale),
    [config, locale],
  );

  const saveTheDateData = useMemo(
    () => buildSaveTheDateDataFromCreation(config, locale),
    [config, locale],
  );

  const envelopeColor = config.stationery.envelopeColor || DEFAULT_WEDDING_ENVELOPE_COLOR;
  const sealId = config.stationery.sealId || 'seal0';
  const fontId = config.stationery.fontId || DEFAULT_WEDDING_FONT_ID;

  if (isSaveTheDate) {
    return (
      <div className="space-y-3" data-testid="wedding-live-preview">
        <div
          className="flex flex-wrap items-center justify-center gap-1.5"
          role="group"
          aria-label={t('weddingPreviewScenesLabel')}
        >
          {SAVE_THE_DATE_MODES.map((item) => {
            const active = stdScene === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setStdScene(item.key)}
                className={`font-label-sans min-h-[34px] cursor-pointer rounded-full border px-3.5 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                  active
                    ? 'border-[#6a1628] bg-[#6a1628] text-[#fbf6ee]'
                    : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-text-primary)]'
                }`}
              >
                {t(item.labelKey)}
              </button>
            );
          })}
        </div>

        <div
          className={`mx-auto w-full overflow-hidden rounded-[6px] border border-[var(--color-gold)]/45 shadow-[0_18px_42px_rgba(20,2,4,0.38)] ${
            variant === 'full' ? 'max-w-[430px]' : 'max-w-[320px]'
          }`}
        >
          <SaveTheDateExperience
            data={saveTheDateData}
            initialScene={stdScene}
            replaySignal={replaySignal}
            compact
          />
        </div>

        <div className="flex justify-center">
          <button
            type="button"
            data-testid="wedding-preview-replay-btn"
            onClick={() => {
              setStdScene('cover');
              setReplaySignal((n) => n + 1);
            }}
            className="font-label-sans inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] border border-[var(--color-gold)] bg-[var(--color-surface)] px-5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-text-primary)] shadow-xs transition-colors hover:bg-[var(--color-accent)] hover:text-[var(--color-accent-contrast)]"
          >
            <span aria-hidden="true">↺</span>
            <span>{t('weddingReplayAnimation')}</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3" data-testid="wedding-live-preview">
      <div
        className="flex flex-wrap items-center justify-center gap-1.5"
        role="group"
        aria-label={t('weddingPreviewScenesLabel')}
      >
        {PREVIEW_MODES.map((item) => {
          const active = scene === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              data-testid={`wedding-preview-scene-${item.key}`}
              onClick={() => setScene(item.key)}
              className={`font-label-sans min-h-[34px] cursor-pointer rounded-full border px-3.5 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
                active
                  ? 'border-[#6a1628] bg-[#6a1628] text-[#fbf6ee]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:border-[var(--color-accent-gold)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {t(item.labelKey)}
            </button>
          );
        })}
      </div>

      <div
        className={`mx-auto w-full overflow-hidden rounded-[6px] border border-[var(--color-gold)]/45 shadow-[0_18px_42px_rgba(20,2,4,0.38)] ${
          variant === 'full' ? 'max-w-[420px]' : 'max-w-[320px]'
        }`}
      >
        <InvitationExperience
          content={invitationContent}
          initialLanguage={locale}
          envelopeColor={envelopeColor}
          sealId={sealId}
          fontId={fontId}
          previewScene={scene}
          replaySignal={replaySignal}
          hideTopControls
          hideDetailsSection={variant === 'sidebar'}
        />
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          data-testid="wedding-preview-replay-btn"
          onClick={() => {
            setScene(null);
            setReplaySignal((n) => n + 1);
          }}
          className="font-label-sans inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-[var(--radius-pill)] border border-[var(--color-gold)] bg-[var(--color-surface)] px-5 py-2 text-[11px] font-medium uppercase tracking-[0.16em] text-[var(--color-text-primary)] shadow-xs transition-colors hover:bg-[var(--color-accent)] hover:text-[var(--color-accent-contrast)]"
        >
          <span aria-hidden="true">↺</span>
          <span>{t('weddingReplayAnimation')}</span>
        </button>
      </div>
    </div>
  );
}
