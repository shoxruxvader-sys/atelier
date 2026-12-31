'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { PasswordInput } from '@/components/ui/PasswordInput';
import type { InvitationLocale } from '@/components/invitation/demoContent';
import {
  buildInvitationContentFromCreation,
  buildSaveTheDateDataFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
} from '@/lib/invitation/wedding-config';
import type { BirthdayRecipientData } from '@/components/birthday/BirthdayPhotoStoryRecipient';
import type { BirthdayStoryPhoto } from '@/components/birthday/BirthdayStoryPrimitives';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveSealImageUrl } from '@/lib/catalog/seals';
import { TimeCapsuleGate } from '@/components/recipient/TimeCapsuleGate';

const LetterExperience = dynamic(
  () => import('@/components/recipient/LetterExperience').then((m) => m.LetterExperience),
  { ssr: false },
);

const InvitationExperience = dynamic(
  () =>
    import('@/components/invitation/InvitationExperience').then(
      (m) => m.InvitationExperience,
    ),
  { ssr: false },
);

const SaveTheDateExperience = dynamic(
  () =>
    import('@/components/invitation/save-the-date/SaveTheDateExperience').then(
      (m) => m.SaveTheDateExperience,
    ),
  { ssr: false },
);

const BirthdayPhotoStoryRecipient = dynamic(
  () =>
    import('@/components/birthday/BirthdayPhotoStoryRecipient').then(
      (m) => m.BirthdayPhotoStoryRecipient,
    ),
  { ssr: false },
);

const BirthdayTopBar = dynamic(
  () => import('@/components/birthday/BirthdayTopBar').then((m) => m.BirthdayTopBar),
  { ssr: false },
);

const BirthdayEnvelope = dynamic(
  () => import('@/components/birthday/BirthdaySvgAssets').then((m) => m.BirthdayEnvelope),
  { ssr: false },
);

export interface NewYearLetterProps {
  locale: 'uz' | 'ru' | 'en';
  slug: string;
  mode: 'locked' | 'unlocked';
  revealAt?: string | null;
  serverNow?: string | null;
  onRequestUnlock?: () => Promise<'unlocked' | 'still_locked' | 'error'>;
  content?: {
    recipientName: string;
    senderName: string;
    heading?: string;
    message: string;
    closingLine?: string;
    photoUrl?: string | null;
    audioUrl?: string | null;
    yearLabel?: string;
  };
  initialOpened?: boolean;
  onOpened?: () => void;
  createHref?: string;
}

const NewYearLetter = dynamic<NewYearLetterProps>(
  () =>
    import('@/components/newyear/NewYearLetter').then(
      (m) => (m as { NewYearLetter?: React.ComponentType<NewYearLetterProps>; default?: React.ComponentType<NewYearLetterProps> }).NewYearLetter ?? (m as { default: React.ComponentType<NewYearLetterProps> }).default,
    ),
  { ssr: false },
);

const newYearOpenedKey = (slug: string) => `atelier:ny-opened:${slug}`;

function readNewYearOpened(slug: string): boolean {
  if (typeof window === 'undefined' || !slug) return false;
  try {
    return window.sessionStorage.getItem(newYearOpenedKey(slug)) === '1';
  } catch {
    return false;
  }
}

function writeNewYearOpened(slug: string): void {
  if (typeof window === 'undefined' || !slug) return;
  try {
    window.sessionStorage.setItem(newYearOpenedKey(slug), '1');
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

type LetterResponse =
  | {
      protected: true;
      kind?: 'birthday' | 'classic';
      slug: string;
      locale: string;
      occasion: string;
      recipientName?: string;
      envelopeColor: string;
      sealId: string;
      serverNow?: string | null;
    }
  | {
      protected: false;
      scheduled: true;
      kind?: 'birthday' | 'classic';
      revealAt: string;
      serverNow?: string | null;
      slug: string;
      locale: string;
      occasion: string;
      envelopeColor: string;
      sealId: string;
    }
  | {
      protected: false;
      scheduled?: false;
      serverNow?: string | null;
      kind: 'birthday';
      slug: string;
      locale: string;
      occasion: 'birthday';
      birthdayLetter: BirthdayRecipientData;
      photos: BirthdayStoryPhoto[];
    }
  | {
      protected: false;
      scheduled?: false;
      serverNow?: string | null;
      kind?: 'classic';
      slug: string;
      locale: string;
      occasion: string;
      config: CreationConfig;
      publishedAt: string;
    };

export default function RecipientLetterPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? '';
  const locale = useLocale() as InvitationLocale;
  const t = useTranslations('recipient');
  const tBday = useTranslations('birthday');
  const tInv = useTranslations('invitation');

  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [data, setData] = useState<LetterResponse | null>(null);
  const [passcode, setPasscode] = useState('');
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const handleNewYearRequestUnlock = async (): Promise<'unlocked' | 'still_locked' | 'error'> => {
    if (!slug) return 'error';
    try {
      const res = await fetch(`/api/v1/public/letters/${encodeURIComponent(slug)}`, {
        cache: 'no-store',
      });
      if (!res.ok) return 'error';
      const json = (await res.json()) as LetterResponse;
      setData(json);
      if (!json.protected && json.scheduled) {
        return 'still_locked';
      }
      return 'unlocked';
    } catch {
      return 'error';
    }
  };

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
  }, [slug, reloadNonce]);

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

  if (!loading && data?.protected && data.kind === 'birthday') {
    return (
      <div
        data-birthday-fullscreen="true"
        className="bday-theme min-h-screen w-full bg-[#4A0F1F] text-[#F6ECD9]"
      >
        <BirthdayTopBar mode="recipient" hasMusic={false} />
        <main className="mx-auto flex min-h-[calc(100vh-80px)] max-w-md flex-col items-center justify-center px-4 py-10 text-center">
          <BirthdayEnvelope state="sealed" width={168} />
          <h1 className="bday-script mt-6 text-[42px] leading-tight text-[#F6ECD9]">
            {tBday('passcodeGateTitle')}
          </h1>
          <p className="bday-serif mt-2 text-lg text-[#F0D9C8]">
            {tBday('passcodeGateSubtitle')}
          </p>

          <form onSubmit={handleUnlock} className="mt-6 w-full max-w-[330px] space-y-3">
            <PasswordInput
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={tBday('passcodeGatePlaceholder')}
              aria-label={tBday('passcodeGatePlaceholder')}
              data-testid="birthday-unlock-input"
              toggleClassName="text-[#F0D9C8]/75 hover:text-[#F6ECD9] right-2"
              className="bday-serif min-h-[46px] w-full rounded-full border border-[#E3B866]/70 bg-[#25060F]/75 px-5 py-2.5 text-center text-base text-[#F6ECD9] placeholder:text-[#F0D9C8]/55"
              required
            />
            {unlockError && (
              <p role="alert" data-testid="birthday-unlock-error" className="bday-sans text-xs text-[#FFD6DC]">
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              disabled={unlocking}
              data-testid="birthday-unlock-submit"
              className="bday-serif min-h-[48px] w-full cursor-pointer rounded-full bg-[#E3B866] px-6 py-2.5 text-[19px] font-medium text-[#25060F] disabled:opacity-45"
            >
              {unlocking ? t('unlocking') : tBday('passcodeGateUnlock')}
            </button>
          </form>
        </main>
      </div>
    );
  }

  if (!loading && data && !data.protected && !data.scheduled && data.kind === 'birthday') {
    return (
      <div data-birthday-fullscreen="true">
        <BirthdayPhotoStoryRecipient
          data={data.birthdayLetter}
          photos={data.photos}
          token={data.slug}
        />
      </div>
    );
  }

  if (!loading && data && !data.protected && data.scheduled && data.occasion === 'newyear') {
    const nyLocale: 'uz' | 'ru' | 'en' =
      locale === 'ru' || locale === 'en' ? locale : 'uz';
    return (
      <main data-birthday-fullscreen="true" data-testid="newyear-recipient-page">
        <NewYearLetter
          locale={nyLocale}
          slug={data.slug}
          mode="locked"
          revealAt={data.revealAt}
          serverNow={data.serverNow ?? null}
          onRequestUnlock={handleNewYearRequestUnlock}
          createHref={`/${locale}/create/occasion`}
        />
      </main>
    );
  }

  if (
    !loading &&
    data &&
    !data.protected &&
    !data.scheduled &&
    data.kind !== 'birthday' &&
    data.occasion === 'newyear'
  ) {
    const nyLocale: 'uz' | 'ru' | 'en' =
      locale === 'ru' || locale === 'en' ? locale : 'uz';
    const audioUrl =
      data.config.music.type === 'external'
        ? data.config.music.externalUrl
        : data.config.music.type === 'uploaded' && data.config.music.mediaId
          ? `/api/v1/media/${data.config.music.mediaId}`
          : null;
    return (
      <main data-birthday-fullscreen="true" data-testid="newyear-recipient-page">
        <NewYearLetter
          locale={nyLocale}
          slug={data.slug}
          mode="unlocked"
          serverNow={data.serverNow ?? null}
          initialOpened={readNewYearOpened(data.slug)}
          onOpened={() => writeNewYearOpened(data.slug)}
          createHref={`/${locale}/create/occasion`}
          content={{
            recipientName: data.config.content.recipient || '',
            senderName: data.config.content.signature || '',
            heading: data.config.content.title || undefined,
            message: data.config.content.body || '',
            closingLine: data.config.newyear?.closingLine || undefined,
            photoUrl: null,
            audioUrl,
            yearLabel: data.config.newyear?.yearLabel || undefined,
          }}
        />
      </main>
    );
  }

  if (
    !loading &&
    data &&
    !data.protected &&
    !data.scheduled &&
    data.kind !== 'birthday' &&
    data.config.occasion === 'wedding'
  ) {
    if (data.config.wedding?.template === 'save-the-date') {
      const saveTheDateData = buildSaveTheDateDataFromCreation(data.config, locale);
      return (
        <main data-birthday-fullscreen="true" data-testid="save-the-date-recipient-page">
          <SaveTheDateExperience data={saveTheDateData} shareSlug={data.slug} />
        </main>
      );
    }

    const invitationContent = buildInvitationContentFromCreation(data.config, locale);
    return (
      <main
        data-birthday-fullscreen="true"
        data-testid="wedding-recipient-page"
        className="flex min-h-[100dvh] w-full flex-col items-center overflow-x-hidden px-3 py-5 sm:px-4 sm:py-8"
        style={{
          background: 'radial-gradient(circle at 50% 20%, #2e060c 0%, #160306 62%, #0c0204 100%)',
        }}
      >
        <div className="w-full max-w-[440px]">
          <InvitationExperience
            content={invitationContent}
            initialLanguage={locale}
            envelopeColor={data.config.stationery.envelopeColor || DEFAULT_WEDDING_ENVELOPE_COLOR}
            sealId={data.config.stationery.sealId || 'seal0'}
            fontId={data.config.stationery.fontId || DEFAULT_WEDDING_FONT_ID}
            shareSlug={data.slug}
            backLink={
              <Link
                href="/"
                className="inline-flex min-h-[32px] items-center whitespace-nowrap rounded-full border border-[#cfc5bc]/35 bg-[#2e060c]/85 px-3 py-1 font-[family-name:var(--font-cormorant-sc)] text-[11px] uppercase tracking-[0.1em] text-[#efe6dc] transition-opacity hover:opacity-85"
              >
                ← {tInv('backToAtelier')}
              </Link>
            }
          />
        </div>
      </main>
    );
  }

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
                src={resolveSealImageUrl(data.sealId)}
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
              <PasswordInput
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={t('passcodePlaceholder')}
                toggleClassName="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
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

        {!loading && data && !data.protected && data.scheduled && (
          <TimeCapsuleGate
            revealAt={data.revealAt}
            envelopeColor={data.envelopeColor}
            sealId={data.sealId}
            occasion={data.occasion}
            onUnlockReady={() => setReloadNonce((n) => n + 1)}
          />
        )}

        {!loading && data && !data.protected && !data.scheduled && data.kind !== 'birthday' && (
          <LetterExperience config={data.config} slug={data.slug} shareSlug={data.slug} />
        )}
      </div>
    </main>
  );
}
