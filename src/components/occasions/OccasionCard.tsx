import React from 'react';
import { Link } from '@/i18n/navigation';
import { pickLocaleText, type OccasionItem } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';
import { ArrowRight } from 'lucide-react';

interface OccasionCardProps {
  occasion: OccasionItem;
  locale: AppLocale;
  actionLabel: string;
}

export function OccasionCard({ occasion, locale, actionLabel }: OccasionCardProps) {
  const href =
    occasion.slug === 'birthday'
      ? '/create/birthday'
      : occasion.slug === 'wedding'
        ? '/invitation'
        : `/collections?occasion=${encodeURIComponent(occasion.slug)}`;

  const isHeavyStudio = occasion.slug === 'birthday' || occasion.slug === 'wedding';

  return (
    <Link
      href={href}
      prefetch={isHeavyStudio ? false : undefined}
      className="group flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)] transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div>
        <span className="text-[11px] uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
          0{occasion.sortOrder}
        </span>
        <h3 className="mt-2 font-[family-name:var(--font-display)] text-2xl font-semibold text-[var(--color-text-primary)]">
          {pickLocaleText(occasion.title, locale)}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
          {pickLocaleText(occasion.description, locale)}
        </p>
      </div>
      <div className="mt-5 inline-flex items-center gap-1.5 text-xs uppercase tracking-wider text-[var(--color-accent)] group-hover:underline">
        <span>{actionLabel}</span>
        <ArrowRight size={13} />
      </div>
    </Link>
  );
}
