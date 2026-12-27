import React from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { getOccasions } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';
import { OccasionCard } from '@/components/occasions/OccasionCard';
import { EmptyState } from '@/components/ui/EmptyState';

export const revalidate = 60;

export default async function OccasionsPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  setRequestLocale(locale);

  const t = await getTranslations('occasions');
  const { data: occasions } = await getOccasions();

  return (
    <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
      <div className="max-w-2xl">
        <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
          {t('eyebrow')}
        </p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold text-[var(--color-text-primary)]">
          {t('title')}
        </h1>
        <p className="mt-3 text-base text-[var(--color-text-secondary)]">{t('subtitle')}</p>
      </div>

      <div className="mt-10">
        {occasions.length === 0 ? (
          <EmptyState title={t('emptyTitle')} body={t('emptyBody')} />
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {occasions.map((occ) => (
              <OccasionCard
                key={occ.id}
                occasion={occ}
                locale={appLocale}
                actionLabel={t('exploreCollection')}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
