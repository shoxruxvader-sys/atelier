'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';

interface I18nMap {
  en?: string;
  uz?: string;
  ru?: string;
}

interface AdminOverview {
  adminEmail: string | null;
  staffRole: string | null;
  stats: {
    occasions: number;
    collections: number;
    assets: number;
    creations: number;
    activeShares: number;
  };
  occasions: Array<{
    id: string;
    slug: string;
    title_i18n: I18nMap;
    description_i18n: I18nMap;
    is_active: boolean;
    sort_order: number;
  }>;
  collections: Array<{
    id: string;
    slug: string;
    title_i18n: I18nMap;
    is_published: boolean;
    is_premium: boolean;
  }>;
  assets: Array<{
    id: string;
    name: string;
    category: string;
    is_active: boolean;
    is_premium: boolean;
  }>;
}

function pickLocalized(map: I18nMap | null | undefined, locale: AppLocale, fallback: string) {
  if (!map) return fallback;
  return map[locale] || map.en || map.uz || map.ru || fallback;
}

export default function AdminPage() {
  const t = useTranslations('admin');
  const locale = useLocale() as AppLocale;

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleUz, setTitleUz] = useState('');
  const [titleRu, setTitleRu] = useState('');
  const [savingOccasion, setSavingOccasion] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await fetch('/api/v1/admin/overview', { cache: 'no-store' });
      const json = (await res.json()) as AdminOverview & {
        error?: { message?: string };
      };
      if (!res.ok) {
        throw new Error(json.error?.message || t('loadFailed'));
      }
      setOverview(json);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : t('loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleCreateOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9-]{2,48}$/.test(cleanSlug)) {
      setFormError(t('slugValidationError'));
      return;
    }

    setSavingOccasion(true);
    try {
      const res = await fetch('/api/v1/admin/occasions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          title_i18n: {
            en: titleEn.trim(),
            uz: titleUz.trim(),
            ru: titleRu.trim(),
          },
          description_i18n: {},
          is_active: true,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('occasionCreateFailed'));
      }
      setSlug('');
      setTitleEn('');
      setTitleUz('');
      setTitleRu('');
      setFormSuccess(t('occasionAdded'));
      await loadOverview();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('occasionCreateFailed'));
    } finally {
      setSavingOccasion(false);
    }
  };

  return (
    <div className="space-y-8">
      <div id="overview" className="border-b border-[var(--color-border)] pb-4">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
          {t('title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('subtitle')}</p>
      </div>

      {loading && (
        <p className="text-sm text-[var(--color-text-secondary)]">{t('loading')}</p>
      )}

      {!loading && loadError && (
        <div className="rounded-[var(--radius-card)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-5 text-sm text-[var(--color-danger)] space-y-3">
          <p>{loadError}</p>
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-1.5 text-xs uppercase tracking-wider cursor-pointer"
          >
            {t('retryBtn')}
          </button>
        </div>
      )}

      {!loading && overview && (
        <>
          {/* Summary Metrics */}
          <section aria-label={t('navOverview')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {(
              [
                ['occasions', overview.stats.occasions],
                ['collections', overview.stats.collections],
                ['assets', overview.stats.assets],
                ['creations', overview.stats.creations],
                ['activeShares', overview.stats.activeShares],
              ] as const
            ).map(([key, val]) => (
              <div
                key={key}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4"
              >
                <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {t(`stat_${key}`)}
                </p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold">
                  {val}
                </p>
              </div>
            ))}
          </section>

          {/* Occasions Section */}
          <section
            id="occasions"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navOccasions')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addOccasionTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateOccasion} className="grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder={t('slugPlaceholder')}
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleEnPlaceholder')}
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleUzPlaceholder')}
                value={titleUz}
                onChange={(e) => setTitleUz(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder={t('titleRuPlaceholder')}
                value={titleRu}
                onChange={(e) => setTitleRu(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <div className="sm:col-span-4 flex flex-wrap items-center gap-3">
                <button
                  type="submit"
                  disabled={savingOccasion}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingOccasion ? t('saving') : t('addBtn')}
                </button>
                {formError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {formError}
                  </span>
                )}
                {formSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {formSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.occasions.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyOccasions')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {overview.occasions.map((o) => (
                  <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <span className="font-medium">
                        {pickLocalized(o.title_i18n, locale, o.slug)}
                      </span>
                      <span className="ml-2 text-xs text-[var(--color-text-secondary)]">
                        #{o.sort_order}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <code className="text-[var(--color-text-secondary)]">{o.slug}</code>
                      <span className="rounded-full border border-[var(--color-border)] px-2 py-0.5">
                        {o.is_active ? t('statusActive') : t('statusInactive')}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Collections & Assets */}
          <div className="grid gap-6 md:grid-cols-2">
            <section
              id="collections"
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {t('navCollections')}
              </h2>
              {overview.collections.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
                  {t('emptyCollections')}
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--color-border)] text-sm">
                  {overview.collections.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span>{pickLocalized(c.title_i18n, locale, c.slug)}</span>
                      <span className="text-xs text-[var(--color-text-secondary)]">
                        {c.is_published ? t('statusPublished') : t('statusDraft')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section
              id="assets"
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
            >
              <h2 className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {t('navAssets')}
              </h2>
              {overview.assets.length === 0 ? (
                <p className="mt-3 text-sm text-[var(--color-text-secondary)]">
                  {t('emptyAssets')}
                </p>
              ) : (
                <ul className="mt-3 divide-y divide-[var(--color-border)] text-sm">
                  {overview.assets.map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span>{a.name}</span>
                      <div className="flex items-center gap-2 text-xs text-[var(--color-text-secondary)]">
                        <code>{a.category}</code>
                        <span>{a.is_active ? t('statusActive') : t('statusInactive')}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
