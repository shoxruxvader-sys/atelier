import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from './LanguageSwitcher';

export function AppHeader() {
  const t = useTranslations();

  return (
    <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            {t('brand.name')}
          </span>
          <span className="hidden text-xs italic text-[var(--color-accent-gold)] md:inline">
            {t('brand.tagline')}
          </span>
        </Link>

        <nav className="flex flex-wrap items-center gap-4 sm:gap-6 text-sm">
          <Link
            href="/occasions"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.occasions')}
          </Link>
          <Link
            href="/collections"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.collections')}
          </Link>
          <Link
            href="/my-creations"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.myCreations')}
          </Link>
          <Link
            href="/create"
            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] hover:opacity-90 transition-opacity"
          >
            {t('navigation.create')}
          </Link>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  );
}
