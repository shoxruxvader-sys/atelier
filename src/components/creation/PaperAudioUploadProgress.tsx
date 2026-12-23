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
  cancelLabel?: string;
  retryLabel?: string;
  onCancel?: () => void;
  onRetry?: () => void;
}

const MILESTONES = [25, 50, 75] as const;

function HandwrittenInkDigit({ char }: { char: string }) {
  return (
    <span
      key={char}
      className="paper-digit-card inline-flex min-w-[0.85ch] items-center justify-center px-[1px] text-[#2C1B10]"
      style={{
        fontFamily: 'var(--font-marck), "Marck Script", Georgia, serif',
        textShadow: '0 1px 0 rgba(255, 246, 224, 0.45)',
      }}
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
  cancelLabel = 'Cancel',
  retryLabel = 'Try again',
  onCancel,
  onRetry,
}: PaperAudioUploadProgressProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const [hopTrigger, setHopTrigger] = useState(0);
  const crossedMilestonesRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    if (status === 'idle' || (status === 'uploading' && clamped === 0)) {
      crossedMilestonesRef.current.clear();
    }
  }, [status, clamped]);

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
      className={`ancient-parchment-sheet relative overflow-hidden px-4 py-4 text-[#2C1B10] sm:px-6 sm:py-5 ${
        foldingOut ? 'paper-card-fold-out' : 'paper-card-unfold'
      }`}
      style={{
        fontFamily: 'var(--font-eb-garamond), var(--font-cormorant), Georgia, serif',
      }}
    >
      {/* Subtle parchment crease & water-stain overlay (pure lightweight CSS gradients) */}
      <div aria-hidden="true" className="ancient-parchment-creases pointer-events-none absolute inset-0" />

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
        {/* Top Row: Old-style serif status + animated ink dots (left) & handwritten ink % (right) */}
        <div className="flex items-baseline justify-between gap-2">
          <div className="flex min-w-0 items-baseline gap-1.5">
            <span className="text-sm font-semibold tracking-[0.2em] text-[#2C1B10] sm:text-base">
              {headingLabel}
            </span>
            {isActive && (
              <span
                aria-hidden="true"
                className="paper-loading-dots inline-block w-[3ch] text-sm font-semibold tracking-[0.14em] text-[#2C1B10]"
              />
            )}
          </div>

          <div
            aria-hidden="true"
            className="flex shrink-0 items-baseline gap-[1px] text-2xl leading-none tabular-nums sm:text-[26px]"
          >
            {digits.map((ch, idx) => (
              <HandwrittenInkDigit key={`${digits.length - idx}-${ch}`} char={ch} />
            ))}
            <span
              className="ml-0.5 text-lg text-[#4F3320]"
              style={{ fontFamily: 'var(--font-marck), "Marck Script", Georgia, serif' }}
            >
              %
            </span>
          </div>
        </div>

        {/* Flight Stage above the ink groove: Carrier Pigeon + Tiny Sealed Letter -> Wax Stamp at 100 */}
        <div className="relative mt-4 h-14 w-full select-none" aria-hidden="true">
          {/* Destination Parchment Letter Target at right edge — receives deep wine wax seal at 100% */}
          <div
            className={`absolute right-0 bottom-0.5 transition-opacity duration-300 ${
              isSuccess ? 'opacity-100' : clamped >= 85 ? 'opacity-90' : 'opacity-55'
            }`}
          >
            <svg width="44" height="34" viewBox="0 0 44 34" fill="none">
              <rect
                x="2"
                y="7"
                width="40"
                height="24"
                rx="2"
                fill="#DEC79A"
                stroke="#2C1B10"
                strokeWidth="1.2"
              />
              <path
                d="M2.5 8 L22 20 L41.5 8"
                stroke="#2C1B10"
                strokeOpacity="0.45"
                strokeWidth="1.1"
              />
              <path
                d="M2.5 30.5 L16 19 M41.5 30.5 L28 19"
                stroke="#2C1B10"
                strokeOpacity="0.35"
                strokeWidth="1"
              />
              {isSuccess && (
                <path
                  className="paper-envelope-flap-close"
                  d="M2.5 7.5 L22 21 L41.5 7.5 Z"
                  fill="#E8D5AF"
                  stroke="#2C1B10"
                  strokeWidth="1.2"
                  strokeLinejoin="round"
                />
              )}
              {/* Deep Wine Wax Seal stamping down with checkmark at 100% */}
              {isSuccess && (
                <g className="paper-wax-stamp">
                  <path
                    d="M22 12.5 C25 12.2, 27.6 14, 28.4 16.5 C29.2 19, 28.5 22.3, 26.2 24.1 C23.9 25.9, 20.3 25.8, 17.9 24.2 C15.5 22.6, 14.9 19.2, 15.8 16.6 C16.7 14, 19.2 12.8, 22 12.5 Z"
                    fill="#6A1628"
                    stroke="#3F0A16"
                    strokeWidth="1"
                  />
                  <circle cx="22" cy="19.2" r="4.6" fill="none" stroke="#9B3347" strokeWidth="0.7" opacity="0.75" />
                  <path
                    d="M19.3 19.3 L21.2 21.3 L25.1 17.1"
                    stroke="#F4E7CF"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </svg>
          </div>

          {/* Trailing tiny ink/feather specks behind the flying carrier pigeon */}
          {isActive && clamped > 4 && (
            <div
              className="pointer-events-none absolute bottom-3"
              style={{
                left: `clamp(0px, calc(${progress}% - 38px), calc(100% - 66px))`,
              }}
            >
              <span className="paper-scrap paper-scrap-1 absolute -left-2 top-0 h-1 w-2.5 rotate-12 rounded-full bg-[#F5EBDA] border border-[#2C1B10]/30" />
              <span className="paper-scrap paper-scrap-2 absolute -left-6 top-2.5 h-1 w-2 -rotate-12 rounded-full bg-[#4F3320]/45" />
              <span className="paper-scrap paper-scrap-3 absolute -left-10 top-1 h-1 w-1.5 rotate-6 rounded-full bg-[#6A1628]/45" />
            </div>
          )}

          {/* Main Character: Carrier Pigeon holding a tiny sealed letter */}
          <div
            className={`absolute bottom-0.5 will-change-transform ${
              isSuccess ? 'paper-letter-fly-in' : ''
            }`}
            style={{
              left: `clamp(20px, ${progress}%, calc(100% - 24px))`,
              transform: 'translateX(-50%)',
            }}
          >
            <div key={hopTrigger} className={hopTrigger > 0 && isActive ? 'paper-letter-hop' : ''}>
              {isError ? (
                /* Startled Carrier Pigeon + Dropped Sealed Letter on Error */
                <svg
                  width="48"
                  height="42"
                  viewBox="0 0 48 42"
                  fill="none"
                  className="drop-shadow-[0_2px_3px_rgba(44,27,16,0.28)]"
                >
                  {/* Startled pigeon hovering slightly above */}
                  <g transform="translate(0, -4)">
                    <path
                      d="M5 17 L13 15 C16 11, 24 9, 29 11 C32 9, 36 9, 37.5 11.5 C38.5 13, 37.5 15, 35.5 16 C34 19.5, 27 22, 19 21 L8 20.5 Z"
                      fill="#F4E9D5"
                      stroke="#2C1B10"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M22 14 C17 5, 9 1, 6 5 C10 10, 14 13, 21 16 Z"
                      fill="#FAF2E4"
                      stroke="#2C1B10"
                      strokeWidth="1.15"
                    />
                    <circle cx="34.2" cy="11.7" r="1.1" fill="#2C1B10" />
                    <path d="M37.5 12 L41.5 13 L37.3 14 Z" fill="#8C5A32" stroke="#2C1B10" strokeWidth="0.9" />
                  </g>
                  {/* Dropped sealed letter falling to the parchment groove */}
                  <g className="paper-letter-drop">
                    <rect
                      x="20"
                      y="25"
                      width="16"
                      height="11"
                      rx="1.2"
                      fill="#DFC89C"
                      stroke="#2C1B10"
                      strokeWidth="1.15"
                    />
                    <path d="M20.5 25.8 L28 31.2 L35.5 25.8" stroke="#2C1B10" strokeWidth="1" />
                    <circle cx="28" cy="31" r="2.2" fill="#6A1628" />
                  </g>
                </svg>
              ) : (
                /* Hand-drawn Carrier Pigeon carrying a tiny wax-sealed letter */
                <svg
                  width="46"
                  height="40"
                  viewBox="0 0 46 40"
                  fill="none"
                  className={`${
                    isActive ? 'paper-letter-bob' : ''
                  } drop-shadow-[0_3px_3px_rgba(44,27,16,0.25)]`}
                >
                  {/* Back wing (flapping) */}
                  <g className={isActive ? 'pigeon-wing-back' : ''} style={{ transformOrigin: '21px 16px' }}>
                    <path
                      d="M21 15 C15 6, 8 4, 5 9 C9 12, 14 15, 20 17 Z"
                      fill="#D4C2A3"
                      stroke="#2C1B10"
                      strokeWidth="1.15"
                      strokeLinejoin="round"
                    />
                  </g>
                  {/* Pigeon body & tail */}
                  <path
                    d="M5 20 L13 18 C16 14, 24 12, 29 14 C32 12, 36 12, 37.5 14.5 C38.5 16, 37.5 18, 35.5 19 C34 22.5, 27 25.5, 19 24.5 L8 24 Z"
                    fill="#F4E9D5"
                    stroke="#2C1B10"
                    strokeWidth="1.25"
                    strokeLinejoin="round"
                  />
                  {/* Eye & beak */}
                  <circle cx="34.2" cy="14.7" r="1" fill="#2C1B10" />
                  <path d="M37.5 15 L41.5 16 L37.3 17 Z" fill="#8C5A32" stroke="#2C1B10" strokeWidth="0.9" />
                  {/* Front wing (flapping in ~12fps stop-motion) */}
                  <g className={isActive ? 'pigeon-wing-front' : ''} style={{ transformOrigin: '22px 17px' }}>
                    <path
                      d="M23 17 C18 7, 10 2, 7 6 C11 11, 15 16, 22 19 Z"
                      fill="#FAF2E4"
                      stroke="#2C1B10"
                      strokeWidth="1.2"
                      strokeLinejoin="round"
                    />
                  </g>
                  {/* Tiny sealed parchment letter held beneath the pigeon */}
                  <g transform="translate(21, 24)">
                    <rect
                      x="0"
                      y="0"
                      width="15"
                      height="10.5"
                      rx="1.2"
                      fill="#F7ECD6"
                      stroke="#2C1B10"
                      strokeWidth="1.1"
                    />
                    <path d="M0.5 0.8 L7.5 6 L14.5 0.8" stroke="#2C1B10" strokeWidth="0.95" />
                    <circle cx="7.5" cy="5.8" r="1.9" fill="#6A1628" />
                  </g>
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Carved Parchment Groove Bar filled with flowing Iron-Gall Ink */}
        <div
          role="progressbar"
          aria-label={fileName ? `Uploading ${fileName}` : 'Audio upload progress'}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={clamped}
          aria-valuetext={`${headingLabel} ${clamped}%`}
          className="relative mt-1 h-7 w-full rounded-full border border-[#4F3320]/65 bg-[#D4BC91] p-[4px]"
          style={{
            borderRadius: '998px 992px 996px 990px / 992px 998px 991px 997px',
            boxShadow:
              'inset 0 2px 6px rgba(44, 27, 16, 0.38), inset 0 -1px 0 rgba(255, 248, 232, 0.55), 0 1px 0 rgba(255, 248, 232, 0.5)',
          }}
        >
          <div className="relative h-full w-full overflow-hidden rounded-full">
            {/* Flowing Iron-Gall Ink Strip */}
            <div
              className="relative h-full will-change-[width]"
              style={{
                width: `${Math.max(0, Math.min(100, progress))}%`,
                minWidth: progress > 0 ? '12px' : '0px',
              }}
            >
              <div
                className="h-full w-full rounded-l-full"
                style={{
                  background: isError
                    ? 'linear-gradient(90deg, #5A1620 0%, #862332 100%)'
                    : 'linear-gradient(90deg, #24150C 0%, #3A2314 70%, #52331E 100%)',
                  boxShadow:
                    'inset 0 1px 2px rgba(255, 244, 222, 0.16), 0 1px 3px rgba(44, 27, 16, 0.35)',
                }}
              />
              {/* Wet ink-flow organic leading edge */}
              {clamped > 0 && clamped < 100 && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 12 18"
                  preserveAspectRatio="none"
                  className="pointer-events-none absolute right-0 top-0 h-full w-[10px] translate-x-[4px]"
                >
                  <path
                    d="M0 0 C5 0.5, 9 3.5, 7 6.5 C5.5 8.5, 10 10.5, 8 13.5 C6.5 16, 4 17.5, 0 18 Z"
                    fill={isError ? '#862332' : '#4A2D1A'}
                  />
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Handwritten Ink Labels under each end: "0" and "100" */}
        <div
          className="mt-1.5 flex items-baseline justify-between text-base text-[#2C1B10]/85"
          style={{ fontFamily: 'var(--font-marck), "Marck Script", Georgia, serif' }}
        >
          <span>0</span>
          {fileName && (
            <span
              className="mx-2 truncate text-xs italic text-[#4F3320]"
              style={{ fontFamily: 'var(--font-eb-garamond), Georgia, serif' }}
            >
              {fileName}
            </span>
          )}
          <span>100</span>
        </div>

        {/* Action Footer: Cancel while active, Error message + Try Again on failure */}
        {isActive && onCancel && (
          <div className="mt-2.5 flex justify-end">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-full border border-[#4F3320]/45 bg-[#F2E4C9]/85 px-4 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[#2C1B10] shadow-xs hover:bg-[#E7D4B0] cursor-pointer"
            >
              {cancelLabel}
            </button>
          </div>
        )}

        {isError && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-[#6A1628]/35 bg-[#F2E4C9]/85 px-3 py-2">
            <p className="text-xs font-medium text-[#6A1628]">
              {errorMessage || 'Upload failed. Please try again.'}
            </p>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="min-h-[44px] rounded-full bg-[#2C1B10] px-4 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#F2E4C9] shadow-sm hover:opacity-90 cursor-pointer"
              >
                {retryLabel}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
