'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LetterExperience } from '@/components/recipient/LetterExperience';
import { InvitationExperience } from '@/components/invitation/InvitationExperience';
import type { InvitationLocale } from '@/components/invitation/demoContent';
import {
  buildInvitationContentFromCreation,
  DEFAULT_WEDDING_ENVELOPE_COLOR,
} from '@/lib/invitation/wedding-config';
import {
  BirthdayPhotoStoryRecipient,
  type BirthdayRecipientData,
} from '@/components/birthday/BirthdayPhotoStoryRecipient';
import type { BirthdayStoryPhoto } from '@/components/birthday/BirthdayStoryPrimitives';
import { BirthdayTopBar } from '@/components/birthday/BirthdayTopBar';
import { BirthdayEnvelope } from '@/components/birthday/BirthdaySvgAssets';
import type { CreationConfig } from '@/lib/validation/creation';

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
    }
  | {
      protected: false;
      kind: 'birthday';
      slug: string;
      locale: string;
      occasion: 'birthday';
      birthdayLetter: BirthdayRecipientData;
      photos: BirthdayStoryPhoto[];
    }
  | {
      protected: false;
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

  if (!loading && data?.kind === 'birthday' && data.protected) {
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
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={tBday('passcodeGatePlaceholder')}
              aria-label={tBday('passcodeGatePlaceholder')}
              data-testid="birthday-unlock-input"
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

  if (!loading && data && !data.protected && data.kind === 'birthday') {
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

  if (
    !loading &&
    data &&
    !data.protected &&
    data.kind !== 'birthday' &&
    data.config.occasion === 'wedding'
  ) {
    const invitationContent = buildInvitationContentFromCreation(data.config, locale);
    return (
      <main
        data-birthday-fullscreen="true"
        data-testid="wedding-recipient-page"
        className="relative grid min-h-[100dvh] w-full place-items-center overflow-x-hidden px-3 py-12 sm:p-4"
        style={{
          background: 'radial-gradient(circle at center, #2d0c13 0%, #160508 65%, #0c0204 100%)',
        }}
      >
        <Link
          href="/"
          className="fixed top-3 left-3 z-50 inline-flex min-h-[36px] items-center rounded-full border border-[#c5a36b]/40 bg-[#160508]/80 px-3.5 py-1.5 font-[family-name:var(--font-cormorant)] text-xs uppercase tracking-[0.18em] text-[#f3efe6]/90 backdrop-blur-sm transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a36b]"
        >
          ← {tInv('backToAtelier')}
        </Link>

        <div
          className="w-full overflow-hidden rounded-[4px]"
          style={{
            maxWidth: 'min(460px, calc(100dvh * 9 / 16 - 18px))',
            minWidth: '280px',
            boxShadow: '0 24px 80px rgba(0, 0, 0, 0.55)',
          }}
        >
          <InvitationExperience
            content={invitationContent}
            initialLanguage={locale}
            envelopeColor={data.config.stationery.envelopeColor || DEFAULT_WEDDING_ENVELOPE_COLOR}
            sealId={data.config.stationery.sealId || 'seal0'}
            fontId={data.config.stationery.fontId || 'cormorant'}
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

        {!loading && data && !data.protected && data.kind !== 'birthday' && (
          <LetterExperience config={data.config} slug={data.slug} />
        )}
      </div>
    </main>
  );
}
