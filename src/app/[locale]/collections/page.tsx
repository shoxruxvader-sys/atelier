import React from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCollections, getOccasions, pickLocaleText } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { EmptyState } from '@/components/ui/EmptyState';

export const revalidate = 60;

export default async function CollectionsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ occasion?: string }>;
}) {
  const { locale } = await params;
  const { occasion } = await searchParams;
  const appLocale = locale as AppLocale;
  setRequestLocale(locale);

  const t = await getTranslations('collections');
  const [occasionsRes, collectionsRes] = await Promise.all([
    getOccasions(),
    getCollections(occasion),
  ]);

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

      {/* Occasion Filter Bar */}
      <div className="mt-8 flex flex-wrap gap-2">
        <Link
          href="/collections"
          className={`rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-xs transition-colors ${
            !occasion
              ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
              : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
          }`}
        >
          {t('filterAll')}
        </Link>
        {occasionsRes.data.map((occ) => {
          const active = occasion === occ.slug;
          return (
            <Link
              key={occ.id}
              href={`/collections?occasion=${encodeURIComponent(occ.slug)}`}
              className={`rounded-[var(--radius-pill)] border px-3.5 py-1.5 text-xs transition-colors ${
                active
                  ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                  : 'border-[var(--color-border)] bg-[var(--color-surface)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]'
              }`}
            >
              {pickLocaleText(occ.title, appLocale)}
            </Link>
          );
        })}
      </div>

      <div className="mt-10">
        {collectionsRes.data.length === 0 ? (
          <EmptyState
            title={t('emptyTitle')}
            body={t('emptyBody')}
            actionLabel={t('resetFilter')}
            actionHref="/collections"
          />
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {collectionsRes.data.map((col) => (
              <CollectionCard
                key={col.id}
                collection={col}
                locale={appLocale}
                freeLabel={t('freeLabel')}
                viewLabel={t('viewCollection')}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
