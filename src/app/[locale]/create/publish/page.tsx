'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { Link } from '@/i18n/navigation';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { StationeryPreview } from '@/components/stationery/StationeryPreview';

const CELEBRATION_PETALS = Array.from({ length: 18 }, (_, i) => ({
  id: i,
  left: `${5 + ((i * 19) % 90)}%`,
  delay: `${(i % 6) * 0.14}s`,
  dur: `${2.2 + (i % 4) * 0.22}s`,
  drift: `${i % 2 === 0 ? 1 : -1}${24 + (i % 5) * 14}px`,
  spin: `${220 + (i % 5) * 45}deg`,
  color: i % 3 === 0 ? '#e9b9c0' : i % 3 === 1 ? '#b79a62' : '#6f7a3a',
  isPetal: i % 2 === 0,
}));

export default function PublishStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const locale = useLocale();
  const router = useRouter();
  const { creationId, version, config, isLoading, saveNow, startNewDraft } = useCreation();

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [unpublishing, setUnpublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    setPublishedSlug(null);
    setHasPassword(false);
    setUsePassword(false);
    setPassword('');
    setError(null);
    if (!creationId) return;
    let cancelled = false;
    fetch(`/api/v1/creations/${creationId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { status?: string; shareMeta?: { slug: string; hasPassword: boolean; revokedAt: string | null } | null } | null) => {
        if (cancelled || !json) return;
        if (json.status === 'published' && json.shareMeta && !json.shareMeta.revokedAt) {
          setPublishedSlug(json.shareMeta.slug);
          setHasPassword(json.shareMeta.hasPassword);
          setUsePassword(json.shareMeta.hasPassword);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [creationId]);

  useEffect(() => {
    if (!showCelebration) return;
    const timer = window.setTimeout(() => {
      setShowCelebration(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [showCelebration]);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const missingBody = !config.content.body.trim();

  const handlePublish = async () => {
    if (!creationId) return;
    setError(null);
    const trimmedPassword = password.trim();
    const keepExisting = Boolean(usePassword && hasPassword && trimmedPassword.length === 0);

    if (usePassword && !keepExisting && trimmedPassword.length < 4) {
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
          password: usePassword && trimmedPassword.length > 0 ? trimmedPassword : null,
          keepExistingPassword: keepExisting,
        }),
      });
      const json = (await res.json()) as {
        slug?: string;
        hasPassword?: boolean;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.slug) {
        throw new Error(json.error?.message || json.message || 'Publish failed');
      }
      setPublishedSlug(json.slug);
      setHasPassword(Boolean(json.hasPassword));
      setPassword('');
      if (!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
        setShowCelebration(true);
      }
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
      {/* 3-second falling petals & confetti celebration (removed from DOM after 3s) */}
      {showCelebration && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[90] overflow-hidden"
        >
          {CELEBRATION_PETALS.map((p) => (
            <span
              key={p.id}
              className="atelier-petal-particle absolute top-0 block"
              style={{
                left: p.left,
                ['--fall-delay' as string]: p.delay,
                ['--fall-dur' as string]: p.dur,
                ['--drift-x' as string]: p.drift,
                ['--spin-end' as string]: p.spin,
              }}
            >
              {p.isPetal ? (
                <svg width="16" height="20" viewBox="0 0 16 20">
                  <path d="M8 1 C14 5, 15 13, 8 19 C1 13, 2 5, 8 1 Z" fill={p.color} />
                </svg>
              ) : (
                <span
                  className="block h-2.5 w-2.5 rounded-xs"
                  style={{ backgroundColor: p.color }}
                />
              )}
            </span>
          ))}
        </div>
      )}

      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('publishTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('publishSub')}</p>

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

      {/* Wax-Sealed Envelope Publish Sticker */}
      <div className="sticker-base sticker-scallop mt-6 space-y-5 p-6">
        {/* Decorative wax-sealed envelope crest */}
        <div className="relative flex items-center justify-between gap-3 border-b border-dashed border-[#b79a62]/60 pb-4">
          <div className="font-label-sans text-xs text-[#5c4347]">
            <span>
              {t('publishDraftLabel')}: <code>{creationId}</code> · v{version}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-label-sans rounded-full bg-[#6f7a3a] px-3 py-1 text-[11px] uppercase tracking-wider text-[#fbf6ee]">
              {config.occasion}
            </span>
            <span
              aria-hidden="true"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#e9b9c0] ring-2 ring-[#b79a62]/70 shadow-sm"
            >
              <span className="h-3.5 w-3.5 rounded-full border border-[#6a1628]/60" />
            </span>
          </div>
        </div>

        {/* Optional Passcode */}
        <div className="space-y-3">
          <label className="inline-flex min-h-[44px] items-center gap-2.5 text-sm text-[#2d181c] cursor-pointer">
            <input
              type="checkbox"
              checked={usePassword}
              onChange={(e) => setUsePassword(e.target.checked)}
              className="h-4 w-4 accent-[#6a1628]"
            />
            <span>{t('publishProtectToggle')}</span>
          </label>

          {usePassword && (
            <div>
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('publishPasswordLabel')}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  hasPassword
                    ? t('publishNewPasswordPlaceholder')
                    : t('publishPasswordPlaceholder')
                }
                className="mt-1 min-h-[44px] w-full max-w-sm rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
              />
              {hasPassword && (
                <p className="mt-1 text-xs text-[#5c4347]">
                  {t('publishKeepExistingPasswordHint')}
                </p>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            disabled={publishing || missingBody}
            onClick={handlePublish}
            className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] bg-[#6a1628] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[#fbf6ee] shadow-md hover:bg-[#5a0f1f] disabled:opacity-40 cursor-pointer"
          >
            {publishing
              ? t('publishPublishing')
              : publishedSlug
                ? t('publishUpdateBtn')
                : t('publishActionBtn')}
          </button>

          <button
            type="button"
            onClick={async () => {
              await startNewDraft();
              router.push('/create/occasion');
            }}
            className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] border border-[#b79a62] bg-[#f1e6d6] px-4 py-2.5 text-xs uppercase tracking-wider text-[#2d181c] cursor-pointer hover:bg-[#e9dcc7]"
          >
            {t('newDraft')}
          </button>
        </div>

        {/* Published Share Card */}
        {publishedSlug && (
          <div className="mt-4 space-y-3 rounded-[14px] border border-[#465824]/40 bg-[#f1e6d6]/75 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#465824]">{t('publishSuccessTitle')}</p>
              {hasPassword && (
                <span className="font-label-sans rounded-full border border-[#b79a62] px-2.5 py-0.5 text-[11px] text-[#2d181c]">
                  {t('publishProtectedBadge')}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                readOnly
                value={fullShareUrl}
                className="min-h-[44px] min-w-[220px] flex-1 rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-1.5 text-xs text-[#2d181c]"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] border border-[#b79a62] bg-[#fffdf9] px-4 py-1.5 text-xs font-medium text-[#2d181c] cursor-pointer"
              >
                {copied ? t('publishCopied') : t('publishCopyBtn')}
              </button>
              <Link
                href={`/l/${publishedSlug}`}
                className="font-label-sans inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] bg-[#6a1628] px-4 py-1.5 text-xs font-medium text-[#fbf6ee]"
              >
                {t('publishOpenLink')}
              </Link>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`https://t.me/share/url?url=${encodeURIComponent(fullShareUrl)}&text=${encodeURIComponent(t('publishShareText'))}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-label-sans inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-[#b79a62]/60 bg-[#fffdf9] px-3.5 py-1.5 text-xs font-medium text-[#2d181c] hover:bg-[#f1e6d6]"
              >
                ✈ {t('publishShareTelegram')}
              </a>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`${t('publishShareText')} ${fullShareUrl}`)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="font-label-sans inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-[#b79a62]/60 bg-[#fffdf9] px-3.5 py-1.5 text-xs font-medium text-[#2d181c] hover:bg-[#f1e6d6]"
              >
                💬 {t('publishShareWhatsApp')}
              </a>
              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={() => {
                    void navigator
                      .share({
                        title: config.content.title || 'Atelier',
                        text: t('publishShareText'),
                        url: fullShareUrl,
                      })
                      .catch(() => {});
                  }}
                  className="font-label-sans inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-[#b79a62]/60 bg-[#fffdf9] px-3.5 py-1.5 text-xs font-medium text-[#2d181c] hover:bg-[#f1e6d6] cursor-pointer"
                >
                  ↗ {t('publishShareNative')}
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={unpublishing}
              onClick={handleUnpublish}
              className="font-label-sans min-h-[44px] px-1 text-xs text-[#8b1e32] underline cursor-pointer"
            >
              {unpublishing ? '…' : t('publishUnpublishBtn')}
            </button>
          </div>
        )}
        {/* Live 9:16 letter background preview inside Publish step (mobile only; desktop shows sticky sidebar) */}
        <div className="pt-2 lg:hidden">
          <StationeryPreview
            config={config}
            sampleGreeting={t('sampleGreeting')}
            sampleBody={t('sampleBody')}
            sampleSignature={t('sampleSignature')}
            hideEnvelope
          />
        </div>
      </div>

      <WizardNavigation currentStep="publish" />
    </div>
  );
}
