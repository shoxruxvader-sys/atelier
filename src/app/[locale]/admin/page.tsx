'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { ALLOWED_ASSET_CATEGORIES, type AssetCategory } from '@/lib/catalog/assets';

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
    description_i18n?: I18nMap | null;
    occasion_id?: string | null;
    cover_asset_id?: string | null;
    is_published: boolean;
    is_premium: boolean;
  }>;
  assets: Array<{
    id: string;
    name: string;
    category: string;
    storage_path?: string;
    mime_type?: string;
    is_active: boolean;
    is_premium: boolean;
  }>;
}

function pickLocalized(map: I18nMap | null | undefined, locale: AppLocale, fallback: string) {
  if (!map) return fallback;
  return map[locale] || map.en || map.uz || map.ru || fallback;
}

const SLUG_RE = /^[a-z0-9-]{2,48}$/;

export default function AdminPage() {
  const t = useTranslations('admin');
  const locale = useLocale() as AppLocale;

  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Occasion form state
  const [slug, setSlug] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [titleUz, setTitleUz] = useState('');
  const [titleRu, setTitleRu] = useState('');
  const [savingOccasion, setSavingOccasion] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  // Collection form state
  const [colSlug, setColSlug] = useState('');
  const [colTitleEn, setColTitleEn] = useState('');
  const [colTitleUz, setColTitleUz] = useState('');
  const [colTitleRu, setColTitleRu] = useState('');
  const [colDescEn, setColDescEn] = useState('');
  const [colDescUz, setColDescUz] = useState('');
  const [colDescRu, setColDescRu] = useState('');
  const [colOccasionId, setColOccasionId] = useState('');
  const [colCoverAssetId, setColCoverAssetId] = useState('');
  const [colEnvelopeColor, setColEnvelopeColor] = useState('#6A2230');
  const [colPaperColor, setColPaperColor] = useState('#F4ECDD');
  const [colAccentColor, setColAccentColor] = useState('#B08D57');
  const [colPublished, setColPublished] = useState(true);
  const [savingCollection, setSavingCollection] = useState(false);
  const [colError, setColError] = useState<string | null>(null);
  const [colSuccess, setColSuccess] = useState<string | null>(null);
  const [togglingColId, setTogglingColId] = useState<string | null>(null);

  // Asset form state
  const [assetMode, setAssetMode] = useState<'upload' | 'url'>('upload');
  const [assetName, setAssetName] = useState('');
  const [assetCategory, setAssetCategory] = useState<AssetCategory>('flower');
  const [assetPath, setAssetPath] = useState('');
  const [assetFile, setAssetFile] = useState<File | null>(null);
  const [assetPreviewUrl, setAssetPreviewUrl] = useState<string | null>(null);
  const [assetLicense, setAssetLicense] = useState('Atelier Original');
  const [assetActive, setAssetActive] = useState(true);
  const [savingAsset, setSavingAsset] = useState(false);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [assetSuccess, setAssetSuccess] = useState<string | null>(null);
  const [togglingAssetId, setTogglingAssetId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!assetFile) {
      setAssetPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(assetFile);
    setAssetPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [assetFile]);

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
    if (!SLUG_RE.test(cleanSlug)) {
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

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    setColError(null);
    setColSuccess(null);

    const cleanSlug = colSlug.trim().toLowerCase();
    if (!SLUG_RE.test(cleanSlug)) {
      setColError(t('slugValidationError'));
      return;
    }

    setSavingCollection(true);
    try {
      const res = await fetch('/api/v1/admin/collections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: cleanSlug,
          title_i18n: {
            en: colTitleEn.trim(),
            uz: colTitleUz.trim(),
            ru: colTitleRu.trim(),
          },
          description_i18n: {
            en: colDescEn.trim(),
            uz: colDescUz.trim(),
            ru: colDescRu.trim(),
          },
          occasion_id: colOccasionId || null,
          cover_asset_id: colCoverAssetId || null,
          envelope_color: colEnvelopeColor,
          paper_color: colPaperColor,
          accent_color: colAccentColor,
          is_published: colPublished,
          is_premium: false,
        }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionCreateFailed'));
      }
      setColSlug('');
      setColTitleEn('');
      setColTitleUz('');
      setColTitleRu('');
      setColDescEn('');
      setColDescUz('');
      setColDescRu('');
      setColOccasionId('');
      setColCoverAssetId('');
      setColSuccess(t('collectionAdded'));
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionCreateFailed'));
    } finally {
      setSavingCollection(false);
    }
  };

  const handleToggleCollectionPublished = async (id: string, nextPublished: boolean) => {
    setTogglingColId(id);
    setColError(null);
    try {
      const res = await fetch('/api/v1/admin/collections', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_published: nextPublished }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('collectionUpdateFailed'));
      }
      await loadOverview();
    } catch (err) {
      setColError(err instanceof Error ? err.message : t('collectionUpdateFailed'));
    } finally {
      setTogglingColId(null);
    }
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setAssetError(null);
    setAssetSuccess(null);

    if (assetMode === 'upload' && !assetFile) {
      setAssetError(t('assetFileRequired'));
      return;
    }

    if (assetMode === 'url') {
      const trimmed = assetPath.trim();
      if (!trimmed.startsWith('/assets/') && !trimmed.startsWith('https://')) {
        setAssetError(t('assetPathInvalid'));
        return;
      }
    }

    setSavingAsset(true);
    try {
      let res: Response;
      if (assetMode === 'upload' && assetFile) {
        const fd = new FormData();
        fd.append('file', assetFile);
        fd.append('name', assetName.trim());
        fd.append('category', assetCategory);
        fd.append('license_source', assetLicense.trim() || 'Atelier Original');
        fd.append('is_active', String(assetActive));
        fd.append('is_premium', 'false');

        res = await fetch('/api/v1/admin/assets', {
          method: 'POST',
          body: fd,
        });
      } else {
        res = await fetch('/api/v1/admin/assets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: assetName.trim(),
            category: assetCategory,
            storage_path: assetPath.trim(),
            license_source: assetLicense.trim() || 'Atelier Original',
            is_active: assetActive,
            is_premium: false,
          }),
        });
      }

      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetCreateFailed'));
      }

      setAssetName('');
      setAssetPath('');
      setAssetFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      setAssetSuccess(t('assetAdded'));
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetCreateFailed'));
    } finally {
      setSavingAsset(false);
    }
  };

  const handleToggleAssetActive = async (id: string, nextActive: boolean) => {
    setTogglingAssetId(id);
    setAssetError(null);
    try {
      const res = await fetch('/api/v1/admin/assets', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, is_active: nextActive }),
      });
      const json = (await res.json()) as { error?: { message?: string } };
      if (!res.ok) {
        throw new Error(json.error?.message || t('assetUpdateFailed'));
      }
      await loadOverview();
    } catch (err) {
      setAssetError(err instanceof Error ? err.message : t('assetUpdateFailed'));
    } finally {
      setTogglingAssetId(null);
    }
  };

  const occasionById = new Map((overview?.occasions ?? []).map((o) => [o.id, o]));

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

          {/* Collections Section */}
          <section
            id="collections"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navCollections')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addCollectionTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateCollection} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-4">
                <input
                  type="text"
                  required
                  placeholder={t('collectionSlugPlaceholder')}
                  value={colSlug}
                  onChange={(e) => setColSlug(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleEnPlaceholder')}
                  value={colTitleEn}
                  onChange={(e) => setColTitleEn(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleUzPlaceholder')}
                  value={colTitleUz}
                  onChange={(e) => setColTitleUz(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  required
                  placeholder={t('titleRuPlaceholder')}
                  value={colTitleRu}
                  onChange={(e) => setColTitleRu(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  placeholder={t('descEnPlaceholder')}
                  value={colDescEn}
                  onChange={(e) => setColDescEn(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder={t('descUzPlaceholder')}
                  value={colDescUz}
                  onChange={(e) => setColDescUz(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
                <input
                  type="text"
                  placeholder={t('descRuPlaceholder')}
                  value={colDescRu}
                  onChange={(e) => setColDescRu(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('occasionLabel')}</span>
                  <select
                    value={colOccasionId}
                    onChange={(e) => setColOccasionId(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                  >
                    <option value="">{t('allOccasionsOption')}</option>
                    {overview.occasions.map((o) => (
                      <option key={o.id} value={o.id}>
                        {pickLocalized(o.title_i18n, locale, o.slug)}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('coverAssetLabel')}</span>
                  <select
                    value={colCoverAssetId}
                    onChange={(e) => setColCoverAssetId(e.target.value)}
                    className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                  >
                    <option value="">{t('noCoverAssetOption')}</option>
                    {overview.assets
                      .filter((a) => a.is_active)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.name} ({t(`assetCat_${a.category as AssetCategory}`)})
                        </option>
                      ))}
                  </select>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('envelopeColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colEnvelopeColor}
                      onChange={(e) => setColEnvelopeColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colEnvelopeColor}
                    </code>
                  </div>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('paperColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colPaperColor}
                      onChange={(e) => setColPaperColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colPaperColor}
                    </code>
                  </div>
                </label>

                <label className="block text-xs text-[var(--color-text-secondary)]">
                  <span className="mb-1 block">{t('accentColorLabel')}</span>
                  <div className="flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5">
                    <input
                      type="color"
                      value={colAccentColor}
                      onChange={(e) => setColAccentColor(e.target.value)}
                      className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <code className="text-xs text-[var(--color-text-primary)]">
                      {colAccentColor}
                    </code>
                  </div>
                </label>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={colPublished}
                    onChange={(e) => setColPublished(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {t('publishNowLabel')}
                </label>

                <button
                  type="submit"
                  disabled={savingCollection}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingCollection ? t('saving') : t('addCollectionBtn')}
                </button>

                {colError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {colError}
                  </span>
                )}
                {colSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {colSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.collections.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyCollections')}</p>
            ) : (
              <ul className="divide-y divide-[var(--color-border)] text-sm">
                {overview.collections.map((c) => {
                  const occ = c.occasion_id ? occasionById.get(c.occasion_id) : null;
                  return (
                    <li
                      key={c.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                    >
                      <div className="min-w-0">
                        <span className="font-medium">
                          {pickLocalized(c.title_i18n, locale, c.slug)}
                        </span>
                        <code className="ml-2 text-xs text-[var(--color-text-secondary)]">
                          {c.slug}
                        </code>
                        {occ && (
                          <span className="ml-2 rounded-full border border-[var(--color-border)] px-2 py-0.5 text-[11px] text-[var(--color-text-secondary)]">
                            {pickLocalized(occ.title_i18n, locale, occ.slug)}
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={togglingColId === c.id}
                        onClick={() => void handleToggleCollectionPublished(c.id, !c.is_published)}
                        className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs hover:bg-[var(--color-surface-muted)]/30 disabled:opacity-40 cursor-pointer"
                      >
                        {c.is_published ? t('statusPublished') : t('statusDraft')}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Assets Section */}
          <section
            id="assets"
            className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-5"
          >
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                {t('navAssets')}
              </h2>
              <p className="mt-0.5 text-xs text-[var(--color-text-secondary)]">
                {t('addAssetTitle')}
              </p>
            </div>

            <form onSubmit={handleCreateAsset} className="space-y-4">
              {/* Upload vs URL mode switch */}
              <div className="inline-flex rounded-[var(--radius-control)] border border-[var(--color-border)] p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setAssetMode('upload');
                    setAssetError(null);
                  }}
                  className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 transition-colors cursor-pointer ${
                    assetMode === 'upload'
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  }`}
                >
                  {t('assetModeUpload')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAssetMode('url');
                    setAssetError(null);
                  }}
                  className={`rounded-[calc(var(--radius-control)-2px)] px-3 py-1.5 transition-colors cursor-pointer ${
                    assetMode === 'url'
                      ? 'bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                      : 'text-[var(--color-text-secondary)]'
                  }`}
                >
                  {t('assetModeUrl')}
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  placeholder={t('assetNamePlaceholder')}
                  value={assetName}
                  onChange={(e) => setAssetName(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />

                <select
                  aria-label={t('assetCategoryLabel')}
                  value={assetCategory}
                  onChange={(e) => setAssetCategory(e.target.value as AssetCategory)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-text-primary)]"
                >
                  {ALLOWED_ASSET_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {t(`assetCat_${cat}`)}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  maxLength={120}
                  placeholder={t('assetLicensePlaceholder')}
                  value={assetLicense}
                  onChange={(e) => setAssetLicense(e.target.value)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              </div>

              {assetMode === 'upload' ? (
                <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-control)] border border-dashed border-[var(--color-border)] p-4">
                  {assetPreviewUrl && (
                    <img
                      src={assetPreviewUrl}
                      alt={assetName || 'Preview'}
                      className="h-14 w-14 rounded border border-[var(--color-border)] bg-[#f4ecdd] object-contain p-1"
                    />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <label className="block text-xs font-medium text-[var(--color-text-primary)]">
                      {t('assetFileLabel')}
                    </label>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/webp,image/png,image/jpeg"
                      onChange={(e) => setAssetFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs text-[var(--color-text-secondary)] file:mr-3 file:rounded-[var(--radius-control)] file:border file:border-[var(--color-border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:text-[var(--color-text-primary)] file:cursor-pointer"
                    />
                    <p className="text-[11px] text-[var(--color-text-secondary)]">
                      {t('assetFileHint')}
                    </p>
                  </div>
                </div>
              ) : (
                <input
                  type="text"
                  required
                  placeholder={t('assetPathPlaceholder')}
                  value={assetPath}
                  onChange={(e) => setAssetPath(e.target.value)}
                  className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
                />
              )}

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--color-text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={assetActive}
                    onChange={(e) => setAssetActive(e.target.checked)}
                    className="h-4 w-4 accent-[var(--color-accent)]"
                  />
                  {t('assetActiveNowLabel')}
                </label>

                <button
                  type="submit"
                  disabled={savingAsset}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
                >
                  {savingAsset ? t('saving') : t('addAssetBtn')}
                </button>

                {assetError && (
                  <span role="alert" className="text-xs text-[var(--color-danger)]">
                    {assetError}
                  </span>
                )}
                {assetSuccess && (
                  <span role="status" className="text-xs text-[var(--color-success)]">
                    {assetSuccess}
                  </span>
                )}
              </div>
            </form>

            {overview.assets.length === 0 ? (
              <p className="text-sm text-[var(--color-text-secondary)]">{t('emptyAssets')}</p>
            ) : (
              <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 text-sm">
                {overview.assets.map((a) => (
                  <li
                    key={a.id}
                    className="flex items-center justify-between gap-3 rounded-[var(--radius-control)] border border-[var(--color-border)] p-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      {a.storage_path ? (
                        <img
                          src={a.storage_path}
                          alt={a.name}
                          width={40}
                          height={40}
                          loading="lazy"
                          className="h-10 w-10 shrink-0 rounded border border-[var(--color-border)] bg-[#f4ecdd] object-contain p-0.5"
                        />
                      ) : (
                        <div className="h-10 w-10 shrink-0 rounded border border-[var(--color-border)] bg-[var(--color-surface-muted)]/30" />
                      )}
                      <div className="min-w-0">
                        <p className="truncate font-medium">{a.name}</p>
                        <p className="text-[11px] text-[var(--color-text-secondary)]">
                          {t(`assetCat_${a.category as AssetCategory}`)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={togglingAssetId === a.id}
                      onClick={() => void handleToggleAssetActive(a.id, !a.is_active)}
                      className="shrink-0 rounded-full border border-[var(--color-border)] px-2.5 py-1 text-[11px] hover:bg-[var(--color-surface-muted)]/30 disabled:opacity-40 cursor-pointer"
                    >
                      {a.is_active ? t('statusActive') : t('statusInactive')}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
