'use client';

import React, { useCallback, useState } from 'react';
import { Link } from '@/i18n/navigation';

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
    downloadCard: string;
    shareCardHeadline: string;
    unpublishBtn: string;
  };
  onCopy: () => void;
  onUnpublish: () => void;
}

/**
 * Round uneven-edge deep wine wax seal wrapper with pressed-in icon relief.
 */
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
        {/* Uneven organic wax silhouette */}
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
          {/* Inner pressed ring */}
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

        {/* Pressed icon */}
        <span
          className="relative z-10 flex items-center justify-center text-[#F5E6CC]"
          style={{
            filter: 'drop-shadow(0 -1px 0 rgba(28,4,10,0.75)) drop-shadow(0 1px 0 rgba(255,236,208,0.22))',
          }}
        >
          {children}
        </span>
      </span>
      <span className="text-[11px] font-semibold tracking-[0.12em] text-[#2C1B10]">
        {label}
      </span>
    </span>
  );
}

/**
 * Inline preview of the Share Image: a tied parchment envelope with a deep wine
 * wax seal, site name ("Atelier"), and "You have a letter".
 */
function AncientShareEnvelopeCard({ headline }: { headline: string }) {
  return (
    <div
      data-testid="ancient-share-card-preview"
      className="ancient-parchment-sheet relative mx-auto w-full max-w-[340px] overflow-hidden px-5 py-6 text-center text-[#2C1B10]"
    >
      <div aria-hidden="true" className="ancient-parchment-creases pointer-events-none absolute inset-0" />
      <div className="relative z-10 flex flex-col items-center">
        {/* Tied Parchment Envelope SVG */}
        <svg
          viewBox="0 0 240 148"
          className="h-auto w-[210px] drop-shadow-[0_6px_12px_rgba(44,27,16,0.28)]"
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
          {/* Hemp twine wrapping vertically & horizontally */}
          <line x1="120" y1="14" x2="120" y2="134" stroke="#6E4E2E" strokeWidth="2.4" />
          <line x1="10" y1="76" x2="230" y2="76" stroke="#6E4E2E" strokeWidth="2.4" />
          {/* Twine bow loops */}
          <path
            d="M120 76 C106 60, 96 66, 108 77 C96 86, 106 94, 120 78 C134 94, 144 86, 132 77 C144 66, 134 60, 120 76 Z"
            fill="none"
            stroke="#5A3D21"
            strokeWidth="2"
          />
          {/* Deep wine wax seal over the knot */}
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

        <p
          className="mt-3 text-xs uppercase tracking-[0.28em] text-[#4F3320]"
          style={{ fontFamily: 'var(--font-eb-garamond), Georgia, serif' }}
        >
          Atelier
        </p>
        <p
          className="mt-1 text-2xl font-medium text-[#2C1B10]"
          style={{ fontFamily: 'var(--font-eb-garamond), var(--font-cormorant), Georgia, serif' }}
        >
          {headline}
        </p>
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

  const handleDownloadShareCard = useCallback(() => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Aged parchment background
    const bg = ctx.createRadialGradient(540, 500, 80, 540, 540, 760);
    bg.addColorStop(0, '#EFE0BE');
    bg.addColorStop(0.65, '#DFC79A');
    bg.addColorStop(1, '#B89562');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle age stains
    ctx.fillStyle = 'rgba(112, 74, 36, 0.09)';
    ctx.beginPath();
    ctx.arc(210, 220, 190, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(870, 820, 220, 0, Math.PI * 2);
    ctx.fill();

    // Inner parchment frame
    ctx.strokeStyle = 'rgba(44, 27, 16, 0.35)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 968, 968);

    // Tied parchment envelope
    ctx.fillStyle = '#E5CFA3';
    ctx.strokeStyle = '#3C2415';
    ctx.lineWidth = 5;
    ctx.fillRect(210, 250, 660, 380);
    ctx.strokeRect(210, 250, 660, 380);

    // Envelope flap
    ctx.beginPath();
    ctx.moveTo(210, 250);
    ctx.lineTo(540, 465);
    ctx.lineTo(870, 250);
    ctx.closePath();
    ctx.fillStyle = '#ECDAB4';
    ctx.fill();
    ctx.stroke();

    // Hemp twine
    ctx.strokeStyle = '#6E4E2E';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(540, 250);
    ctx.lineTo(540, 630);
    ctx.moveTo(210, 445);
    ctx.lineTo(870, 445);
    ctx.stroke();

    // Deep wine wax seal
    ctx.fillStyle = '#6A1628';
    ctx.beginPath();
    ctx.arc(540, 445, 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3B0914';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#F4E5CA';
    ctx.font = 'italic 48px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('A', 540, 448);

    // Site name & headline
    ctx.fillStyle = '#4F3320';
    ctx.font = '600 32px Georgia, serif';
    ctx.fillText('A T E L I E R', 540, 745);

    ctx.fillStyle = '#2C1B10';
    ctx.font = 'italic 64px Georgia, serif';
    ctx.fillText(labels.shareCardHeadline, 540, 840);

    const link = document.createElement('a');
    link.download = `atelier-letter-${publishedSlug}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [labels.shareCardHeadline, publishedSlug]);

  return (
    <div
      data-testid="ancient-share-section"
      className="ancient-parchment-sheet relative mt-4 space-y-4 overflow-hidden p-5 text-[#2C1B10]"
      style={{
        fontFamily: 'var(--font-eb-garamond), var(--font-cormorant), Georgia, serif',
      }}
    >
      <div aria-hidden="true" className="ancient-parchment-creases pointer-events-none absolute inset-0" />

      <div className="relative z-10 space-y-4">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#4F3320]/25 pb-2.5">
          <p className="text-base font-semibold text-[#2C1B10]">{labels.successTitle}</p>
          {hasPassword && (
            <span className="rounded-full border border-[#6A1628]/45 bg-[#6A1628]/10 px-2.5 py-0.5 text-xs font-medium text-[#6A1628]">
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
            className="min-h-[44px] min-w-[200px] flex-1 rounded-[8px] border border-[#4F3320]/40 bg-[#F4E7CF]/90 px-3 py-1.5 text-sm text-[#2C1B10]"
          />
          <button
            type="button"
            onClick={onCopy}
            className="min-h-[44px] rounded-full border border-[#4F3320]/50 bg-[#F4E7CF] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#2C1B10] hover:bg-[#EAD7B3] cursor-pointer"
          >
            {copied ? labels.copied : labels.copyBtn}
          </button>
          <Link
            href={`/l/${publishedSlug}`}
            className="inline-flex min-h-[44px] items-center rounded-full bg-[#2C1B10] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4E7CF] hover:opacity-90"
          >
            {labels.openLink}
          </Link>
        </div>

        {/* Round Uneven-Edge Deep Wine Wax Seal Share Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-6 py-2 sm:justify-start">
          {/* Telegram Wax Seal */}
          <a
            href={`https://t.me/share/url?url=${encodeURIComponent(fullShareUrl)}&text=${encodeURIComponent(labels.shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels.telegram}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center focus-visible:outline-2 focus-visible:outline-[#6A1628]"
          >
            <WaxSealShell label={labels.telegram}>
              {/* Official Telegram Paper Plane */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M21.9 4.2c.2-.9-.7-1.6-1.5-1.2L2.7 10.1c-.9.4-.8 1.6.1 1.9l4.5 1.4 1.7 5.3c.2.7 1.1.9 1.6.4l2.5-2.4 4.7 3.4c.7.5 1.6.1 1.8-.7l2.3-15.2ZM9.6 13.6l8.4-5.4c.2-.1.4.1.2.3l-6.9 6.4-.3 3.1-1.4-4.4Z" />
              </svg>
            </WaxSealShell>
          </a>

          {/* Instagram Wax Seal (unrolls parchment scroll sheet) */}
          <button
            type="button"
            aria-expanded={instagramOpen}
            aria-label={labels.instagram}
            onClick={() => setInstagramOpen((prev) => !prev)}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#6A1628]"
          >
            <WaxSealShell label={labels.instagram}>
              {/* Official Instagram Camera Icon */}
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
              </svg>
            </WaxSealShell>
          </button>

          {/* WhatsApp Wax Seal */}
          <a
            href={`https://wa.me/?text=${encodeURIComponent(`${labels.shareText} ${fullShareUrl}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={labels.whatsapp}
            className="ancient-wax-seal-btn inline-flex min-h-[44px] min-w-[44px] items-center justify-center focus-visible:outline-2 focus-visible:outline-[#6A1628]"
          >
            <WaxSealShell label={labels.whatsapp}>
              {/* Official WhatsApp Bubble + Phone Icon */}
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
              className="min-h-[44px] rounded-full border border-[#4F3320]/45 bg-[#F4E7CF]/80 px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#2C1B10] hover:bg-[#EAD7B3] cursor-pointer"
            >
              ↗ {labels.nativeShare}
            </button>
          )}
        </div>

        {/* Instagram Parchment Scroll Sheet (unrolls like a scroll when Instagram wax seal is tapped) */}
        {instagramOpen && (
          <div
            data-testid="instagram-scroll-sheet"
            className="ancient-scroll-unroll overflow-hidden pt-1"
          >
            {/* Top scroll roller */}
            <div
              aria-hidden="true"
              className="mx-auto h-3 w-[96%] rounded-full border border-[#3C2415]/60 bg-gradient-to-b from-[#9B7245] via-[#C79E6A] to-[#6B4726] shadow-sm"
            />
            <div className="mx-auto w-[92%] space-y-3 border-x border-[#4F3320]/35 bg-[#EAD7B3]/95 px-4 py-4 text-center shadow-inner">
              <p className="text-sm text-[#2C1B10]">{labels.instagramScrollHint}</p>
              <AncientShareEnvelopeCard headline={labels.shareCardHeadline} />
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleDownloadShareCard}
                  className="min-h-[40px] rounded-full bg-[#6A1628] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#F4E7CF] shadow-xs hover:opacity-95 cursor-pointer"
                >
                  ↓ {labels.downloadCard}
                </button>
                <button
                  type="button"
                  onClick={onCopy}
                  className="min-h-[40px] rounded-full border border-[#4F3320]/50 bg-[#F4E7CF] px-4 py-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-[#2C1B10] hover:bg-[#E4CFA8] cursor-pointer"
                >
                  {copied ? labels.copied : labels.copyBtn}
                </button>
              </div>
            </div>
            {/* Bottom scroll roller */}
            <div
              aria-hidden="true"
              className="mx-auto h-3 w-[96%] rounded-full border border-[#3C2415]/60 bg-gradient-to-b from-[#9B7245] via-[#C79E6A] to-[#6B4726] shadow-sm"
            />
          </div>
        )}

        {/* Unpublish action */}
        <div className="border-t border-[#4F3320]/20 pt-2">
          <button
            type="button"
            disabled={unpublishing}
            onClick={onUnpublish}
            className="min-h-[40px] px-1 text-xs font-semibold text-[#6A1628] underline cursor-pointer"
          >
            {unpublishing ? '…' : labels.unpublishBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
