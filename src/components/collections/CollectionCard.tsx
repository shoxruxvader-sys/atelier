import React from 'react';
import { Link } from '@/i18n/navigation';
import { pickLocaleText, type CollectionItem } from '@/lib/catalog/repository';
import type { AppLocale } from '@/i18n/routing';

interface CollectionCardProps {
  collection: CollectionItem;
  locale: AppLocale;
  freeLabel: string;
  viewLabel: string;
}

export function CollectionCard({
  collection,
  locale,
  freeLabel,
  viewLabel,
}: CollectionCardProps) {
  const firstTemplate = collection.templates[0];
  const envColor = firstTemplate?.envelopeColor ?? '#1B2438';
  const paperColor = firstTemplate?.paperColor ?? '#F4ECDD';
  const accentColor = firstTemplate?.accentColor ?? '#B08D57';

  return (
    <Link
      href={`/collections/${encodeURIComponent(collection.slug)}`}
      className="group flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] shadow-[var(--shadow-soft)] transition-transform duration-200 hover:-translate-y-0.5"
    >
      <div
        className="relative flex h-44 items-center justify-center p-6"
        style={{
          backgroundColor: envColor,
          backgroundImage: collection.coverImageUrl
            ? `url(${collection.coverImageUrl})`
            : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div
          className="flex h-28 w-44 flex-col items-center justify-center rounded-[3px] border p-3 shadow-md transition-transform duration-300 group-hover:-translate-y-1"
          style={{
            backgroundColor: paperColor,
            borderColor: accentColor,
          }}
        >
          <span
            className="text-[10px] uppercase tracking-[0.22em]"
            style={{ color: accentColor }}
          >
            Atelier
          </span>
          <span className="mt-1 font-[family-name:var(--font-display)] text-sm italic text-[#221D17]">
            {pickLocaleText(collection.title, locale)}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[var(--color-text-primary)]">
              {pickLocaleText(collection.title, locale)}
            </h3>
            {!collection.isPremium && (
              <span className="rounded-[var(--radius-pill)] border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]">
                {freeLabel}
              </span>
            )}
          </div>
          <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {pickLocaleText(collection.description, locale)}
          </p>
        </div>

        <div className="mt-4 text-xs uppercase tracking-wider text-[var(--color-accent)] group-hover:underline">
          {viewLabel} →
        </div>
      </div>
    </Link>
  );
}
