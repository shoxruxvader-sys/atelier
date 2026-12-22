'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LetterExperience } from '@/components/recipient/LetterExperience';
import type { CreationConfig } from '@/lib/validation/creation';

type LetterResponse =
  | {
      protected: true;
      slug: string;
      locale: string;
      occasion: string;
      envelopeColor: string;
      sealId: string;
    }
  | {
      protected: false;
      slug: string;
      locale: string;
      occasion: string;
      config: CreationConfig;
      publishedAt: string;
    };

export default function RecipientLetterPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';
  const t = useTranslations('recipient');

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState<LetterResponse | null>(null);
  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetch(`/api/v1/public/letters/${encodeURIComponent(slug)}`);
        if (res.status === 404) {
          if (!cancelled) setNotFound(true);
          return;
        }
        if (!res.ok) throw new Error('Failed to load letter');
        const json = (await res.json()) as LetterResponse;
        if (!cancelled) setData(json);
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passcode.trim() || !slug) return;
    setUnlocking(true);
    setUnlockError(null);
    try {
      const res = await fetch(`/api/v1/public/letters/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passcode.trim() }),
      });
      if (res.status === 429) {
        setUnlockError(t('rateLimited'));
        return;
      }
      if (res.status === 403) {
        setUnlockError(t('wrongPasscode'));
        return;
      }
      if (!res.ok) {
        setUnlockError(t('unlockFailed'));
        return;
      }
      const json = (await res.json()) as LetterResponse;
      setData(json);
    } catch {
      setUnlockError(t('unlockFailed'));
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <main className="min-h-[80vh] px-4 py-12 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-xl tracking-wide text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
          >
            Atelier
          </Link>
        </div>

        {loading && (
          <p className="text-center text-sm text-[var(--color-text-secondary)]">
            {t('loadingLetter')}
          </p>
        )}

        {!loading && notFound && (
          <div className="mx-auto max-w-md rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center">
            <h1 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
              {t('notFoundTitle')}
            </h1>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">
              {t('notFoundBody')}
            </p>
            <Link
              href="/"
              className="mt-6 inline-block rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2 text-xs uppercase tracking-wider"
            >
              {t('backHome')}
            </Link>
          </div>
        )}

        {!loading && data?.protected && (
          <div className="mx-auto max-w-md rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-8 text-center shadow-[var(--shadow-card)]">
            <div
              className="mx-auto flex h-24 w-36 items-center justify-center rounded-[var(--radius-control)]"
              style={{ backgroundColor: data.envelopeColor }}
            >
              <img
                src={`/assets/seals/${/^[a-zA-Z0-9_-]+$/.test(data.sealId) ? data.sealId : 'seal0'}.webp`}
                alt={data.sealId}
                className="h-14 w-14 object-contain"
              />
            </div>

            <h1 className="mt-5 font-[family-name:var(--font-display)] text-2xl font-semibold">
              {t('protectedTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">
              {t('protectedBody')}
            </p>

            <form onSubmit={handleUnlock} className="mt-5 space-y-3 text-left">
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={t('passcodePlaceholder')}
                className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3.5 py-2.5 text-sm"
                required
              />
              {unlockError && (
                <p className="text-xs text-[var(--color-danger)]">{unlockError}</p>
              )}
              <button
                type="submit"
                disabled={unlocking}
                className="w-full rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2.5 text-sm font-medium text-[var(--color-accent-contrast)] disabled:opacity-40 cursor-pointer"
              >
                {unlocking ? t('unlocking') : t('unlockBtn')}
              </button>
            </form>
          </div>
        )}

        {!loading && data && !data.protected && (
          <LetterExperience config={data.config} slug={data.slug} />
        )}
      </div>
    </main>
  );
}
