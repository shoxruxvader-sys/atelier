'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import type { CollectionItem } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';

export default function DesignStepPage() {
  const t = useTranslations('wizard');
  const locale = useLocale() as AppLocale;
  const { config, isLoading, updateConfig } = useCreation();
  const [collections, setCollections] = useState<CollectionItem[]>([]);

  useEffect(() => {
    fetch('/api/v1/collections')
      .then((r) => r.json())
      .then((d) => setCollections(d.collections || []))
      .catch(() => {});
  }, []);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('designTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('designSub')}</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        {collections.map((col) => {
          const firstTpl = col.templates[0];
          const selected = config.design.collectionId === col.slug;
          return (
            <button
              key={col.id}
              type="button"
              aria-pressed={selected}
              onClick={() =>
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
                })
              }
              className={`flex flex-col overflow-hidden rounded-[var(--radius-card)] border text-left transition-colors cursor-pointer ${
                selected
                  ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]'
                  : 'border-[var(--color-border)]'
              }`}
            >
              <div
                className="flex h-28 w-full items-center justify-center"
                style={{ backgroundColor: firstTpl?.envelopeColor ?? '#1B2438' }}
              >
                <div
                  className="h-16 w-28 rounded-[2px] border"
                  style={{
                    backgroundColor: firstTpl?.paperColor ?? '#F4ECDD',
                    borderColor: firstTpl?.accentColor ?? '#B08D57',
                  }}
                />
              </div>
              <div className="p-4">
                <div className="font-[family-name:var(--font-display)] text-lg font-semibold">
                  {col.title[locale] || col.title.en}
                </div>
                <div className="mt-1 text-xs text-[var(--color-text-secondary)]">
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
