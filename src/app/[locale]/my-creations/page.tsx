'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';

interface CreationListItem {
  id: string;
  title: string | null;
  occasion: string;
  locale: string;
  status: 'draft' | 'published' | 'unpublished';
  version: number;
  shareSlug: string | null;
  hasPassword: boolean;
  revokedAt: string | null;
  updatedAt: string;
  birthdayLetterId?: string | null;
  replyCount?: number;
}

export default function MyCreationsPage() {
  const t = useTranslations('dashboard');
  const tBirthday = useTranslations('birthday');
  const router = useRouter();
  const [items, setItems] = useState<CreationListItem[]>([]);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [user, setUser] = useState<{ id: string; email: string | null; role: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const loadCreations = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/creations');
      if (!res.ok) throw new Error('Failed to load creations');
      const json = (await res.json()) as {
        creations: CreationListItem[];
        authConfigured: boolean;
        user: { id: string; email: string | null; role: string } | null;
      };
      setItems(json.creations ?? []);
      setAuthConfigured(Boolean(json.authConfigured));
      setUser(json.user ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load creations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCreations();
  }, [loadCreations]);

  const handleDuplicate = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}/duplicate`, { method: 'POST' });
      if (!res.ok) throw new Error('Duplicate failed');
      await loadCreations();
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleUnpublish = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}/publish`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Unpublish failed');
      await loadCreations();
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      const res = await fetch(`/api/v1/creations/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');
      setItems((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError(t('actionFailed'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-border)] pb-6">
        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
            {t('eyebrow')}
          </p>
          <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
            {t('title')}
          </h1>
          <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('subtitle')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {user ? (
            <span className="rounded-full border border-[var(--color-border)] px-3 py-1 text-xs">
              {user.email}
            </span>
          ) : (
            <Link
              href="/auth/sign-in"
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3.5 py-2 text-xs uppercase tracking-wider hover:bg-[var(--color-surface-muted)]"
            >
              {t('signInBtn')}
            </Link>
          )}
          <Link
            href="/create"
            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-4 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)]"
          >
            {t('newLetterBtn')}
          </Link>
        </div>
      </div>

      {!authConfigured && (
        <div className="mt-5 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 px-4 py-3 text-xs text-[var(--color-text-secondary)]">
          {t('guestModeNote')}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 px-4 py-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-sm text-[var(--color-text-secondary)]">{t('loading')}</p>
        ) : items.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-10 text-center">
            <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold">
              {t('emptyTitle')}
            </h2>
            <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{t('emptyBody')}</p>
            <Link
              href="/create"
              className="mt-5 inline-block rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 py-2.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)]"
            >
              {t('newLetterBtn')}
            </Link>
          </div>
        ) : (
          <div className="grid gap-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-5"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">
                      {item.title || t('untitled')}
                    </h2>
                    <span className="rounded-full border border-[var(--color-border)] px-2.5 py-0.5 text-[11px] uppercase tracking-wider">
                      {t(`status_${item.status}`)}
                    </span>
                    {item.hasPassword && (
                      <span className="rounded-full bg-[var(--color-surface-muted)] px-2.5 py-0.5 text-[11px]">
                        {t('protectedBadge')}
                      </span>
                    )}
                    {item.birthdayLetterId && (item.replyCount ?? 0) > 0 && (
                      <span className="rounded-full border border-[var(--color-accent-gold)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-accent)]">
                        {tBirthday('myLettersReplyBadge', { count: item.replyCount ?? 0 })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--color-text-secondary)]">
                    {item.occasion} · {item.locale.toUpperCase()} · v{item.version} ·{' '}
                    {new Date(item.updatedAt).toLocaleDateString()}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      router.push(
                        item.birthdayLetterId
                          ? `/create/birthday?letterId=${item.birthdayLetterId}`
                          : `/create/content?draftId=${item.id}`,
                      )
                    }
                    className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium cursor-pointer hover:bg-[var(--color-surface-muted)]"
                  >
                    {t('editBtn')}
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => handleDuplicate(item.id)}
                    className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs cursor-pointer hover:bg-[var(--color-surface-muted)]"
                  >
                    {t('duplicateBtn')}
                  </button>

                  {item.status === 'published' && item.shareSlug && (
                    <>
                      <Link
                        href={`/l/${item.shareSlug}`}
                        className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-[var(--color-accent-contrast)]"
                      >
                        {t('openShareBtn')}
                      </Link>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleUnpublish(item.id)}
                        className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs text-[var(--color-text-secondary)] cursor-pointer"
                      >
                        {t('unpublishBtn')}
                      </button>
                    </>
                  )}

                  {confirmDeleteId === item.id ? (
                    <span className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => handleDelete(item.id)}
                        className="rounded-[var(--radius-control)] bg-[var(--color-danger)] px-3 py-1.5 text-xs font-medium text-white cursor-pointer"
                      >
                        ✓ {t('deleteBtn')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs text-[var(--color-text-secondary)] cursor-pointer"
                      >
                        ✕
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-1.5 text-xs text-[var(--color-danger)] cursor-pointer"
                    >
                      {t('deleteBtn')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
