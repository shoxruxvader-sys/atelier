'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

export default function PublishStepPage() {
  const t = useTranslations('wizard');
  const locale = useLocale();
  const { creationId, version, config, isLoading, saveNow, startNewDraft } = useCreation();

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!creationId) return;
    let cancelled = false;
    fetch(`/api/v1/creations/${creationId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { status?: string; shareMeta?: { slug: string; hasPassword: boolean; revokedAt: string | null } | null } | null) => {
        if (cancelled || !json) return;
        if (json.status === 'published' && json.shareMeta && !json.shareMeta.revokedAt) {
          setPublishedSlug(json.shareMeta.slug);
          setHasPassword(json.shareMeta.hasPassword);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [creationId]);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  const missingBody = !config.content.body.trim();

  const handlePublish = async () => {
    if (!creationId) return;
    setError(null);
    if (usePassword && password.trim().length < 4) {
      setError(t('publishPasswordMinError'));
      return;
    }

    setPublishing(true);
    try {
      await saveNow();
      const res = await fetch(`/api/v1/creations/${creationId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password: usePassword ? password.trim() : null,
        }),
      });
      const json = (await res.json()) as {
        slug?: string;
        hasPassword?: boolean;
        message?: string;
      };
      if (!res.ok || !json.slug) {
        throw new Error(json.message || 'Publish failed');
      }
      setPublishedSlug(json.slug);
      setHasPassword(Boolean(json.hasPassword));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish');
    } finally {
      setPublishing(false);
    }
  };

  const handleUnpublish = async () => {
    if (!creationId) return;
    setUnpublishing(true);
    setError(null);
    try {
      const res = await fetch(`/api/v1/creations/${creationId}/publish`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Unable to unpublish');
      setPublishedSlug(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unpublish failed');
    } finally {
      setUnpublishing(false);
    }
  };

  const sharePath = publishedSlug ? `/${locale}/l/${publishedSlug}` : null;
  const fullShareUrl =
    sharePath && typeof window !== 'undefined'
      ? `${window.location.origin}${sharePath}`
      : sharePath ?? '';

  const handleCopy = async () => {
    if (!fullShareUrl) return;
    try {
      await navigator.clipboard.writeText(fullShareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('publishTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('publishSub')}</p>

      {missingBody && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-warning)] bg-[var(--color-surface-muted)] p-3 text-sm text-[var(--color-warning)]">
          {t('missingBodyWarning')}
        </div>
      )}

      {error && (
        <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 bg-[var(--color-danger)]/10 p-3 text-sm text-[var(--color-danger)]">
          {error}
        </div>
      )}

      <div className="mt-6 space-y-5 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] pb-3 text-xs text-[var(--color-text-secondary)]">
          <span>
            {t('publishDraftLabel')}: <code>{creationId}</code> · v{version}
          </span>
          <span>{config.occasion}</span>
        </div>

        {/* Optional Passcode */}
        <div className="space-y-3">
          <label className="inline-flex items-center gap-2.5 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={usePassword}
              onChange={(e) => setUsePassword(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-accent)]"
            />
            <span>{t('publishProtectToggle')}</span>
          </label>

          {usePassword && (
            <div>
              <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {t('publishPasswordLabel')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={t('publishPasswordPlaceholder')}
                className="mt-1 w-full max-w-sm rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
              />
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={publishing || missingBody}
            onClick={handlePublish}
            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 py-2.5 text-sm font-medium text-white disabled:opacity-40 cursor-pointer"
          >
            {publishing
              ? t('publishPublishing')
              : publishedSlug
                ? t('publishUpdateBtn')
                : t('publishActionBtn')}
          </button>

          <button
            type="button"
            onClick={() => startNewDraft()}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-4 py-2.5 text-xs uppercase tracking-wider cursor-pointer hover:bg-[var(--color-surface-muted)]"
          >
            {t('newDraft')}
          </button>
        </div>

        {/* Published Share Card */}
        {publishedSlug && (
          <div className="mt-4 rounded-[var(--radius-control)] border border-[var(--color-success)]/40 bg-[var(--color-surface-muted)]/40 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-[var(--color-success)]">
                {t('publishSuccessTitle')}
              </p>
              {hasPassword && (
                <span className="rounded-full border border-[var(--color-border)] px-2.5 py-0.5 text-[11px]">
                  {t('publishProtectedBadge')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={fullShareUrl}
                className="min-w-[220px] flex-1 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1.5 text-xs font-medium cursor-pointer"
              >
                {copied ? t('publishCopied') : t('publishCopyBtn')}
              </button>
              <Link
                href={`/l/${publishedSlug}`}
                className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 py-1.5 text-xs font-medium text-white"
              >
                {t('publishOpenLink')}
              </Link>
            </div>

            <button
              type="button"
              disabled={unpublishing}
              onClick={handleUnpublish}
              className="text-xs text-[var(--color-danger)] underline cursor-pointer"
            >
              {unpublishing ? '…' : t('publishUnpublishBtn')}
            </button>
          </div>
        )}
      </div>

      <WizardNavigation currentStep="publish" />
    </div>
  );
}
