'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export interface ViralCreateCtaProps {
  variant?: 'light' | 'dark';
  href?: string;
  className?: string;
}

export function ViralCreateCta({
  variant = 'light',
  href = '/create',
  className = '',
}: ViralCreateCtaProps) {
  const t = useTranslations('recipient');
  const isDark = variant === 'dark';

  return (
    <aside
      data-testid="viral-create-cta"
      data-variant={variant}
      className={`mx-auto w-full max-w-md pt-5 text-center ${className}`}
    >
      <div
        aria-hidden="true"
        className={`mx-auto mb-4 flex items-center justify-center gap-3 ${
          isDark ? 'text-[#E3B866]/70' : 'text-[var(--color-accent-gold)]/75'
        }`}
      >
        <span
          className={`h-px w-10 ${
            isDark ? 'bg-[#E3B866]/35' : 'bg-[var(--color-gold)]/45'
          }`}
        />
        <span className="text-[10px]">✦</span>
        <span
          className={`h-px w-10 ${
            isDark ? 'bg-[#E3B866]/35' : 'bg-[var(--color-gold)]/45'
          }`}
        />
      </div>

      <p
        className={`font-[family-name:var(--font-display)] text-sm italic ${
          isDark ? 'text-[#EFE6DC]/80' : 'text-[var(--color-text-secondary)]'
        }`}
      >
        {t('viralCtaPrompt')}
      </p>

      <Link
        href={href}
        data-testid="viral-create-cta-link"
        className={`font-label-sans mt-2.5 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-full border px-5 py-2 text-[11px] font-medium tracking-[0.1em] transition-colors ${
          isDark
            ? 'border-[#E3B866]/50 bg-[#25060F]/65 text-[#F6ECD9] hover:border-[#E3B866] hover:bg-[#E3B866]/15'
            : 'border-[var(--color-border)] bg-[var(--color-surface)]/80 text-[var(--color-text-primary)] hover:border-[var(--color-accent)] hover:text-[var(--color-accent)]'
        }`}
      >
        <span>{t('viralCtaLink')}</span>
        <span aria-hidden="true">→</span>
      </Link>
    </aside>
  );
}
