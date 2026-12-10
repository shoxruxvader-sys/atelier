import React from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCollections, getOccasions } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';
import { OccasionCard } from '@/components/occasions/OccasionCard';
import { CollectionCard } from '@/components/collections/CollectionCard';
import { HeroEnvelopeDemo } from '@/components/home/HeroEnvelopeDemo';

export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale = locale as AppLocale;
  setRequestLocale(locale);

  const t = await getTranslations('home');
  const tOcc = await getTranslations('occasions');
  const tCol = await getTranslations('collections');

  const [occasionsRes, collectionsRes] = await Promise.all([
    getOccasions(),
    getCollections(),
  ]);

  const featuredOccasions = occasionsRes.data.slice(0, 4);
  const featuredCollections = collectionsRes.data.slice(0, 3);

  return (
    <div className="space-y-20 pb-20">
      {/* 1. Hero — Split Editorial Desk with Interactive 3D Envelope */}
      <section className="mx-auto max-w-6xl px-4 pt-10 sm:px-6 sm:pt-16">
        <div className="relative overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-6 py-10 shadow-[var(--shadow-card)] sm:px-12 sm:py-14">
          <img
            src="/assets/flowers/gold-filigree.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-3 h-16 w-16 opacity-60"
          />
          <img
            src="/assets/flowers/olive-sprig.svg"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-6 -right-4 h-36 w-36 opacity-20"
          />

          <div className="relative z-10 grid items-center gap-10 lg:grid-cols-[1.05fr_0.95fr]">
            <div className="text-center lg:text-left">
              <p className="text-xs uppercase tracking-[0.28em] text-[var(--color-accent-gold)]">
                {t('eyebrow')}
              </p>
              <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight text-[var(--color-text-primary)] sm:text-6xl">
                {t('title')}
              </h1>
              <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-[var(--color-text-secondary)] lg:mx-0">
                {t('subtitle')}
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-center gap-4 lg:justify-start">
                <Link
                  href="/create"
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-7 py-3 text-sm uppercase tracking-wider text-[var(--color-accent-contrast)] shadow-[var(--shadow-soft)] hover:opacity-90 transition-opacity"
                >
                  {t('ctaPrimary')}
                </Link>
                <Link
                  href="/collections"
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-6 py-3 text-sm uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition-colors"
                >
                  {t('ctaSecondary')}
                </Link>
              </div>
              <p className="mt-5 text-xs text-[var(--color-text-secondary)]">{t('guestReady')}</p>
            </div>

            <div className="flex justify-center">
              <HeroEnvelopeDemo
                badgeText={t('phaseBadge')}
                titleText={t('title')}
                sampleBody={t('previewBody')}
                tapPrompt={t('previewTitle')}
                replayLabel={t('previewEyebrow')}
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Experience preview */}
      <section className="atelier-scroll-reveal mx-auto max-w-5xl px-4 sm:px-6">
        <div className="grid items-center gap-10 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/55 p-8 md:grid-cols-2 sm:p-12">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
              {t('previewEyebrow')}
            </p>
            <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--color-text-primary)]">
              {t('previewTitle')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--color-text-secondary)]">
              {t('previewBody')}
            </p>
          </div>
          <div className="flex justify-center">
            <div className="relative flex h-56 w-80 items-center justify-center rounded-[var(--radius-card)] bg-[#1B2438] shadow-[var(--shadow-card)]">
              <div className="h-36 w-56 rounded-[3px] border border-[#B08D57]/40 bg-[#FFFDF7] p-4 text-center shadow-inner">
                <p className="text-[10px] uppercase tracking-[0.22em] text-[#7C5C34]">
                  {t('phaseBadge')}
                </p>
                <p className="mt-3 font-[family-name:var(--font-display)] text-lg italic text-[#221D17]">
                  {t('title')}
                </p>
              </div>
              <img
                src="/assets/seals/seal0.webp"
                alt="Wax seal"
                className="absolute -bottom-5 h-14 w-14 drop-shadow-md"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3. How it works */}
      <section className="atelier-scroll-reveal mx-auto max-w-6xl px-4 sm:px-6">
        <div className="text-center">
          <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
            {t('howEyebrow')}
          </p>
          <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--color-text-primary)]">
            {t('howTitle')}
          </h2>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {(['s1', 's2', 's3', 's4'] as const).map((step, idx) => (
            <div
              key={step}
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6"
            >
              <span className="text-xs uppercase tracking-[0.22em] text-[var(--color-accent-gold)]">
                0{idx + 1}
              </span>
              <h3 className="mt-2 font-[family-name:var(--font-display)] text-xl font-semibold">
                {t(`steps.${step}Title`)}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {t(`steps.${step}Body`)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. Occasion discovery */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
              {t('occasionsEyebrow')}
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
              {t('occasionsTitle')}
            </h2>
          </div>
          <Link
            href="/occasions"
            className="text-xs uppercase tracking-wider text-[var(--color-accent)] hover:underline"
          >
            {t('viewAllOccasions')} →
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredOccasions.map((occ) => (
            <OccasionCard
              key={occ.id}
              occasion={occ}
              locale={appLocale}
              actionLabel={tOcc('exploreCollection')}
            />
          ))}
        </div>
      </section>

      {/* 5. Featured collections */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.26em] text-[var(--color-accent-gold)]">
              {t('collectionsEyebrow')}
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
              {t('collectionsTitle')}
            </h2>
          </div>
          <Link
            href="/collections"
            className="text-xs uppercase tracking-wider text-[var(--color-accent)] hover:underline"
          >
            {t('viewAllCollections')} →
          </Link>
        </div>

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featuredCollections.map((col) => (
            <CollectionCard
              key={col.id}
              collection={col}
              locale={appLocale}
              freeLabel={tCol('freeLabel')}
              viewLabel={tCol('viewCollection')}
            />
          ))}
        </div>
      </section>

      {/* 6. Privacy & simplicity */}
      <section className="mx-auto max-w-4xl px-4 text-center sm:px-6">
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 sm:p-12">
          <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
            {t('privacyTitle')}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base text-[var(--color-text-secondary)]">
            {t('privacyBody')}
          </p>
          <Link
            href="/create"
            className="mt-6 inline-block rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 py-2.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] hover:opacity-90"
          >
            {t('ctaPrimary')}
          </Link>
        </div>
      </section>
    </div>
  );
}
