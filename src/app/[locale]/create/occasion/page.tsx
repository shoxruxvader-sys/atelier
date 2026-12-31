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

          const isNewYear = occ.slug === 'newyear';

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
              className={`sticker-base sticker-drop sticker-sway relative overflow-hidden min-h-[118px] p-5 text-center cursor-pointer ${
                isPetal ? 'sticker-petal' : 'sticker-scallop'
              } ${selected ? 'sticker-selected' : ''} ${isZooming ? 'sticker-zooming' : ''} ${
                isNewYear ? '!text-[#F5E6DA] !border-[#C9935A]/65' : ''
              }`}
            >
              {isNewYear && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/newyear/occasion-bg.webp"
                    alt=""
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-top"
                    decoding="async"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(42,6,9,0.28) 0%, rgba(42,6,9,0.62) 55%, rgba(28,4,6,0.82) 100%)',
                    }}
                  />
                </>
              )}
              <div className="relative z-10 font-[family-name:var(--font-display)] text-base font-semibold leading-snug sm:text-lg drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                {occ.title[locale] || occ.title.en}
              </div>
              <div className="relative z-10 mt-1.5 text-xs leading-relaxed opacity-90 drop-shadow-[0_1px_3px_rgba(0,0,0,0.6)]">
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
