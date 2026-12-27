import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export function AppFooter() {
  const t = useTranslations();

  return (
    <footer className="border-t border-[var(--color-border)] bg-[var(--color-surface-muted)]/60">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-8 text-sm text-[var(--color-text-secondary)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <p className="font-[family-name:var(--font-display)] text-base font-medium text-[var(--color-text-primary)]">
            {t('footer.note')}
          </p>
          <p className="mt-1 text-xs">{t('footer.languages')}</p>
        </div>
        <div className="flex flex-wrap items-center gap-5 text-xs uppercase tracking-wider">
          <Link href="/occasions" className="hover:text-[var(--color-text-primary)]">
            {t('navigation.occasions')}
          </Link>
          <Link href="/collections" className="hover:text-[var(--color-text-primary)]">
            {t('navigation.collections')}
          </Link>
          <Link href="/create" prefetch={false} className="hover:text-[var(--color-text-primary)]">
            {t('navigation.create')}
          </Link>
          <Link href="/tape" prefetch={false} className="hover:text-[var(--color-text-primary)]">
            {t('footer.vintageCassette')}
          </Link>
          <Link href="/invitation" prefetch={false} className="hover:text-[var(--color-text-primary)]">
            {t('footer.weddingInvitation')}
          </Link>
          <Link href="/privacy" className="hover:text-[var(--color-text-primary)]">
            {t('footer.privacy')}
          </Link>
          <Link href="/terms" className="hover:text-[var(--color-text-primary)]">
            {t('footer.terms')}
          </Link>
        </div>
      </div>
    </footer>
  );
}
