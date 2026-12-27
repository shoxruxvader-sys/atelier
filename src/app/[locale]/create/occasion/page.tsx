'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { useStickerFocus } from '@/components/creation/useStickerFocus';
import { FALLBACK_OCCASIONS, type OccasionItem } from '@/lib/catalog/fallback-data';
import type { AppLocale } from '@/i18n/routing';
import {
  buildDefaultWeddingConfig,
  buildWeddingSummaryTitle,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
} from '@/lib/invitation/wedding-config';

const ROTATIONS = ['-3deg', '2.5deg', '-2deg', '3.5deg', '2deg', '-3.5deg', '1.8deg', '-2.4deg'];
const DURATIONS = ['5.8s', '6.9s', '7.4s', '6.1s', '7.8s', '5.5s', '6.6s', '7.1s'];

export default function OccasionStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const locale = useLocale() as AppLocale;
  const { config, isLoading, updateConfig } = useCreation();
  const [occasions, setOccasions] = useState<OccasionItem[]>(FALLBACK_OCCASIONS);
  const { focusedId, triggerFocus } = useStickerFocus();

  useEffect(() => {
    fetch('/api/v1/occasions')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.occasions) && d.occasions.length > 0) {
          setOccasions(d.occasions);
        }
      })
      .catch(() => {});
  }, []);

  if (isLoading || !config) {
    return (
      <div className="min-h-[540px]">
        <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
          {t('occasionTitle')}
        </h1>
        <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('occasionSub')}</p>
        <p className="mt-6 text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>
      </div>
    );
  }

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('occasionTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('occasionSub')}</p>

      <div
        className={`mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 ${
          focusedId ? 'collage-board--focusing' : ''
        }`}
      >
        {occasions.map((occ, idx) => {
          const selected = config.occasion === occ.slug;
          const isPetal = idx % 2 === 1;
          const rot = ROTATIONS[idx % ROTATIONS.length];
          const dur = DURATIONS[idx % DURATIONS.length];
          const isZooming = focusedId === occ.id;

          return (
            <button
              key={occ.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                triggerFocus(occ.id);
                if (occ.slug === 'wedding') {
                  const weddingDefaults = config.wedding ?? buildDefaultWeddingConfig(locale);
                  updateConfig({
                    occasion: occ.slug,
                    wedding: weddingDefaults,
                    stationery: {
                      ...config.stationery,
                      envelopeColor: config.wedding
                        ? config.stationery.envelopeColor
                        : DEFAULT_WEDDING_ENVELOPE_COLOR,
                      fontId: config.wedding
                        ? config.stationery.fontId
                        : DEFAULT_WEDDING_FONT_ID,
                    },
                    content: {
                      ...config.content,
                      title: config.content.title || buildWeddingSummaryTitle(weddingDefaults),
                      body: config.content.body || weddingDefaults.message,
                    },
                  });
                } else {
                  updateConfig({ occasion: occ.slug });
                }
              }}
              style={{
                ['--sticker-rot' as string]: rot,
                ['--sway-dur' as string]: dur,
                ['--sway-delay' as string]: `${(idx % 5) * 0.45}s`,
              }}
              className={`sticker-base sticker-drop sticker-sway min-h-[118px] p-5 text-center cursor-pointer ${
                isPetal ? 'sticker-petal' : 'sticker-scallop'
              } ${selected ? 'sticker-selected' : ''} ${isZooming ? 'sticker-zooming' : ''}`}
            >
              <div className="font-[family-name:var(--font-display)] text-base font-semibold leading-snug sm:text-lg">
                {occ.title[locale] || occ.title.en}
              </div>
              <div className="mt-1.5 text-xs leading-relaxed opacity-85">
                {occ.description[locale] || occ.description.en}
              </div>
            </button>
          );
        })}
      </div>

      <WizardNavigation
        currentStep="occasion"
        nextHrefOverride={
          config.occasion === 'birthday' ? '/create/birthday' : undefined
        }
      />
    </div>
  );
}
