import React from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { getCollectionBySlug, pickLocaleText } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale, slug } = await params;
  const appLocale = locale as AppLocale;
  setRequestLocale(locale);

  const t = await getTranslations('collections');
  const { data: collection } = await getCollectionBySlug(slug);

  if (!collection) {
    notFound();
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <Link
        href="/collections"
        className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
      >
        ← {t('backToCollections')}
      </Link>

      <div className="mt-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:p-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="font-[family-name:var(--font-display)] text-4xl font-semibold text-[var(--color-text-primary)]">
            {pickLocaleText(collection.title, appLocale)}
          </h1>
          {!collection.isPremium && (
            <span className="rounded-[var(--radius-pill)] border border-[var(--color-border)] px-3 py-1 text-xs text-[var(--color-text-secondary)]">
              {t('freeLabel')}
            </span>
          )}
        </div>
        <p className="mt-3 max-w-2xl text-base text-[var(--color-text-secondary)]">
          {pickLocaleText(collection.description, appLocale)}
        </p>
      </div>

      <h2 className="mt-12 font-[family-name:var(--font-display)] text-2xl font-semibold">
        {t('templatesHeading')}
      </h2>

      <div className="mt-6 grid gap-6 sm:grid-cols-2">
        {collection.templates.map((tpl) => (
          <div
            key={tpl.id}
            className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)]"
          >
            <div
              className="flex h-44 items-center justify-center rounded-[4px] p-5"
              style={{ backgroundColor: tpl.envelopeColor }}
            >
              <div
                className="flex h-28 w-44 flex-col items-center justify-center rounded-[3px] border p-3 shadow-md"
                style={{ backgroundColor: tpl.paperColor, borderColor: tpl.accentColor }}
              >
                <span className="font-[family-name:var(--font-display)] text-base italic text-[#221D17]">
                  {pickLocaleText(tpl.title, appLocale)}
                </span>
              </div>
            </div>

            <div className="mt-5 flex items-center justify-between gap-4">
              <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {pickLocaleText(tpl.title, appLocale)}
              </h3>
              <Link
                href={`/create?collection=${encodeURIComponent(collection.slug)}&template=${encodeURIComponent(tpl.slug)}`}
                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] hover:opacity-90"
              >
                {t('startWithTemplate')}
              </Link>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
