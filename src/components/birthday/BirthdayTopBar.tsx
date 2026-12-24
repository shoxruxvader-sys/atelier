'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, usePathname, useRouter } from '@/i18n/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { VinylPlayButton } from '@/components/birthday/BirthdaySvgAssets';

export function BirthdayLanguagePill({
  activeLocale,
  onLocaleOverride,
}: {
  activeLocale?: AppLocale;
  onLocaleOverride?: (locale: AppLocale) => void;
}) {
  const routeLocale = useLocale() as AppLocale;
  const currentLocale = activeLocale ?? routeLocale;
  const router = useRouter();
  const pathname = usePathname();
  const tNav = useTranslations('navigation');

  const switchTo = (next: AppLocale) => {
    if (next === currentLocale) return;
    if (onLocaleOverride) {
      onLocaleOverride(next);
      return;
    }
    const qs = typeof window !== 'undefined' ? window.location.search : '';
    router.replace(`${pathname}${qs}`, { locale: next });
  };

  return (
    <div
      role="group"
      aria-label={tNav('language')}
      className="bday-sans inline-flex min-h-[40px] items-center gap-1 rounded-full border border-[#E3B866]/80 bg-transparent px-3 py-1"
    >
      {routing.locales.map((loc) => {
        const active = loc === currentLocale;
        return (
          <button
            key={loc}
            type="button"
            onClick={() => switchTo(loc)}
            aria-current={active ? 'true' : undefined}
            className={`relative min-h-[32px] min-w-[30px] cursor-pointer px-2 text-[11px] font-medium uppercase tracking-[0.14em] transition-colors ${
              active ? 'text-[#F6ECD9]' : 'text-[#F0D9C8]/75 hover:text-[#F6ECD9]'
            }`}
          >
            {loc.toUpperCase()}
            {active && (
              <span
                aria-hidden="true"
                className="absolute right-2 bottom-0.5 left-2 h-[1.5px] rounded-full bg-[#E3B866]"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

export function BirthdayTopBar({
  mode,
  hasMusic = false,
  isPlaying = false,
  reducedMotion = false,
  onTogglePlay,
  backHref,
}: {
  mode: 'creator' | 'recipient';
  hasMusic?: boolean;
  isPlaying?: boolean;
  reducedMotion?: boolean;
  onTogglePlay?: () => void;
  backHref?: string;
}) {
  const t = useTranslations('birthday');

  const brandContent = (
    <div className="bday-sans flex flex-col leading-none">
      <div className="flex items-center gap-1.5 text-[11px] font-medium tracking-[0.16em] text-[#E3B866]">
        <span aria-hidden="true">✦</span>
        <span>{t('brandNumber')}</span>
      </div>
      <span className="mt-1 text-[10px] tracking-[0.22em] text-[#F0D9C8]/90">
        {t('brandSubtitle')}
      </span>
    </div>
  );

  return (
    <header className="mx-auto flex w-full max-w-[1360px] items-center justify-between gap-2 px-4 pt-4 pb-2 sm:px-6 sm:pt-5">
      {backHref ? (
        <Link href={backHref} className="min-h-[44px] inline-flex items-center hover:opacity-85">
          {brandContent}
        </Link>
      ) : (
        <div className="min-h-[44px] inline-flex items-center">{brandContent}</div>
      )}

      <BirthdayLanguagePill />

      <div className="flex min-w-[54px] justify-end">
        {mode === 'creator' ? (
          <span className="bday-sans text-[11px] font-medium uppercase tracking-[0.18em] text-[#E3B866]">
            {t('studioBadge')}
          </span>
        ) : hasMusic ? (
          <VinylPlayButton
            hasMusic={hasMusic}
            isPlaying={isPlaying}
            reducedMotion={reducedMotion}
            playLabel={t('playerOpenLabel')}
            pauseLabel={t('playerOpenLabel')}
            silentLabel={t('vinylSilentLabel')}
            playingBadge={t('vinylPlayingBadge')}
            onToggle={() => onTogglePlay?.()}
          />
        ) : (
          <span className="h-11 w-11" aria-hidden="true" />
        )}
      </div>
    </header>
  );
}
