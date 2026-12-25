'use client';

import React, { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import {
  InvitationExperience,
  type InvitationPreviewScene,
} from '@/components/invitation/InvitationExperience';
import type { InvitationLocale } from '@/components/invitation/demoContent';
import {
  buildInvitationContentFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
} from '@/lib/invitation/wedding-config';
import type { CreationConfig } from '@/lib/validation/creation';

const PREVIEW_SCENES: Array<{ key: InvitationPreviewScene; labelKey: string }> = [
  { key: 'envelope', labelKey: 'weddingSceneEnvelope' },
  { key: 'intro', labelKey: 'weddingSceneHeading' },
  { key: 'names', labelKey: 'weddingSceneNames' },
  { key: 'date', labelKey: 'weddingSceneDate' },
  { key: 'rsvp', labelKey: 'weddingSceneRsvp' },
];

export interface WeddingInvitationLivePreviewProps {
  config: CreationConfig;
  defaultScene?: InvitationPreviewScene;
  /** Compact layout for wizard sidebar vs generous layout for full Preview step */
  variant?: 'sidebar' | 'full';
}

/**
 * Live-updating Wedding Invitation preview powered by InvitationExperience.
 * - Updates immediately as the user edits any wedding field, envelope color, wax seal, or font.
 * - Includes quick scene tabs (so edits are visible instantly) plus an always-available
 *   "Replay animation" button that runs the full 24s burgundy envelope + butterfly reveal.
 */
export function WeddingInvitationLivePreview({
  config,
  defaultScene = 'names',
  variant = 'sidebar',
}: WeddingInvitationLivePreviewProps) {
  const t = useTranslations('wizard');
  const locale = useLocale() as InvitationLocale;
  const [scene, setScene] = useState<InvitationPreviewScene | null>(defaultScene);
  const [replaySignal, setReplaySignal] = useState(0);

  const invitationContent = useMemo(
    () => buildInvitationContentFromCreation(config, locale),
    [config, locale],
  );

  const envelopeColor = config.stationery.envelopeColor || DEFAULT_WEDDING_ENVELOPE_COLOR;
  const sealId = config.stationery.sealId || 'seal0';
  const fontId = config.stationery.fontId || 'cormorant';

  return (
    <div className="space-y-3" data-testid="wedding-live-preview">
      {/* Scene quick-peek pills so live typing is immediately visible */}
      <div
        className="flex flex-wrap items-center justify-center gap-1.5"
        role="group"
        aria-label={t('weddingPreviewScenesLabel')}
      >
        {PREVIEW_SCENES.map((item) => {
          const active = scene === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-pressed={active}
              data-testid={`wedding-preview-scene-${item.key}`}
              onClick={() => setScene(item.key)}
              className={`font-label-sans min-h-[34px] cursor-pointer rounded-full border px-3 py-1 text-[10px] uppercase tracking-[0.14em] transition-colors ${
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

      {/* Centered 9:16 animated Wedding Invitation stage */}
      <div
        className={`mx-auto w-full overflow-hidden rounded-[8px] border border-[var(--color-gold)]/55 shadow-[0_18px_42px_rgba(32,6,11,0.28)] ${
          variant === 'full' ? 'max-w-[390px]' : 'max-w-[310px]'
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
          hideLanguageSwitch={variant === 'sidebar'}
        />
      </div>

      {/* Prominent Replay Animation button */}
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
