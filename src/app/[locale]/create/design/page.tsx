'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { useStickerFocus } from '@/components/creation/useStickerFocus';
import { FALLBACK_COLLECTIONS, type CollectionItem } from '@/lib/catalog/fallback-data';
import type { AppLocale } from '@/i18n/routing';

const ROTATIONS = ['-2.5deg', '1.8deg', '-2deg', '2.8deg'];

export default function DesignStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const locale = useLocale() as AppLocale;
  const { config, isLoading, updateConfig } = useCreation();
  const [collections, setCollections] = useState<CollectionItem[]>(FALLBACK_COLLECTIONS);
  const { focusedId, triggerFocus } = useStickerFocus();

  useEffect(() => {
    fetch('/api/v1/collections')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.collections) && d.collections.length > 0) {
          setCollections(d.collections);
        }
      })
      .catch(() => {});
  }, []);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('designTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('designSub')}</p>

      <div
        className={`mt-7 grid gap-5 sm:grid-cols-3 ${
          focusedId ? 'collage-board--focusing' : ''
        }`}
      >
        {collections.map((col, idx) => {
          const firstTpl = col.templates[0];
          const selected = config.design.collectionId === col.slug;
          const isZooming = focusedId === col.id;

          return (
            <button
              key={col.id}
              type="button"
              aria-pressed={selected}
              onClick={() => {
                triggerFocus(col.id);
                updateConfig({
                  design: {
                    collectionId: col.slug,
                    templateId: firstTpl?.slug ?? null,
                  },
                  stationery: {
                    ...config.stationery,
                    paperColor: firstTpl?.paperColor ?? config.stationery.paperColor,
                    envelopeColor: firstTpl?.envelopeColor ?? config.stationery.envelopeColor,
                  },
                });
              }}
              style={{
                ['--sticker-rot' as string]: ROTATIONS[idx % ROTATIONS.length],
                ['--sway-dur' as string]: `${6.2 + (idx % 3) * 0.9}s`,
                ['--sway-delay' as string]: `${idx * 0.35}s`,
              }}
              className={`sticker-base sticker-arch sticker-drop sticker-sway flex flex-col overflow-hidden p-3 text-center cursor-pointer ${
                selected ? 'sticker-selected' : ''
              } ${isZooming ? 'sticker-zooming' : ''}`}
            >
              {/* Arched window miniature */}
              <div
                className="flex h-32 w-full items-center justify-center rounded-t-[110px] rounded-b-[10px] border border-[var(--color-gold)]/55 p-3"
                style={{ backgroundColor: firstTpl?.envelopeColor ?? '#6a1628' }}
              >
                <div
                  className="flex h-20 w-24 items-center justify-center rounded-t-[48px] rounded-b-[4px] border shadow-sm"
                  style={{
                    backgroundColor: firstTpl?.paperColor ?? '#f1e6d6',
                    borderColor: firstTpl?.accentColor ?? '#b79a62',
                  }}
                >
                  <span
                    className="h-5 w-5 rounded-full border border-[#b79a62]/70 shadow-xs"
                    style={{ backgroundColor: '#e9b9c0' }}
                    aria-hidden="true"
                  />
                </div>
              </div>
              <div className="px-2 pb-2 pt-3">
                <div className="font-[family-name:var(--font-display)] text-lg font-semibold leading-snug break-words">
                  {col.title[locale] || col.title.en}
                </div>
                <div className="mt-1 text-xs leading-relaxed opacity-80 break-words">
                  {col.description[locale] || col.description.en}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <WizardNavigation currentStep="design" />
    </div>
  );
}
