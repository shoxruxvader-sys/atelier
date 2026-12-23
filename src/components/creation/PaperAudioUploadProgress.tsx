'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { AudioUploadStatus } from '@/lib/audio/upload-progress';

export interface PaperAudioUploadProgressProps {
  status: AudioUploadStatus;
  /** Real / smoothed progress in [0, 100] */
  progress: number;
  fileName?: string | null;
  errorMessage?: string | null;
  foldingOut?: boolean;
  onCancel?: () => void;
  onRetry?: () => void;
}

const MILESTONES = [25, 50, 75] as const;

function FlipDigit({ char }: { char: string }) {
  return (
    <span
      key={char}
      className="paper-digit-card inline-flex min-w-[1.05ch] items-center justify-center rounded-[3px] border border-[#2F2A24]/18 bg-[#FAF4E8] px-[3px] py-[1px] text-[#2F2A24] shadow-[0_1px_0_rgba(47,42,36,0.16),0_2px_4px_rgba(47,42,36,0.08)]"
    >
      {char}
    </span>
  );
}

export function PaperAudioUploadProgress({
  status,
  progress,
  fileName,
  errorMessage,
  foldingOut = false,
  onCancel,
  onRetry,
}: PaperAudioUploadProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const [hopTrigger, setHopTrigger] = useState(0);
  const crossedMilestonesRef = useRef<Set<number>>(new Set());

  // Reset milestone hops whenever a new upload starts
  useEffect(() => {
    if (status === 'idle' || (status === 'uploading' && clamped === 0)) {
      crossedMilestonesRef.current.clear();
    }
  }, [status, clamped]);

  // Trigger a stop-motion hop when the letter crosses 25, 50, and 75
  useEffect(() => {
    if (status !== 'uploading' && status !== 'processing') return;
    for (const m of MILESTONES) {
      if (clamped >= m && !crossedMilestonesRef.current.has(m)) {
        crossedMilestonesRef.current.add(m);
        setHopTrigger((n) => n + 1);
      }
    }
  }, [clamped, status]);

  if (status === 'idle') return null;

  const isSuccess = status === 'success';
  const isError = status === 'error';
  const isCancelled = status === 'cancelled';
  const isProcessing = status === 'processing';
  const isActive = status === 'uploading' || isProcessing;

  const headingLabel = isSuccess
    ? 'UPLOADED'
    : isProcessing
      ? 'PROCESSING'
      : isError
        ? 'UPLOAD FAILED'
        : isCancelled
          ? 'CANCELLED'
          : 'LOADING';

  const digits = String(clamped).split('');
  const liveAnnouncement = isSuccess
    ? `Upload complete${fileName ? `: ${fileName}` : ''}.`
    : isError
      ? `Upload failed: ${errorMessage || 'Please try again.'}`
      : isProcessing
        ? 'Processing uploaded audio.'
        : isCancelled
          ? 'Audio upload cancelled.'
          : '';

  return (
    <div
      data-testid="paper-audio-upload-progress"
      data-upload-status={status}
      data-upload-progress={clamped}
      className={`paper-upload-card relative overflow-hidden rounded-[14px] border border-[#2F2A24]/20 bg-[#F3EBDD] px-4 py-4 text-[#2F2A24] sm:px-6 sm:py-5 ${
        foldingOut ? 'paper-card-fold-out' : 'paper-card-unfold'
      }`}
      style={{
        fontFamily: '"Courier New", "IBM Plex Mono", ui-monospace, SFMono-Regular, monospace',
        boxShadow:
          '0 1px 0 rgba(255,252,245,0.85) inset, 0 4px 0 #E6DAC5, 0 6px 14px rgba(47,42,36,0.14), 0 14px 28px rgba(47,42,36,0.08)',
      }}
    >
      {/* Subtle paper fiber grain overlay */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.14] mix-blend-multiply"
      >
        <filter id="paper-upload-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
        </filter>
        <rect width="100%" height="100%" filter="url(#paper-upload-grain)" />
      </svg>

      {/* Screen-reader live region announcements */}
      <div className="sr-only" aria-live="polite" role="status">
        {!isError ? liveAnnouncement : ''}
      </div>
      {isError && (
        <div className="sr-only" role="alert">
          {liveAnnouncement}
        </div>
      )}

      <div className="relative z-10">
        {/* Top Row: Status label + animated dots (left) & paper flip-card percentage (right) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <span className="text-xs font-bold tracking-[0.2em] text-[#2F2A24] sm:text-sm">
              {headingLabel}
            </span>
            {isActive && (
              <span
                aria-hidden="true"
                className="paper-loading-dots inline-block w-[3ch] text-xs font-bold tracking-[0.12em] text-[#2F2A24] sm:text-sm"
              />
            )}
          </div>

          <div
            aria-hidden="true"
            className="flex shrink-0 items-center gap-[2px] text-sm font-bold tabular-nums sm:text-base"
          >
            {digits.map((ch, idx) => (
              <FlipDigit key={`${digits.length - idx}-${ch}`} char={ch} />
            ))}
            <span className="ml-0.5 text-xs font-bold text-[#2F2A24]/80">%</span>
          </div>
        </div>

        {/* Stage above the progress bar: The Letter (main character) + Trailing Scraps + Destination Envelope */}
        <div className="relative mt-5 h-12 w-full select-none" aria-hidden="true">
          {/* Destination Envelope waiting at the right edge (0 -> 100 finish) */}
          <div
            className={`absolute right-0 bottom-0.5 transition-all duration-300 ${
              isSuccess
                ? 'scale-105 opacity-100'
                : clamped >= 85
                  ? 'scale-100 opacity-95'
                  : 'scale-95 opacity-60'
            }`}
          >
            <svg width="42" height="32" viewBox="0 0 42 32" fill="none">
              {/* Envelope back pocket */}
              <rect
                x="2"
                y="8"
                width="38"
                height="22"
                rx="2.5"
                fill="#E8DAC3"
                stroke="#2F2A24"
                strokeWidth="1.2"
              />
              {/* Open flap behind (when not yet closed) */}
              {!isSuccess && (
                <path
                  d="M2.5 8.5 L21 1 L39.5 8.5"
                  fill="#F7EFE0"
                  stroke="#2F2A24"
                  strokeWidth="1.1"
                  strokeLinejoin="round"
                />
              )}
              {/* Envelope front folds */}
              <path
                d="M2.5 9 L21 20 L39.5 9"
                stroke="#2F2A24"
                strokeOpacity="0.4"
                strokeWidth="1"
              />
              <path
                d="M2.5 29.5 L16 18 M39.5 29.5 L26 18"
                stroke="#2F2A24"
                strokeOpacity="0.32"
                strokeWidth="1"
              />
              {/* Closing flap animation at 100% */}
              {isSuccess && (
                <path
                  className="paper-envelope-flap-close"
                  d="M2.5 8.5 L21 21 L39.5 8.5 Z"
                  fill="#EFE3CD"
                  stroke="#2F2A24"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              )}
              {/* Wax seal stamping down with checkmark at 100% */}
              {isSuccess && (
                <g className="paper-wax-stamp">
                  <circle
                    cx="21"
                    cy="20"
                    r="6.5"
                    fill="#9A2D38"
                    stroke="#6B1922"
                    strokeWidth="1"
                  />
                  <path
                    d="M18 20.2 L20.1 22.3 L24.3 17.8"
                    stroke="#FAF4E8"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </svg>
          </div>

          {/* Trailing tiny paper scraps behind the moving letter */}
          {isActive && clamped > 3 && (
            <div
              className="pointer-events-none absolute bottom-1.5"
              style={{
                left: `clamp(0px, calc(${progress}% - 34px), calc(100% - 62px))`,
              }}
            >
              <span className="paper-scrap paper-scrap-1 absolute -left-2 top-0 h-1.5 w-2 rotate-12 bg-[#FAF4E8] border border-[#2F2A24]/25" />
              <span className="paper-scrap paper-scrap-2 absolute -left-5 top-2 h-1.5 w-1.5 -rotate-12 bg-[#D9734E]/75" />
              <span className="paper-scrap paper-scrap-3 absolute -left-8 top-0.5 h-1 w-2 rotate-6 bg-[#E5D5BC] border border-[#2F2A24]/20" />
            </div>
          )}

          {/* Main Character: Folded Paper Letter riding on the leading edge */}
          <div
            className={`absolute bottom-0.5 will-change-transform ${
              isSuccess ? 'paper-letter-fly-in' : ''
            }`}
            style={{
              left: `clamp(14px, ${progress}%, calc(100% - 22px))`,
              transform: 'translateX(-50%)',
            }}
          >
            <div key={hopTrigger} className={hopTrigger > 0 && isActive ? 'paper-letter-hop' : ''}>
              {isError ? (
                /* Crumpled Paper Ball on Error */
                <svg
                  width="34"
                  height="30"
                  viewBox="0 0 34 30"
                  fill="none"
                  className="paper-letter-crumple drop-shadow-[0_3px_3px_rgba(47,42,36,0.22)]"
                >
                  <path
                    d="M8 6 L16 3 L26 6 L30 14 L25 24 L15 27 L6 23 L4 13 Z"
                    fill="#EFE4D2"
                    stroke="#2F2A24"
                    strokeWidth="1.3"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M8 6 L15 15 L26 6 M15 15 L25 24 M15 15 L6 23 M16 3 L19 12 L30 14"
                    stroke="#2F2A24"
                    strokeOpacity="0.55"
                    strokeWidth="1"
                  />
                </svg>
              ) : (
                /* Folded Paper Letter with fluttering flap */
                <svg
                  width="34"
                  height="28"
                  viewBox="0 0 34 28"
                  fill="none"
                  className={`${
                    isActive ? 'paper-letter-bob' : ''
                  } drop-shadow-[0_3px_3px_rgba(47,42,36,0.24)]`}
                >
                  <rect
                    x="2"
                    y="7"
                    width="30"
                    height="19"
                    rx="2"
                    fill="#FCF8F0"
                    stroke="#2F2A24"
                    strokeWidth="1.3"
                  />
                  {/* Crease lines */}
                  <path
                    d="M3 25 L13 16 M31 25 L21 16"
                    stroke="#2F2A24"
                    strokeOpacity="0.28"
                    strokeWidth="1"
                  />
                  {/* Fluttering top flap */}
                  <g className={isActive ? 'paper-flap-flutter' : ''} style={{ transformOrigin: '17px 7px' }}>
                    <path
                      d="M2.5 7.5 L17 17.5 L31.5 7.5 Z"
                      fill="#F3E7D3"
                      stroke="#2F2A24"
                      strokeWidth="1.3"
                      strokeLinejoin="round"
                    />
                  </g>
                  {/* Tiny terracotta stamp dot */}
                  <circle cx="17" cy="16.5" r="2.3" fill="#D9734E" />
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Long Pill-Shaped Hand-Cut Slot Bar with Inner Gap & Torn Kraft Fill */}
        <div
          role="progressbar"
          aria-label={fileName ? `Uploading ${fileName}` : 'Audio upload progress'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
          aria-valuetext={`${headingLabel} ${clamped}%`}
          className="relative mt-1 h-8 w-full rounded-full border-[1.75px] border-[#2F2A24]/75 bg-[#E5D8C3] p-[5px]"
          style={{
            borderRadius: '999px 995px 998px 994px / 994px 998px 995px 999px',
            boxShadow:
              'inset 0 2px 6px rgba(47,42,36,0.26), inset 0 -1px 0 rgba(255,253,248,0.7), 0 1px 0 rgba(255,253,248,0.85)',
          }}
        >
          {/* Inner track clipping area */}
          <div className="relative h-full w-full overflow-hidden rounded-full">
            {/* Kraft / Terracotta Paper Strip Fill with Torn Fibrous Leading Edge */}
            <div
              className="relative h-full will-change-[width]"
              style={{
                width: `${Math.max(0, Math.min(100, progress))}%`,
                minWidth: progress > 0 ? '14px' : '0px',
              }}
            >
              <div
                className="h-full w-full rounded-l-full"
                style={{
                  backgroundColor: isError ? '#9E4B47' : '#D9734E',
                  backgroundImage:
                    'repeating-linear-gradient(115deg, rgba(255,248,238,0.08) 0px, rgba(255,248,238,0.08) 2px, transparent 2px, transparent 6px)',
                  boxShadow:
                    '0 2px 4px rgba(47,42,36,0.25), inset 0 1px 0 rgba(255,245,232,0.35)',
                }}
              />
              {/* Torn fibrous right edge (visible while < 100%) */}
              {clamped > 0 && clamped < 100 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 10 22"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute right-0 top-0 h-full w-[9px] translate-x-[4px]"
                >
                  <path
                    d="M0 0 L6 2 L3.5 5.5 L7.5 8.5 L4 12 L8 15.5 L3.5 18.5 L6.5 22 L0 22 Z"
                    fill={isError ? '#9E4B47' : '#D9734E'}
                  />
                  <path
                    d="M6 2 L3.5 5.5 L7.5 8.5 L4 12 L8 15.5 L3.5 18.5 L6.5 22"
                    fill="none"
                    stroke="#FAF4E8"
                    strokeOpacity="0.65"
                    strokeWidth="0.9"
                  />
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Labels directly under each end of the bar: "0" on left, "100" on right */}
        <div className="mt-1.5 flex items-center justify-between text-[11px] font-bold tracking-wider text-[#2F2A24]/75">
          <span>0</span>
          {fileName && (
            <span className="mx-2 truncate text-[11px] font-normal text-[#2F2A24]/65">
              {fileName}
            </span>
          )}
          <span>100</span>
        </div>

        {/* Action Footer: Cancel while active, Error message + Try Again on failure */}
        {isActive && onCancel && (
          <div className="mt-3 flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[36px] rounded-full border border-[#2F2A24]/30 bg-[#FAF4E8] px-3.5 py-1 text-[11px] font-bold uppercase tracking-wider text-[#2F2A24] shadow-[0_1px_0_rgba(47,42,36,0.14)] hover:bg-[#EFE4D1] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}

        {isError && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#8b1e32]/25 bg-[#FAF4E8]/85 px-3 py-2">
            <p className="text-xs text-[#8b1e32]">
              {errorMessage || 'Upload failed. Please try again.'}
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[36px] rounded-full bg-[#2F2A24] px-4 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F3EBDD] shadow-sm hover:opacity-90 cursor-pointer"
              >
                Try again
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
