'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

interface AdminOverview {
  adminEmail: string | null;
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
    name_en: string;
    name_uz: string;
    name_ru: string;
    is_active: boolean;
  }>;
  collections: Array<{
    id: string;
    slug: string;
    title_en: string;
    is_published: boolean;
    is_premium: boolean;
  }>;
  assets: Array<{
    id: string;
    name: string;
    category: string;
    is_active: boolean;
  }>;
}

export default function AdminPage() {
  const t = useTranslations('admin');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [gateReason, setGateReason] = useState<
    'SUPABASE_UNCONFIGURED' | 'UNAUTHORIZED' | 'FORBIDDEN' | null
  >(null);

  const [slug, setSlug] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [nameUz, setNameUz] = useState('');
  const [nameRu, setNameRu] = useState('');
  const [savingOccasion, setSavingOccasion] = useState(false);
  const [formMsg, setFormMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setGateReason(null);
    try {
      const res = await fetch('/api/v1/admin/overview');
      if (res.status === 401) {
        const json = (await res.json()) as {
          error?: { details?: { reason?: string } };
        };
        setGateReason(
          json.error?.details?.reason === 'SUPABASE_UNCONFIGURED'
            ? 'SUPABASE_UNCONFIGURED'
            : 'UNAUTHORIZED',
        );
        return;
      }
      if (res.status === 403) {
        setGateReason('FORBIDDEN');
        return;
      }
      if (!res.ok) throw new Error('Failed to load admin overview');
      const json = (await res.json()) as AdminOverview;
      setOverview(json);
    } catch {
      setGateReason('UNAUTHORIZED');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleCreateOccasion = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOccasion(true);
    setFormMsg(null);
    try {
      const res = await fetch('/api/v1/admin/occasions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name_en: nameEn.trim(),
          name_uz: nameUz.trim(),
          name_ru: nameRu.trim(),
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: { message?: string } };
        throw new Error(err.error?.message || 'Failed');
      }
      setSlug('');
      setNameEn('');
      setNameUz('');
      setNameRu('');
      setFormMsg(t('occasionAdded'));
      await loadOverview();
    } catch (err) {
      setFormMsg(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingOccasion(false);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="border-b border-[var(--color-border)] pb-5">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
          Atelier Admin
        </p>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
          {t('title')}
        </h1>
        <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('subtitle')}</p>
      </div>

      {loading && <p className="mt-6 text-sm text-[var(--color-text-secondary)]">…</p>}

      {!loading && gateReason && (
        <div className="mt-6 max-w-xl rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 space-y-3">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
            {gateReason === 'FORBIDDEN' ? t('forbiddenTitle') : t('authRequiredTitle')}
          </h2>
          <p className="text-sm text-[var(--color-text-secondary)]">
            {gateReason === 'SUPABASE_UNCONFIGURED'
              ? t('unconfiguredBody')
              : gateReason === 'FORBIDDEN'
                ? t('forbiddenBody')
                : t('authRequiredBody')}
          </p>
          <div className="pt-2 flex gap-3">
            {gateReason === 'UNAUTHORIZED' && (
              <Link
                href="/auth/sign-in"
                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-white"
              >
                {t('signInBtn')}
              </Link>
            )}
            <Link
              href="/"
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider"
            >
              {t('backHome')}
            </Link>
          </div>
        </div>
      )}

      {!loading && overview && (
        <div className="mt-6 space-y-8">
          {/* Summary Metrics */}
          <div className="grid gap-4 sm:grid-cols-5">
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
          </div>

          {/* Add Occasion Form */}
          <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
              {t('addOccasionTitle')}
            </h2>
            <form onSubmit={handleCreateOccasion} className="mt-4 grid gap-3 sm:grid-cols-4">
              <input
                type="text"
                required
                placeholder="slug (e.g. gratitude)"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="English name"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="O‘zbekcha nomi"
                value={nameUz}
                onChange={(e) => setNameUz(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Русское название"
                value={nameRu}
                onChange={(e) => setNameRu(e.target.value)}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
              <div className="sm:col-span-4 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={savingOccasion}
                  className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-white cursor-pointer"
                >
                  {savingOccasion ? '…' : t('addBtn')}
                </button>
                {formMsg && (
                  <span className="text-xs text-[var(--color-text-secondary)]">{formMsg}</span>
                )}
              </div>
            </form>
          </section>

          {/* Occasions & Collections */}
          <div className="grid gap-6 md:grid-cols-2">
            <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {t('stat_occasions')}
              </h3>
              <ul className="mt-3 divide-y divide-[var(--color-border)] text-sm">
                {overview.occasions.map((o) => (
                  <li key={o.id} className="flex items-center justify-between py-2">
                    <span>{o.name_en}</span>
                    <code className="text-xs text-[var(--color-text-secondary)]">{o.slug}</code>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
              <h3 className="font-[family-name:var(--font-display)] text-lg font-semibold">
                {t('stat_collections')}
              </h3>
              <ul className="mt-3 divide-y divide-[var(--color-border)] text-sm">
                {overview.collections.map((c) => (
                  <li key={c.id} className="flex items-center justify-between py-2">
                    <span>{c.title_en}</span>
                    <span className="text-xs text-[var(--color-text-secondary)]">
                      {c.is_published ? 'Published' : 'Draft'}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      )}
    </main>
  );
}
