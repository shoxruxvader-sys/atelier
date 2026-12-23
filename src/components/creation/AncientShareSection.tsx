'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';
import {
  buildTelegramShareUrl,
  buildWhatsAppShareUrl,
  INSTAGRAM_CHAT_URL,
  shareOrDownloadAncientEnvelope,
  type ShareCardFormat,
} from '@/lib/share/ancient-share-card';

export interface AncientShareSectionProps {
  publishedSlug: string;
  fullShareUrl: string;
  hasPassword: boolean;
  copied: boolean;
  unpublishing: boolean;
  letterTitle?: string;
  labels: {
    successTitle: string;
    protectedBadge: string;
    copyBtn: string;
    copied: string;
    openLink: string;
    telegram: string;
    instagram: string;
    whatsapp: string;
    nativeShare: string;
    shareText: string;
    instagramScrollHint: string;
    instagramChat: string;
    instagramStory: string;
    instagramPost: string;
    instagramChatOpened: string;
    instagramCardSaved: string;
    shareCardHeadline: string;
    unpublishBtn: string;
  };
  onCopy: () => void;
  onUnpublish: () => void;
}

function WaxSealShell({
  children,
  label,
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <span className="relative flex flex-col items-center gap-1.5">
      <span className="relative flex h-14 w-14 items-center justify-center">
        <svg
          aria-hidden="true"
          viewBox="0 0 64 64"
          className="pointer-events-none absolute inset-0 h-full w-full drop-shadow-[0_4px_6px_rgba(38,10,16,0.42)]"
        >
          <defs>
            <radialGradient id="ancient-wax-grad" cx="38%" cy="32%" r="68%">
              <stop offset="0%" stopColor="#94263C" />
              <stop offset="55%" stopColor="#6A1628" />
              <stop offset="100%" stopColor="#420A16" />
            </radialGradient>
          </defs>
          <path
            d="M32 3 C39 2.5, 45 5.5, 51 9.5 C56.5 13.2, 60.5 19.8, 60.8 27.5 C61.2 35.5, 59 43, 54.2 49.5 C49.5 55.8, 41.5 60.5, 33 60.8 C24.5 61, 16.5 58.2, 11 52.5 C5.4 46.8, 3 39.2, 3.2 31 C3.4 23.2, 6.2 15.8, 12 10.6 C17.8 5.4, 24.8 3.5, 32 3 Z"
            fill="url(#ancient-wax-grad)"
            stroke="#360812"
            strokeWidth="1.2"
          />
          <circle
            cx="32"
            cy="32"
            r="21.5"
            fill="rgba(46, 7, 15, 0.28)"
            stroke="rgba(244, 224, 194, 0.28)"
            strokeWidth="1.2"
          />
          <circle
            cx="32"
            cy="32"
            r="20.2"
            fill="none"
            stroke="rgba(26, 3, 8, 0.55)"
            strokeWidth="1"
          />
        </svg>

        <span
          className="relative z-10 flex items-center justify-center text-[var(--wax-text)]"
          style={{
            filter: 'drop-shadow(0 -1px 0 rgba(28,4,10,0.75)) drop-shadow(0 1px 0 rgba(255,236,208,0.22))',
          }}
        >
          {children}
        </span>
      </span>
      <span className="text-[11px] font-semibold tracking-[0.12em] text-[var(--ink-gall)]">
        {label}
      </span>
    </span>
  );
}

/**
 * Preview of the generated Share Image — tied parchment envelope, wine wax seal,
 * "Atelier", and "You have a letter" ONLY (never includes letter text or password).
 */
function AncientShareEnvelopeCard({ headline }: { headline: string }) {
  return (
    <div
      data-testid="ancient-share-card-preview"
      className="ancient-parchment-sheet relative mx-auto w-full max-w-[320px] overflow-hidden px-5 py-5 text-center text-[var(--ink-gall)]"
    >
      <div aria-hidden="true" className="ancient-parchment-creases pointer-events-none absolute inset-0" />
      <div className="relative z-10 flex flex-col items-center">
        <svg
          viewBox="0 0 240 148"
          className="h-auto w-[196px] drop-shadow-[0_6px_12px_rgba(44,27,16,0.28)]"
          aria-hidden="true"
        >
          <rect
            x="10"
            y="14"
            width="220"
            height="120"
            rx="4"
            fill="#DFC79A"
            stroke="#3C2415"
            strokeWidth="1.6"
          />
          <path d="M10 14 L120 82 L230 14" fill="#E9D6B0" stroke="#3C2415" strokeWidth="1.4" />
          <path d="M10 134 L90 72 M230 134 L150 72" stroke="#3C2415" strokeOpacity="0.35" strokeWidth="1.2" />
          <line x1="120" y1="14" x2="120" y2="134" stroke="#6E4E2E" strokeWidth="2.4" />
          <line x1="10" y1="76" x2="230" y2="76" stroke="#6E4E2E" strokeWidth="2.4" />
          <path
            d="M120 76 C106 60, 96 66, 108 77 C96 86, 106 94, 120 78 C134 94, 144 86, 132 77 C144 66, 134 60, 120 76 Z"
            fill="none"
            stroke="#5A3D21"
            strokeWidth="2"
          />
          <path
            d="M120 57 C127 56.5, 134 60, 137 66.5 C140 73, 138.5 82, 133 87.5 C127.5 93, 118 95, 111 91.5 C104 88, 100.5 80, 102 72.5 C103.5 65, 112 57.5, 120 57 Z"
            fill="#6A1628"
            stroke="#3B0914"
            strokeWidth="1.4"
          />
          <circle cx="120" cy="76" r="11.5" fill="none" stroke="#B5495D" strokeWidth="1" opacity="0.7" />
          <text
            x="120"
            y="81"
            textAnchor="middle"
            fill="#F4E5CA"
            fontSize="13"
            fontFamily="Georgia, serif"
            fontStyle="italic"
          >
            A
          </text>
        </svg>

        <p className="mt-2.5 text-xs uppercase tracking-[0.28em] text-[var(--ink-gall-muted)]">
          Atelier
        </p>
        <p className="mt-1 text-2xl font-medium text-[var(--ink-gall)]">{headline}</p>
      </div>
    </div>
  );
}

export function AncientShareSection({
  publishedSlug,
  fullShareUrl,
  hasPassword,
  copied,
  unpublishing,
  letterTitle,
  labels,
  onCopy,
  onUnpublish,
}: AncientShareSectionProps) {
  const [instagramOpen, setInstagramOpen] = useState(false);
  const [instagramNotice, setInstagramNotice] = useState<string | null>(null);
  const [busyFormat, setBusyFormat] = useState<ShareCardFormat | null>(null);

  useEffect(() => {
    if (!instagramOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setInstagramOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [instagramOpen]);

  const handleInstagramChat = useCallback(() => {
    onCopy();
    setInstagramNotice(labels.instagramChatOpened);
    window.open(INSTAGRAM_CHAT_URL, '_blank', 'noopener,noreferrer');
  }, [labels.instagramChatOpened, onCopy]);

  const handleInstagramImageShare = useCallback(
    async (format: ShareCardFormat) => {
      setBusyFormat(format);
      setInstagramNotice(null);
      try {
        const outcome = await shareOrDownloadAncientEnvelope({
          format,
          headline: labels.shareCardHeadline,
          slug: publishedSlug,
        });
        if (outcome === 'downloaded') {
          setInstagramNotice(labels.instagramCardSaved);
        }
      } finally {
        setBusyFormat(null);
      }
    },
    [labels.instagramCardSaved, labels.shareCardHeadline, publishedSlug],
  );

  const telegramHref = buildTelegramShareUrl(fullShareUrl, labels.shareText);
  const whatsappHref = buildWhatsAppShareUrl(fullShareUrl, labels.shareText);

  return (
    <div
      data-testid="ancient-share-section"
      className="ancient-parchment-sheet relative mt-4 space-y-4 overflow-hidden p-4 text-[var(--ink-gall)] sm:p-5"
      style={{
        fontFamily: 'var(--font-eb-garamond), var(--font-cormorant), Georgia, serif',
      }}
    >
      <div aria-hidden="true" className="ancient-parchment-creases pointer-events-none absolute inset-0" />

      <div className="relative z-10 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--parchment-edge)]/40 pb-2.5">
          <p className="text-base font-semibold text-[var(--ink-gall)]">{labels.successTitle}</p>
          {hasPassword && (
            <span className="rounded-full border border-[var(--wax-wine)]/45 bg-[var(--wax-wine)]/10 px-2.5 py-0.5 text-xs font-medium text-[var(--wax-wine)]">
              {labels.protectedBadge}
            </span>
          )}
        </div>

        {/* Share URL + Copy + Open */}
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            readOnly
            value={fullShareUrl}
            aria-label="Published letter link"
            className="min-h-[44px] min-w-0 flex-1 basis-[200px] rounded-[8px] border border-[var(--parchment-edge)]/65 bg-[var(--parchment-light)]/90 px-3 py-1.5 text-sm text-[var(--ink-gall)]"
          />
          <button
            type="button"
            onClick={onCopy}
            className="min-h-[44px] rounded-full border border-[var(--parchment-edge)]/75 bg-[var(--parchment-light)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-gall)] hover:bg-[var(--parchment-deep)] cursor-pointer"
          >
            {copied ? labels.copied : labels.copyBtn}
          </button>
          <Link
            href={`/l/${publishedSlug}`}
            className="inline-flex min-h-[44px] items-center rounded-full bg-[var(--ink-gall)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--parchment-light)] hover:opacity-90"
          >
            {labels.openLink}
          </Link>
        </div>

        {/* Round Uneven-Edge Deep Wine Wax Seal Share Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-5 py-2 sm:justify-start sm:gap-6">
          <a
            href={telegramHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels.telegram}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wax-wine)]"
          >
            <WaxSealShell label={labels.telegram}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21.9 4.2c.2-.9-.7-1.6-1.5-1.2L2.7 10.1c-.9.4-.8 1.6.1 1.9l4.5 1.4 1.7 5.3c.2.7 1.1.9 1.6.4l2.5-2.4 4.7 3.4c.7.5 1.6.1 1.8-.7l2.3-15.2ZM9.6 13.6l8.4-5.4c.2-.1.4.1.2.3l-6.9 6.4-.3 3.1-1.4-4.4Z" />
              </svg>
            </WaxSealShell>
          </a>

          <button
            type="button"
            aria-expanded={instagramOpen}
            aria-controls="instagram-scroll-sheet"
            aria-label={labels.instagram}
            onClick={() => {
              setInstagramOpen((prev) => !prev);
              setInstagramNotice(null);
            }}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wax-wine)]"
          >
            <WaxSealShell label={labels.instagram}>
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </WaxSealShell>
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels.whatsapp}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wax-wine)]"
          >
            <WaxSealShell label={labels.whatsapp}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38c1.45.79 3.08 1.21 4.79 1.21 5.46 0 9.91-4.45 9.91-9.91S17.5 2 12.04 2Zm5.77 14.01c-.24.68-1.42 1.3-1.95 1.38-.5.08-1.13.11-1.83-.11-.42-.14-.97-.32-1.67-.62-2.93-1.27-4.85-4.24-5-4.44-.15-.2-1.2-1.6-1.2-3.05 0-1.45.76-2.16 1.03-2.46.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.45.52-.15.15-.3.31-.13.61.17.3.76 1.26 1.64 2.04 1.13 1 2.08 1.31 2.38 1.46.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.72.81 2.02.96.3.15.5.22.57.34.07.12.07.72-.17 1.4Z" />
              </svg>
            </WaxSealShell>
          </a>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              type="button"
              onClick={() => {
                void navigator
                  .share({
                    title: letterTitle || 'Atelier',
                    text: labels.shareText,
                    url: fullShareUrl,
                  })
                  .catch(() => {});
              }}
              className="min-h-[44px] rounded-full border border-[var(--parchment-edge)]/70 bg-[var(--parchment-light)]/85 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--ink-gall)] hover:bg-[var(--parchment-deep)] cursor-pointer"
            >
              ↗ {labels.nativeShare}
            </button>
          )}
        </div>

        {/* Instagram Unrolling Parchment Scroll Sheet: Chat / Story / Post */}
        {instagramOpen && (
          <div
            id="instagram-scroll-sheet"
            data-testid="instagram-scroll-sheet"
            role="region"
            aria-label={labels.instagram}
            className="ancient-scroll-unroll overflow-hidden pt-1"
          >
            <div
              aria-hidden="true"
              className="mx-auto h-3 w-[96%] rounded-full border border-[#3C2415]/60 bg-gradient-to-b from-[#9B7245] via-[#C79E6A] to-[#6B4726] shadow-sm"
            />
            <div className="mx-auto w-[94%] space-y-3 border-x border-[var(--parchment-edge)]/55 bg-[#EAD7B3]/95 px-3 py-4 text-center shadow-inner sm:px-4">
              <p className="text-sm text-[var(--ink-gall)]">{labels.instagramScrollHint}</p>
              <AncientShareEnvelopeCard headline={labels.shareCardHeadline} />

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  data-testid="instagram-chat-btn"
                  onClick={handleInstagramChat}
                  className="min-h-[44px] rounded-full bg-[var(--ink-gall)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--parchment-light)] shadow-xs hover:opacity-90 cursor-pointer"
                >
                  {labels.instagramChat}
                </button>
                <button
                  type="button"
                  data-testid="instagram-story-btn"
                  disabled={busyFormat !== null}
                  onClick={() => void handleInstagramImageShare('story')}
                  className="min-h-[44px] rounded-full bg-[var(--wax-wine)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--wax-text)] shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
                >
                  {busyFormat === 'story' ? '…' : labels.instagramStory}
                </button>
                <button
                  type="button"
                  data-testid="instagram-post-btn"
                  disabled={busyFormat !== null}
                  onClick={() => void handleInstagramImageShare('post')}
                  className="min-h-[44px] rounded-full border border-[var(--parchment-edge)] bg-[var(--parchment-light)] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[var(--ink-gall)] hover:bg-[var(--parchment-deep)] disabled:opacity-50 cursor-pointer"
                >
                  {busyFormat === 'post' ? '…' : labels.instagramPost}
                </button>
              </div>

              {instagramNotice && (
                <p role="status" aria-live="polite" className="text-xs font-medium text-[var(--wax-wine)]">
                  {instagramNotice}
                </p>
              )}
            </div>
            <div
              aria-hidden="true"
              className="mx-auto h-3 w-[96%] rounded-full border border-[#3C2415]/60 bg-gradient-to-b from-[#9B7245] via-[#C79E6A] to-[#6B4726] shadow-sm"
            />
          </div>
        )}

        <div className="border-t border-[var(--parchment-edge)]/30 pt-2">
          <button
            type="button"
            disabled={unpublishing}
            onClick={onUnpublish}
            className="min-h-[44px] px-1 text-xs font-semibold text-[var(--wax-wine)] underline cursor-pointer"
          >
            {unpublishing ? '…' : labels.unpublishBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
