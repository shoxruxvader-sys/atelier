import React from 'react';
import Image from 'next/image';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCollections, getOccasions } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';
import { OccasionCard } from '@/components/occasions/OccasionCard';
import { HeroEnvelopeDemo } from '@/components/home/HeroEnvelopeDemo';
import { LiveDemosSection } from '@/components/home/LiveDemosSection';
import { ScrollReveal } from '@/components/ui/ScrollReveal';

const EDITORIAL_COVERS = [
  '/assets/editorial/collection-rose-edit.webp',
  '/assets/editorial/collection-blanc-rouge.webp',
  '/assets/editorial/collection-keepsake.webp',
];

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
    <div className="bg-[#420B13] text-[#F4ECDD]">
      {/* 1. Full-Bleed Crimson Hero with Frosted Glass Window Panes over White Roses */}
      <section id="home-top" className="relative min-h-[580px] overflow-hidden bg-[#4A0E17] lg:min-h-[660px]">
        {/* Background White Roses on Deep Crimson (LCP hero image — eager high priority) */}
        <Image
          src="/assets/editorial/hero-white-roses.webp"
          alt="White roses against deep crimson velvet"
          fill
          priority
          fetchPriority="high"
          decoding="sync"
          sizes="100vw"
          quality={74}
          className="pointer-events-none object-cover object-right opacity-95"
        />
        <div
          className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#36070F]/70 via-[#4A0E17]/30 to-transparent"
          aria-hidden="true"
        />

        {/* Left-side Architectural Frosted Glass Window Grid (single composite layer) */}
        <div
          aria-hidden="true"
          className="atelier-frosted-window pointer-events-none absolute inset-y-0 left-0 grid w-full grid-cols-3 grid-rows-4 lg:w-[54%]"
        >
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="atelier-frosted-pane border-b border-r border-[#F4ECDD]/15"
            />
          ))}
        </div>

        {/* Hero Editorial Content */}
        <div className="relative z-10 mx-auto flex min-h-[580px] max-w-6xl items-center px-6 py-16 lg:min-h-[660px] lg:px-10">
          <div className="max-w-lg">
            <p className="text-[11px] uppercase tracking-[0.28em] text-[#F4ECDD]/80">
              {t('eyebrow')}
            </p>
            <h1 className="mt-4 font-[family-name:var(--font-display)] text-5xl font-semibold leading-[1.06] tracking-tight text-[#FFFDF7] sm:text-6xl">
              {t('title')}
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#F4ECDD]/85 sm:text-lg">
              {t('subtitle')}
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                href="/create"
                prefetch={false}
                className="rounded-full bg-[#FFFDF7] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#3B0A11] shadow-[0_12px_30px_rgba(0,0,0,0.3)] hover:bg-[#F4ECDD] transition-colors"
              >
                {t('ctaPrimary')}
              </Link>
              <Link
                href="/collections"
                className="rounded-full border border-[#F4ECDD]/45 bg-[#3B0A11]/55 px-6 py-3 text-xs uppercase tracking-[0.16em] text-[#FFFDF7] hover:bg-white/10 transition-colors"
              >
                {t('ctaSecondary')}
              </Link>
            </div>
            <p className="mt-5 text-xs tracking-wide text-[#F4ECDD]/70">{t('guestReady')}</p>
          </div>
        </div>
      </section>

      {/* 2. Editorial Philosophy Section (Deep Crimson 2-column spread) */}
      <section className="mx-auto max-w-6xl px-6 py-20 lg:px-10">
        <div className="grid gap-10 md:grid-cols-2 md:items-start">
          <div>
            <p className="text-[11px] uppercase tracking-[0.26em] text-[#D4B57E]">
              — {t('previewEyebrow')}
            </p>
            <h2 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold leading-tight text-[#FFFDF7] sm:text-5xl">
              {t('previewTitle')}
            </h2>
            <Link
              href="/occasions"
              className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#F4ECDD]/40 px-6 py-2.5 text-xs uppercase tracking-[0.16em] text-[#FFFDF7] hover:bg-white/10 transition-colors"
            >
              {t('viewAllOccasions')} →
            </Link>
          </div>

          <div className="space-y-5 border-l border-[#F4ECDD]/20 pl-6 sm:pl-8">
            <p className="font-[family-name:var(--font-display)] text-xl italic leading-relaxed text-[#F4ECDD]">
              &ldquo;{t('privacyTitle')}&rdquo;
            </p>
            <p className="text-sm leading-7 text-[#F4ECDD]/80">{t('previewBody')}</p>
            <p className="text-sm leading-7 text-[#F4ECDD]/75">{t('privacyBody')}</p>
          </div>
        </div>
      </section>

      {/* Editorial Marquee Strip */}
      <div className="overflow-hidden border-y border-[#F4ECDD]/15 bg-[#33070E] py-3.5 [contain:layout_paint]">
        <div className="atelier-marquee-track flex w-max items-center gap-12 whitespace-nowrap font-[family-name:var(--font-display)] text-sm tracking-[0.22em] text-[#D4B57E]/90 uppercase">
          {Array.from({ length: 10 }).map((_, idx) => (
            <span key={idx} className="inline-flex items-center gap-12">
              <span>Atelier</span>
              <span className="opacity-40">·</span>
              <span>{t('phaseBadge')}</span>
              <span className="opacity-40">·</span>
            </span>
          ))}
        </div>
      </div>

      {/* 2.5. Live Interactive Demos Showcase (3 one-click demos, below the fold) */}
      <ScrollReveal className="atelier-cv-section">
        <LiveDemosSection />
      </ScrollReveal>

      {/* 3. Tall Editorial Collections Gallery (3 vertical portrait cards on deep crimson) */}
      <ScrollReveal className="atelier-cv-section">
        <section id="section-collections" className="mx-auto max-w-6xl px-6 py-20 lg:px-10">
          <p className="text-[11px] uppercase tracking-[0.26em] text-[#D4B57E]">
            — {t('collectionsEyebrow')}
          </p>
          <h2 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-semibold text-[#FFFDF7] sm:text-5xl">
            {t('collectionsTitle')}
          </h2>

          <div className="mt-10 grid gap-6 sm:grid-cols-3">
            {featuredCollections.map((col, idx) => (
              <Link
                key={col.id}
                href={`/collections/${col.slug}`}
                prefetch={false}
                className="group relative flex aspect-[3/4] flex-col justify-end overflow-hidden rounded-[6px] border border-[#F4ECDD]/15 bg-[#2B060C] shadow-[0_16px_36px_rgba(0,0,0,0.34)]"
              >
                <Image
                  src={EDITORIAL_COVERS[idx % EDITORIAL_COVERS.length]}
                  alt={col.title[appLocale] || col.title.en}
                  fill
                  sizes="(max-width: 640px) 92vw, 33vw"
                  loading="lazy"
                  quality={75}
                  className="object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#240409] via-[#240409]/35 to-transparent" />
                <div className="relative z-10 p-6">
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#D4B57E]">
                    {tCol('freeLabel')}
                  </p>
                  <h3 className="mt-1.5 font-[family-name:var(--font-display)] text-2xl font-semibold text-[#FFFDF7]">
                    {col.title[appLocale] || col.title.en}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-[#F4ECDD]/80">
                    {col.description[appLocale] || col.description.en}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-10">
            <Link
              href="/collections"
              className="inline-flex items-center gap-2 rounded-full border border-[#F4ECDD]/40 px-6 py-2.5 text-xs uppercase tracking-[0.16em] text-[#FFFDF7] hover:bg-white/10 transition-colors"
            >
              {t('viewAllCollections')} →
            </Link>
          </div>
        </section>
      </ScrollReveal>

      {/* 4. Interactive 3D Envelope & How It Works (Warm Ivory Editorial Contrast) */}
      <section className="atelier-cv-section bg-[#F6F0E4] py-20 text-[#221D17]">
        <div className="mx-auto max-w-6xl px-6 lg:px-10">
          <div className="grid items-center gap-12 lg:grid-cols-[0.95fr_1.05fr]">
            <div className="rounded-[10px] bg-[#3B0A11] px-6 py-12 text-center shadow-[0_24px_60px_rgba(34,29,23,0.2)]">
              <HeroEnvelopeDemo
                badgeText={t('phaseBadge')}
                titleText={t('title')}
                sampleBody={t('previewBody')}
                tapPrompt={t('previewTitle')}
                replayLabel={t('previewEyebrow')}
              />
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-[0.26em] text-[#7C5C34]">
                — {t('howEyebrow')}
              </p>
              <h2 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold">
                {t('howTitle')}
              </h2>

              <div className="mt-8 grid gap-5 sm:grid-cols-2">
                {(['s1', 's2', 's3', 's4'] as const).map((step, idx) => (
                  <div
                    key={step}
                    className="rounded-[6px] border border-[#221D17]/12 bg-[#FFFDF7] p-5 shadow-sm"
                  >
                    <span className="text-xs uppercase tracking-[0.22em] text-[#7C5C34]">
                      0{idx + 1}
                    </span>
                    <h3 className="mt-2 font-[family-name:var(--font-display)] text-xl font-semibold">
                      {t(`steps.${step}Title`)}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#4A4136]">
                      {t(`steps.${step}Body`)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Occasions Preview */}
          <div id="section-occasions" className="mt-20">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.26em] text-[#7C5C34]">
                  — {t('occasionsEyebrow')}
                </p>
                <h2 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
                  {t('occasionsTitle')}
                </h2>
              </div>
              <Link
                href="/occasions"
                className="text-xs uppercase tracking-wider text-[#1B2438] hover:underline"
              >
                {t('viewAllOccasions')} →
              </Link>
            </div>

            <div className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {featuredOccasions.map((occ) => (
                <OccasionCard
                  key={occ.id}
                  occasion={occ}
                  locale={appLocale}
                  actionLabel={tOcc('exploreCollection')}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Full-Bleed Signature Floral Banner ("The Atelier Edit") */}
      <ScrollReveal className="atelier-cv-section">
        <section id="section-create" className="relative flex min-h-[420px] items-center justify-center overflow-hidden bg-[#2A060B] px-6 py-20 text-center">
          <Image
            src="/assets/editorial/banner-bouquet-edit.webp"
            alt="Signature crimson floral arrangement"
            fill
            sizes="100vw"
            loading="lazy"
            quality={75}
            className="pointer-events-none object-cover opacity-85"
          />
          <div
            className="pointer-events-none absolute inset-0 bg-[#26050A]/45"
            aria-hidden="true"
          />

          <div className="atelier-frosted-card relative z-10 max-w-lg rounded-[8px] px-8 py-10 sm:px-12 sm:py-12">
            <p className="text-[10px] uppercase tracking-[0.28em] text-[#D4B57E]">
              {t('phaseBadge')}
            </p>
            <h2 className="mt-3 font-[family-name:var(--font-display)] text-4xl font-semibold text-[#FFFDF7] sm:text-5xl">
              {t('title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#F4ECDD]/85">
              {t('privacyBody')}
            </p>
            <Link
              href="/create"
              prefetch={false}
              className="mt-7 inline-flex items-center gap-2 rounded-full border border-[#F4ECDD]/60 bg-[#3B0A11]/65 px-7 py-3 text-xs uppercase tracking-[0.18em] text-[#FFFDF7] hover:bg-[#FFFDF7] hover:text-[#3B0A11] transition-colors"
            >
              {t('ctaPrimary')} →
            </Link>
          </div>
        </section>
      </ScrollReveal>
    </div>
  );
}
