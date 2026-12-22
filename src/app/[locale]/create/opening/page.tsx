'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { useStickerFocus } from '@/components/creation/useStickerFocus';

const PRESETS = [
  {
    id: 'classic-envelope',
    labelKey: 'presetClassicLabel',
    descKey: 'presetClassicDesc',
    envelopeBg: '#6f7a3a',
    sealBg: '#e9b9c0',
    rot: '-2.5deg',
  },
  {
    id: 'unfolding-stationery',
    labelKey: 'presetUnfoldLabel',
    descKey: 'presetUnfoldDesc',
    envelopeBg: '#6a1628',
    sealBg: '#d9be86',
    rot: '1.8deg',
  },
  {
    id: 'minimal-reveal',
    labelKey: 'presetMinimalLabel',
    descKey: 'presetMinimalDesc',
    envelopeBg: '#e9b9c0',
    sealBg: '#6a1628',
    rot: '-1.5deg',
  },
] as const;

export default function OpeningStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const { config, isLoading, updateConfig } = useCreation();
  const { focusedId, triggerFocus } = useStickerFocus();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('openingTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('openingSub')}</p>

      <div
        className={`mt-7 grid gap-5 sm:grid-cols-3 ${
          focusedId ? 'collage-board--focusing' : ''
        }`}
      >
        {PRESETS.map((preset, idx) => {
          const selected = config.opening.preset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                triggerFocus(preset.id);
                updateConfig({ opening: { preset: preset.id, skipAllowed: true } });
              }}
              style={{
                ['--sticker-rot' as string]: preset.rot,
                ['--sway-dur' as string]: `${6.0 + idx * 0.8}s`,
                ['--sway-delay' as string]: `${idx * 0.4}s`,
                ['--drop-delay' as string]: `${idx * 60}ms`,
              }}
              className={`sticker-base sticker-scallop sticker-drop sticker-sway flex flex-col p-4 text-left cursor-pointer ${
                selected ? 'sticker-selected' : ''
              } ${focusedId === preset.id ? 'sticker-zooming' : ''}`}
            >
              {/* Miniature die-cut envelope motif */}
              <div
                className="relative mb-3 flex h-24 w-full items-center justify-center overflow-hidden rounded-[8px] border border-[#b79a62]/45 shadow-inner"
                style={{ backgroundColor: preset.envelopeBg }}
              >
                <svg
                  viewBox="0 0 200 100"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-40"
                >
                  <path d="M0 0 L100 58 L200 0" fill="none" stroke="#fbf6ee" strokeWidth="1.8" />
                  <path d="M0 100 L78 48 M200 100 L122 48" fill="none" stroke="#fbf6ee" strokeWidth="1.2" />
                </svg>
                <span
                  aria-hidden="true"
                  className="relative z-10 h-8 w-8 rounded-full border-2 border-[#fbf6ee]/75 shadow-md"
                  style={{ backgroundColor: preset.sealBg }}
                />
              </div>

              <div className="font-[family-name:var(--font-display)] text-lg font-semibold leading-snug">
                {t(preset.labelKey)}
              </div>
              <div className="mt-1 text-xs leading-relaxed text-[#5c4347]">{t(preset.descKey)}</div>
            </button>
          );
        })}
      </div>

      <WizardNavigation currentStep="opening" />
    </div>
  );
}
