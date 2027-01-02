'use client';

import React, { useEffect, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { AncientShareSection } from '@/components/creation/AncientShareSection';
import { StationeryPreview } from '@/components/stationery/StationeryPreview';
import { WeddingInvitationLivePreview } from '@/components/invitation/WeddingInvitationLivePreview';
import { hasWeddingPublishableContent } from '@/lib/invitation/wedding-config';
import {
  NEW_YEAR_2027_UTC_ISO,
  tashkentWallTimeToUtcIso,
} from '@/lib/validation/creation';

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

type RevealMode = 'now' | 'newyear' | 'custom';

function utcIsoToTashkentWallTime(iso: string): string {
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return '';
  // Asia/Tashkent is UTC+5 with no DST
  const shifted = new Date(ts + 5 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(shifted.getUTCDate())}T${pad(shifted.getUTCHours())}:${pad(shifted.getUTCMinutes())}`;
}

function defaultFutureTashkentLocal(): string {
  return utcIsoToTashkentWallTime(new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString());
}

function isNewYear2027Iso(iso: string): boolean {
  const ts = Date.parse(iso);
  const nyTs = Date.parse(NEW_YEAR_2027_UTC_ISO);
  return Number.isFinite(ts) && Math.abs(ts - nyTs) < 1000;
}

export default function PublishStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const locale = useLocale();
  const router = useRouter();
  const { creationId, version, config, isLoading, saveNow, startNewDraft } = useCreation();

  const [usePassword, setUsePassword] = useState(false);
  const [password, setPassword] = useState('');
  const [revealMode, setRevealMode] = useState<RevealMode>('now');
  const [revealAtLocal, setRevealAtLocal] = useState('');
  const [savedRevealAt, setSavedRevealAt] = useState<string | null>(null);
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
    setRevealMode('now');
    setRevealAtLocal('');
    setSavedRevealAt(null);
    setError(null);
    if (!creationId) return;
    let cancelled = false;
    fetch(`/api/v1/creations/${creationId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          json: {
            status?: string;
            shareMeta?: {
              slug: string;
              hasPassword: boolean;
              revokedAt: string | null;
              revealAt?: string | null;
            } | null;
          } | null,
        ) => {
          if (cancelled || !json) return;
          if (json.status === 'published' && json.shareMeta && !json.shareMeta.revokedAt) {
            setPublishedSlug(json.shareMeta.slug);
            setHasPassword(json.shareMeta.hasPassword);
            setUsePassword(json.shareMeta.hasPassword);
            const rawReveal = json.shareMeta.revealAt ?? null;
            if (rawReveal && new Date(rawReveal).getTime() > Date.now()) {
              setSavedRevealAt(rawReveal);
              if (isNewYear2027Iso(rawReveal)) {
                setRevealMode('newyear');
              } else {
                setRevealMode('custom');
                setRevealAtLocal(utcIsoToTashkentWallTime(rawReveal));
              }
            }
          }
        },
      )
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

  const isWedding = config.occasion === 'wedding';
  const missingBody = isWedding
    ? !hasWeddingPublishableContent(config)
    : !config.content.body.trim();

  const handlePublish = async () => {
    if (!creationId) return;
    setError(null);
    const trimmedPassword = password.trim();
    const keepExisting = Boolean(usePassword && hasPassword && trimmedPassword.length === 0);

    if (usePassword && !keepExisting && trimmedPassword.length < 4) {
      setError(t('publishPasswordMinError'));
      return;
    }

    const publishPayload: {
      password: string | null;
      keepExistingPassword: boolean;
      revealAt?: string | null;
    } = {
      password: usePassword && trimmedPassword.length > 0 ? trimmedPassword : null,
      keepExistingPassword: keepExisting,
    };

    if (revealMode === 'newyear') {
      publishPayload.revealAt = NEW_YEAR_2027_UTC_ISO;
    } else if (revealMode === 'custom') {
      if (!revealAtLocal) {
        setError(t('publishTimeCapsuleFutureError'));
        return;
      }
      const converted = tashkentWallTimeToUtcIso(revealAtLocal);
      if (!converted || Date.parse(converted) <= Date.now()) {
        setError(t('publishTimeCapsuleFutureError'));
        return;
      }
      publishPayload.revealAt = converted;
    } else if (savedRevealAt) {
      // Clear previously scheduled lock when switching back to "Now"
      publishPayload.revealAt = null;
    }

    setPublishing(true);
    try {
      await saveNow();
      const res = await fetch(`/api/v1/creations/${creationId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(publishPayload),
      });
      const json = (await res.json()) as {
        slug?: string;
        hasPassword?: boolean;
        revealAt?: string | null;
        message?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.slug) {
        throw new Error(json.error?.message || json.message || 'Publish failed');
      }
      setPublishedSlug(json.slug);
      setHasPassword(Boolean(json.hasPassword));
      setSavedRevealAt(json.revealAt ?? null);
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
              <PasswordInput
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  hasPassword
                    ? t('publishNewPasswordPlaceholder')
                    : t('publishPasswordPlaceholder')
                }
                wrapperClassName="mt-1 w-full max-w-sm"
                className="min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
              />
              {hasPassword && (
                <p className="mt-1 text-xs text-[#5c4347]">
                  {t('publishKeepExistingPasswordHint')}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Reveal Timing — 3-option picker ("Qachon ochilsin?") */}
        <fieldset className="space-y-3 border-t border-dashed border-[#b79a62]/40 pt-4">
          <legend className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
            {t('publishRevealWhenLabel')}
          </legend>

          <div className="grid gap-2.5 sm:grid-cols-3">
            {(
              [
                {
                  id: 'now' as const,
                  title: t('publishRevealOptionNow'),
                  desc: t('publishRevealOptionNowDesc'),
                },
                {
                  id: 'newyear' as const,
                  title: t('publishRevealOptionNewYear'),
                  desc: t('publishRevealOptionNewYearDesc'),
                },
                {
                  id: 'custom' as const,
                  title: t('publishRevealOptionCustom'),
                  desc: t('publishRevealOptionCustomDesc'),
                },
              ]
            ).map((option) => {
              const selected = revealMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => {
                    setRevealMode(option.id);
                    setError(null);
                    if (option.id === 'custom' && !revealAtLocal) {
                      setRevealAtLocal(defaultFutureTashkentLocal());
                    }
                  }}
                  className={`tactile-press min-h-[44px] cursor-pointer rounded-[var(--radius-control)] border px-3.5 py-3 text-left ${
                    selected
                      ? 'border-[#6a1628] bg-[#6a1628]/8 text-[#2d181c] ring-1 ring-[#6a1628]/40 shadow-[inset_0_1px_0_rgba(255,250,240,0.75),0_8px_18px_rgba(44,27,16,0.12)]'
                      : 'border-[#b79a62]/45 bg-[#fffdf9] text-[#5c4347] hover:border-[#b79a62]'
                  }`}
                >
                  <span className="block text-sm font-medium text-[#2d181c]">
                    {option.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-[#5c4347]">
                    {option.desc}
                  </span>
                </button>
              );
            })}
          </div>

          {revealMode === 'custom' && (
            <div className="pt-1">
              <label
                htmlFor="publish-reveal-at"
                className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]"
              >
                {t('publishTimeCapsuleDateLabel')} (Asia/Tashkent, UTC+5)
              </label>
              <input
                id="publish-reveal-at"
                type="datetime-local"
                value={revealAtLocal}
                min={utcIsoToTashkentWallTime(new Date(Date.now() + 60_000).toISOString())}
                onChange={(e) => {
                  setRevealAtLocal(e.target.value);
                  setError(null);
                }}
                className="mt-1 min-h-[44px] w-full max-w-sm rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
              />
              <p className="mt-1 text-xs text-[#5c4347]">{t('publishTimeCapsuleHint')}</p>
            </div>
          )}

          {revealMode === 'newyear' && (
            <p className="text-xs text-[#5c4347]">{t('publishTimeCapsuleHint')}</p>
          )}
        </fieldset>

        {publishedSlug && savedRevealAt && new Date(savedRevealAt).getTime() > Date.now() && (
          <div className="rounded-[var(--radius-control)] border border-[#b79a62]/60 bg-[#f6efe2] px-3.5 py-2.5 text-xs text-[#420b13]">
            <span className="font-medium">{t('publishTimeCapsuleBadge')}:</span>{' '}
            {new Intl.DateTimeFormat(locale === 'uz' ? 'uz-UZ' : locale === 'ru' ? 'ru-RU' : 'en-US', {
              dateStyle: 'medium',
              timeStyle: 'short',
              timeZone: 'Asia/Tashkent',
            }).format(new Date(savedRevealAt))}{' '}
            (UTC+5)
          </div>
        )}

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

        {/* Ancient Parchment Share Card with Wax Seals & Instagram Scroll */}
        {publishedSlug && (
          <AncientShareSection
            publishedSlug={publishedSlug}
            fullShareUrl={fullShareUrl}
            hasPassword={hasPassword}
            copied={copied}
            unpublishing={unpublishing}
            letterTitle={config.content.title}
            labels={{
              successTitle: t('publishSuccessTitle'),
              protectedBadge: t('publishProtectedBadge'),
              copyBtn: t('publishCopyBtn'),
              copied: t('publishCopied'),
              openLink: t('publishOpenLink'),
              telegram: t('publishShareTelegram'),
              instagram: t('publishShareInstagram'),
              whatsapp: t('publishShareWhatsApp'),
              nativeShare: t('publishShareNative'),
              shareText: t('publishShareText'),
              instagramScrollHint: t('publishInstagramScrollHint'),
              instagramChat: t('publishInstagramChat'),
              instagramStory: t('publishInstagramStory'),
              instagramPost: t('publishInstagramPost'),
              instagramChatOpened: t('publishInstagramChatOpened'),
              instagramCardSaved: t('publishInstagramCardSaved'),
              shareCardHeadline: t('publishShareCardHeadline'),
              unpublishBtn: t('publishUnpublishBtn'),
            }}
            onCopy={handleCopy}
            onUnpublish={handleUnpublish}
          />
        )}
        {/* Live preview inside Publish step (mobile only; desktop shows sticky sidebar) */}
        <div className="pt-2 lg:hidden">
          {isWedding ? (
            <WeddingInvitationLivePreview
              config={config}
              defaultScene="envelope"
              variant="sidebar"
            />
          ) : (
            <StationeryPreview
              config={config}
              sampleGreeting={t('sampleGreeting')}
              sampleBody={t('sampleBody')}
              sampleSignature={t('sampleSignature')}
              hideEnvelope
            />
          )}
        </div>
      </div>

      <WizardNavigation currentStep="publish" />
    </div>
  );
}
