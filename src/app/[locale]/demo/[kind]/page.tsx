import type { Metadata } from 'next';
import React from 'react';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { getSiteUrl } from '@/lib/seo/site-url';
import {
  getSampleBirthdayStory,
  getSampleLoveLetter,
  isDemoKind,
  type DemoKind,
} from '@/lib/demo/sample-letters';
import { LetterExperience } from '@/components/recipient/LetterExperience';
import { BirthdayPhotoStoryRecipient } from '@/components/birthday/BirthdayPhotoStoryRecipient';
import '@/styles/fonts-specialty.css';
import '@/styles/birthday-tokens.css';

const DEMO_META: Record<DemoKind, Record<AppLocale, { title: string; description: string }>> = {
  love: {
    uz: {
      title: 'Sevgi xati — Jonli namuna',
      description:
        'Ro‘yxatdan o‘tmasdan Letters Atelier’ning mum muhrli klassik sevgi xatini jonli ochib ko‘ring.',
    },
    en: {
      title: 'Love Letter — Live Demo',
      description:
        'Break the wax seal and explore an interactive Letters Atelier classic love letter with zero sign-in.',
    },
    ru: {
      title: 'Письмо о любви — Живой пример',
      description:
        'Сломайте сургучную печать и откройте живой пример классического письма Letters Atelier без регистрации.',
    },
  },
  birthday: {
    uz: {
      title: 'Tug‘ilgan kun foto-hikoyasi — Jonli namuna',
      description:
        'Polaroid suratlar, musiqa va tug‘ilgan kun shami bilan interaktiv foto-hikoya namunasini sinab ko‘ring.',
    },
    en: {
      title: 'Birthday Photo-Story — Live Demo',
      description:
        'Experience an interactive birthday photo-story with polaroid memories, vintage music, and a candle wish.',
    },
    ru: {
      title: 'Фото-история ко дню рождения — Живой пример',
      description:
        'Откройте живой пример поздравления ко дню рождения с полароидными снимками, музыкой и свечой желаний.',
    },
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; kind: string }>;
}): Promise<Metadata> {
  const { locale, kind } = await params;
  if (!isDemoKind(kind)) return {};

  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : routing.defaultLocale;
  const baseUrl = getSiteUrl();
  const meta = DEMO_META[kind][appLocale];

  return {
    title: meta.title,
    description: meta.description,
    alternates: {
      canonical: `${baseUrl}/${appLocale}/demo/${kind}`,
      languages: {
        uz: `${baseUrl}/uz/demo/${kind}`,
        en: `${baseUrl}/en/demo/${kind}`,
        ru: `${baseUrl}/ru/demo/${kind}`,
      },
    },
  };
}

export default async function LiveDemoPage({
  params,
}: {
  params: Promise<{ locale: string; kind: string }>;
}) {
  const { locale, kind } = await params;
  if (!isDemoKind(kind)) {
    notFound();
  }

  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : routing.defaultLocale;
  setRequestLocale(appLocale);

  const t = await getTranslations('demo');

  if (kind === 'birthday') {
    const birthdaySample = getSampleBirthdayStory(appLocale);
    return (
      <div data-birthday-fullscreen="true" className="min-h-screen w-full bg-[#4A0F1F]">
        <div
          data-testid="demo-floating-bar"
          className="sticky top-0 z-40 border-b border-[#E3B866]/30 bg-[#25060F]/92 px-3 py-2.5 text-[#F6ECD9] backdrop-blur-md sm:px-6"
        >
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <Link
                href="/"
                className="inline-flex min-h-[34px] items-center rounded-full border border-[#F6ECD9]/25 px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-[#F0D9C8] transition-colors hover:border-[#E3B866]/70 hover:text-[#FFFDF7]"
              >
                ← {t('backHome')}
              </Link>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E3B866]/45 bg-[#4A0F1F]/80 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[#E3B866]">
                <span aria-hidden="true">✦</span>
                {t('liveBadge')}
              </span>
              <span className="hidden truncate font-[family-name:var(--font-display)] text-sm text-[#F6ECD9]/90 md:inline">
                {t('birthdayTitle')}
              </span>
            </div>

            <Link
              href="/create/birthday"
              prefetch={false}
              className="inline-flex min-h-[34px] items-center rounded-full bg-[#E3B866] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#25060F] shadow-sm transition-opacity hover:opacity-90"
            >
              {t('createOwnCta')} →
            </Link>
          </div>
        </div>

        <BirthdayPhotoStoryRecipient
          data={birthdaySample.data}
          photos={birthdaySample.photos}
          previewMode
        />
      </div>
    );
  }

  const loveConfig = getSampleLoveLetter(appLocale);

  return (
    <main className="min-h-[82vh] bg-[var(--color-bg)]">
      <div
        data-testid="demo-floating-bar"
        className="sticky top-0 z-30 border-b border-[var(--color-border)] bg-[var(--color-surface)]/92 px-3 py-2.5 backdrop-blur-md sm:px-6"
      >
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="inline-flex min-h-[34px] items-center rounded-full border border-[var(--color-border)] px-3 py-1 text-[11px] uppercase tracking-[0.14em] text-[var(--color-text-secondary)] transition-colors hover:text-[var(--color-text-primary)]"
            >
              ← {t('backHome')}
            </Link>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#B89549]/45 bg-[#6A2230]/10 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] text-[var(--color-accent)]">
              <span aria-hidden="true">✦</span>
              {t('liveBadge')}
            </span>
            <span className="hidden truncate font-[family-name:var(--font-display)] text-sm text-[var(--color-text-secondary)] md:inline">
              {t('loveTitle')}
            </span>
          </div>

          <Link
            href="/create"
            prefetch={false}
            className="inline-flex min-h-[34px] items-center rounded-full bg-[var(--color-accent)] px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--color-accent-contrast)] shadow-sm transition-opacity hover:opacity-90"
          >
            {t('createOwnCta')} →
          </Link>
        </div>
      </div>

      <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <div className="mb-4 text-center">
          <p className="text-[11px] uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
            {t('liveBadge')}
          </p>
          <h1 className="mt-1.5 font-[family-name:var(--font-display)] text-3xl font-semibold text-[var(--color-text-primary)] sm:text-4xl">
            {t('loveTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
            {t('loveSubtitle')}
          </p>
        </div>

        <LetterExperience config={loveConfig} isPreview />
      </div>
    </main>
  );
}
