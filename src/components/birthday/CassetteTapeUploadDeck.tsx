'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  BIRTHDAY_MAX_TRACKS,
  getBirthdayTrackById,
} from '@/lib/validation/birthday';
import {
  ALLOWED_AUDIO_ACCEPT,
  clampMonotonicProgress,
  FOLD_OUT_MS,
  MIN_UPLOAD_ANIMATION_MS,
  SUCCESS_HOLD_MS,
  uploadAudioWithProgress,
  validateAudioFileBeforeUpload,
  type AudioUploadStatus,
} from '@/lib/audio/upload-progress';

export interface CassetteTapeUploadDeckProps {
  creationId: string | null;
  trackIds: string[];
  onChangeTrackIds: (next: string[]) => void;
  previewTrackId: string | null;
  onToggleSample: (trackId: string) => void;
}

/**
 * Bespoke Vintage Analog Tape Recording & Upload Desk for Birthday Studio.
 * - Replaces generic preset audio lists with personal audio file uploads (up to 5 tracks).
 * - Features a custom magnetic tape-winding loading animation (left spool unwinds while right
 *   spool fills in proportion to real XHR upload progress, brass VU needle gently pulses, and
 *   a deep wine wax seal stamps down at 100%).
 * - Respects prefers-reduced-motion cleanly while keeping full ARIA progressbar semantics.
 */
export function CassetteTapeUploadDeck({
  creationId,
  trackIds,
  onChangeTrackIds,
  previewTrackId,
  onToggleSample,
}: CassetteTapeUploadDeckProps) {
  const t = useTranslations('birthday');
  const inputId = useId();

  const [uploadStatus, setUploadStatus] = useState<AudioUploadStatus>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [foldingOut, setFoldingOut] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [trackNames, setTrackNames] = useState<Record<string, string>>({});

  const abortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const lastFileRef = useRef<File | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const trackIdsRef = useRef<string[]>(trackIds);
  trackIdsRef.current = trackIds;

  useEffect(() => {
    if (uploadStatus === 'uploading') {
      loaderRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [uploadStatus]);

  const clearScheduledWork = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      clearScheduledWork();
    };
  }, [clearScheduledWork]);

  const startUpload = useCallback(
    async (file: File) => {
      if (!creationId) return;
      if (trackIdsRef.current.length >= BIRTHDAY_MAX_TRACKS) {
        setUploadStatus('error');
        setUploadError(t('musicUploadMaxReached'));
        return;
      }

      abortRef.current?.abort();
      clearScheduledWork();

      const preValidationError = validateAudioFileBeforeUpload(file);
      if (preValidationError) {
        setUploadFileName(file.name);
        setUploadProgress(0);
        setFoldingOut(false);
        setUploadStatus('error');
        setUploadError(preValidationError);
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;
      lastFileRef.current = file;

      setUploadError(null);
      setFoldingOut(false);
      setUploadFileName(file.name);
      setUploadProgress(0);
      setUploadStatus('uploading');

      const startedAt = performance.now();
      let realProgress = 0;
      let displayProgress = 0;
      let transferDone = false;
      let serverDone = false;
      let resolvedMediaId: string | null = null;
      let finishTriggered = false;

      const cleanTitle = file.name.replace(/\.[^/.]+$/, '').trim().slice(0, 64) || file.name;

      const finishToSuccess = () => {
        if (finishTriggered || controller.signal.aborted) return;
        finishTriggered = true;
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        displayProgress = 100;
        setUploadProgress(100);
        setUploadStatus('success');

        const holdTimer = window.setTimeout(() => {
          if (controller.signal.aborted) return;
          setFoldingOut(true);
          const foldTimer = window.setTimeout(() => {
            if (controller.signal.aborted) return;
            if (resolvedMediaId) {
              const newKey = `media:${resolvedMediaId}`;
              setTrackNames((prev) => ({ ...prev, [newKey]: cleanTitle }));
              const nextIds = [...trackIdsRef.current, newKey].slice(0, BIRTHDAY_MAX_TRACKS);
              onChangeTrackIds(nextIds);
            }
            setUploadStatus('idle');
            setFoldingOut(false);
            setUploadProgress(0);
            setUploadFileName(null);
          }, FOLD_OUT_MS);
          timersRef.current.push(foldTimer);
        }, SUCCESS_HOLD_MS);
        timersRef.current.push(holdTimer);
      };

      const tick = () => {
        if (controller.signal.aborted) return;
        const elapsed = performance.now() - startedAt;
        const minTimePct = Math.min(99, (elapsed / MIN_UPLOAD_ANIMATION_MS) * 99);

        const target = serverDone
          ? minTimePct
          : Math.min(realProgress, Math.max(minTimePct, realProgress * 0.92));

        const step = Math.max(displayProgress, displayProgress + (target - displayProgress) * 0.22);
        displayProgress = clampMonotonicProgress(displayProgress, step, false);
        setUploadProgress(displayProgress);

        if (transferDone && !serverDone && displayProgress >= 98.5) {
          displayProgress = 99;
          setUploadProgress(99);
          setUploadStatus('processing');
        }

        if (serverDone && elapsed >= MIN_UPLOAD_ANIMATION_MS && displayProgress >= 98) {
          finishToSuccess();
          return;
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);

      try {
        const result = await uploadAudioWithProgress({
          url: `/api/v1/creations/${encodeURIComponent(creationId)}/media`,
          file,
          signal: controller.signal,
          onProgress: (pct) => {
            realProgress = clampMonotonicProgress(realProgress, pct, false);
          },
          onTransferComplete: () => {
            transferDone = true;
            realProgress = 99;
            if (!serverDone && performance.now() - startedAt >= MIN_UPLOAD_ANIMATION_MS * 0.75) {
              setUploadStatus('processing');
            }
          },
        });

        if (controller.signal.aborted) return;
        resolvedMediaId = result.mediaId;
        serverDone = true;
        realProgress = 99;
      } catch (err) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setUploadStatus('error');
        setUploadError(err instanceof Error ? err.message : t('musicUploadFailed'));
      }
    },
    [clearScheduledWork, creationId, onChangeTrackIds, t],
  );

  const handleCancel = useCallback(() => {
    abortRef.current?.abort();
    clearScheduledWork();
    setUploadStatus('cancelled');
    setFoldingOut(true);
    if (inputRef.current) inputRef.current.value = '';
    const timer = window.setTimeout(() => {
      setUploadStatus('idle');
      setFoldingOut(false);
      setUploadProgress(0);
    }, FOLD_OUT_MS);
    timersRef.current.push(timer);
  }, [clearScheduledWork]);

  const handleRetry = useCallback(() => {
    if (lastFileRef.current) {
      void startUpload(lastFileRef.current);
    }
  }, [startUpload]);

  const handleFileInput = (file: File | undefined) => {
    if (!file) return;
    void startUpload(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && !isBusy && !atMax) {
      void startUpload(file);
    }
  };

  const moveTrack = (idx: number, delta: -1 | 1) => {
    const target = idx + delta;
    if (target < 0 || target >= trackIds.length) return;
    const next = [...trackIds];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    onChangeTrackIds(next);
  };

  const removeTrack = (trackId: string) => {
    onChangeTrackIds(trackIds.filter((id) => id !== trackId));
  };

  const isBusy =
    uploadStatus === 'uploading' || uploadStatus === 'processing' || uploadStatus === 'success';
  const atMax = trackIds.length >= BIRTHDAY_MAX_TRACKS;
  const clamped = Math.max(0, Math.min(100, Math.round(uploadProgress)));
  const isSuccess = uploadStatus === 'success';
  const isError = uploadStatus === 'error';
  const isActive = uploadStatus === 'uploading' || uploadStatus === 'processing';

  // Physical tape winding radii: left spool unwinds (29 -> 15) while right spool fills (15 -> 29)
  const ratio = clamped / 100;
  const leftTapeRadius = 29 - ratio * 14;
  const rightTapeRadius = 15 + ratio * 14;

  const statusHeading = isSuccess
    ? t('musicUploadRecorded')
    : uploadStatus === 'processing'
      ? t('musicUploadSealing')
      : isError
        ? t('musicUploadFailed')
        : uploadStatus === 'cancelled'
          ? t('musicUploadCancelled')
          : t('musicUploadRecording');

  return (
    <div className="mt-3.5 space-y-3.5" data-testid="birthday-cassette-upload-deck">
      {/* Hidden native file input */}
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ALLOWED_AUDIO_ACCEPT}
        disabled={isBusy || atMax || !creationId}
        onChange={(e) => {
          handleFileInput(e.target.files?.[0]);
          e.currentTarget.value = '';
        }}
        data-testid="birthday-audio-file-input"
        className="sr-only"
      />

      {/* Archival Velvet & Brass Dropzone Sleeve */}
      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isBusy && !atMax) setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        data-testid="birthday-audio-dropzone"
        className={`bday-tape-sleeve group relative flex flex-col items-center justify-center px-5 py-6 text-center transition-all ${
          isDragging ? 'bday-tape-sleeve--dragging' : ''
        } ${
          isBusy || atMax || !creationId
            ? 'cursor-not-allowed opacity-55'
            : 'cursor-pointer'
        }`}
      >
        {/* Brass Corner Pins */}
        <span aria-hidden="true" className="bday-brass-pin top-2.5 left-2.5" />
        <span aria-hidden="true" className="bday-brass-pin top-2.5 right-2.5" />
        <span aria-hidden="true" className="bday-brass-pin bottom-2.5 left-2.5" />
        <span aria-hidden="true" className="bday-brass-pin bottom-2.5 right-2.5" />

        {/* Engraved Analog Cassette Emblem */}
        <svg
          width="86"
          height="54"
          viewBox="0 0 86 54"
          fill="none"
          aria-hidden="true"
          className="mb-3 text-[#E3B866] transition-transform duration-300 group-hover:scale-[1.03]"
        >
          <rect
            x="2"
            y="2"
            width="82"
            height="50"
            rx="6"
            fill="rgba(22, 4, 9, 0.72)"
            stroke="#C5A36B"
            strokeWidth="1.2"
          />
          <rect
            x="8"
            y="7"
            width="70"
            height="13"
            rx="2"
            fill="rgba(246, 236, 217, 0.1)"
            stroke="rgba(197, 163, 107, 0.45)"
            strokeWidth="0.8"
          />
          <line x1="14" y1="13.5" x2="48" y2="13.5" stroke="#E3B866" strokeOpacity="0.45" strokeWidth="0.9" />
          <text x="64" y="16" fill="#E3B866" fontSize="6.5" fontFamily="serif" letterSpacing="1">
            A·60
          </text>
          {/* Left & right cassette windows */}
          <circle cx="28" cy="32" r="9.5" fill="#120307" stroke="#C5A36B" strokeWidth="1" />
          <circle cx="28" cy="32" r="3.4" fill="#E3B866" fillOpacity="0.82" />
          <circle cx="58" cy="32" r="9.5" fill="#120307" stroke="#C5A36B" strokeWidth="1" />
          <circle cx="58" cy="32" r="3.4" fill="#E3B866" fillOpacity="0.82" />
          {/* Tape bridge */}
          <rect x="38.5" y="29" width="9" height="6" rx="1" fill="rgba(227, 184, 102, 0.18)" stroke="rgba(197, 163, 107, 0.4)" strokeWidth="0.7" />
          {/* Bottom trapezoid */}
          <path d="M22 52 L26 44 L60 44 L64 52" stroke="rgba(197, 163, 107, 0.5)" strokeWidth="0.9" />
        </svg>

        <span className="bday-script text-[26px] leading-tight text-[#F6ECD9]">
          {atMax ? t('musicUploadMaxReached') : t('musicUploadDropTitle')}
        </span>
        <span className="bday-sans mt-1.5 text-[11px] tracking-[0.06em] text-[#EAC47B]/85">
          {t('musicUploadDropSub')}
        </span>
        <span className="bday-serif mt-1.5 text-xs italic text-[#F0D9C8]/65">
          {t('musicUploadRightsNote')}
        </span>
      </label>

      {/* Bespoke Analog Tape-Winding Upload Animation Card */}
      {uploadStatus !== 'idle' && (
        <div
          ref={loaderRef}
          data-testid="birthday-tape-upload-loader"
          data-upload-status={uploadStatus}
          data-upload-progress={clamped}
          className={`bday-tape-loader relative overflow-hidden p-4 sm:p-5 ${
            foldingOut ? 'bday-tape-loader--exit' : 'bday-tape-loader--enter'
          }`}
        >
          <span aria-hidden="true" className="bday-brass-pin top-2 left-2" />
          <span aria-hidden="true" className="bday-brass-pin top-2 right-2" />
          <span aria-hidden="true" className="bday-brass-pin bottom-2 left-2" />
          <span aria-hidden="true" className="bday-brass-pin bottom-2 right-2" />
          {/* Screen-reader live announcement */}
          <div className="sr-only" aria-live="polite" role={isError ? 'alert' : 'status'}>
            {statusHeading} {clamped}% {uploadFileName ? `— ${uploadFileName}` : ''}
          </div>

          {/* Top Brass Header Row: Status + Animated Dots (left) & Calligraphic % (right) */}
          <div className="flex items-baseline justify-between gap-3">
            <div className="flex min-w-0 items-baseline gap-1.5">
              <span className="bday-sans text-[11px] font-semibold uppercase tracking-[0.22em] text-[#E5C98D]">
                {statusHeading}
              </span>
              {isActive && (
                <span
                  aria-hidden="true"
                  className="paper-loading-dots inline-block w-[3ch] text-xs font-semibold text-[#E5C98D]"
                />
              )}
            </div>

            <span
              aria-hidden="true"
              className="bday-script shrink-0 text-[28px] leading-none tabular-nums text-[#F6ECD9]"
            >
              {clamped}%
            </span>
          </div>

          {/* Animated Analog Cassette Tape-Winding Mechanism */}
          <div className="relative my-3 flex items-center justify-center" aria-hidden="true">
            <svg
              viewBox="0 0 280 106"
              fill="none"
              className="w-full max-w-[280px] drop-shadow-[0_10px_22px_rgba(8,1,4,0.65)]"
            >
              <defs>
                <linearGradient id="bdayTapeShell" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#3B0D16" />
                  <stop offset="55%" stopColor="#22060C" />
                  <stop offset="100%" stopColor="#130206" />
                </linearGradient>
                <linearGradient id="bdayGoldRibbon" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B88E4A" />
                  <stop offset="50%" stopColor="#F2D79A" />
                  <stop offset="100%" stopColor="#C5A36B" />
                </linearGradient>
              </defs>

              {/* Outer Smoky Burgundy Cartridge Shell */}
              <rect
                x="6"
                y="6"
                width="268"
                height="94"
                rx="10"
                fill="url(#bdayTapeShell)"
                stroke="#C5A36B"
                strokeOpacity="0.62"
                strokeWidth="1.2"
              />
              {/* Aged Parchment Top Strip */}
              <rect
                x="18"
                y="13"
                width="244"
                height="18"
                rx="3"
                fill="#EFE1C6"
                fillOpacity="0.92"
              />
              <line x1="26" y1="22" x2="210" y2="22" stroke="#5A1F28" strokeOpacity="0.22" strokeWidth="0.9" />
              <text
                x="26"
                y="25"
                fill="#4A0F1F"
                fontSize="8.5"
                fontFamily="Georgia, serif"
                fontStyle="italic"
              >
                {(uploadFileName || 'Atelier Tape').slice(0, 32)}
              </text>
              <text
                x="255"
                y="25"
                textAnchor="end"
                fill="#6A1628"
                fontSize="7.5"
                fontWeight="700"
                fontFamily="sans-serif"
                letterSpacing="0.9"
              >
                SIDE A
              </text>

              {/* Recessed Dark Viewing Window */}
              <rect
                x="36"
                y="37"
                width="208"
                height="48"
                rx="8"
                fill="#0E0205"
                stroke="#C5A36B"
                strokeOpacity="0.32"
                strokeWidth="1"
              />

              {/* Left Magnetic Tape Pack (shrinks as bytes upload) */}
              <circle
                cx="86"
                cy="61"
                r={leftTapeRadius}
                fill="#1D1214"
                stroke="#5A392C"
                strokeOpacity="0.55"
                strokeWidth="1"
              />
              {/* Right Magnetic Tape Pack (grows as bytes wind onto tape) */}
              <circle
                cx="194"
                cy="61"
                r={rightTapeRadius}
                fill="#1D1214"
                stroke="#7A5638"
                strokeOpacity="0.65"
                strokeWidth="1"
              />

              {/* Running Magnetic Ribbon connecting both reels */}
              <line
                x1="86"
                y1={61 + leftTapeRadius - 1}
                x2="194"
                y2={61 + rightTapeRadius - 1}
                stroke="url(#bdayGoldRibbon)"
                strokeOpacity={isActive ? '0.68' : '0.3'}
                strokeWidth="1.2"
              />

              {/* Center Analog VU Meter & Brass Needle */}
              <g transform="translate(140, 62)">
                <path
                  d="M-16 6 A16 16 0 0 1 16 6"
                  stroke="#C5A36B"
                  strokeOpacity="0.45"
                  strokeWidth="1"
                />
                <line
                  x1="0"
                  y1="8"
                  x2="0"
                  y2="-9"
                  stroke="#F2D79A"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  className={isActive ? 'bday-vu-needle' : ''}
                  style={{ transformOrigin: '0px 8px' }}
                />
                <circle cx="0" cy="8" r="2.2" fill="#E3B866" />
              </g>

              {/* Left Spinning Mechanical Hub */}
              <g
                className={isActive ? 'bday-tape-reel-spin' : ''}
                style={{ transformOrigin: '86px 61px' }}
              >
                <circle cx="86" cy="61" r="12.5" fill="#2A0A12" stroke="#E3B866" strokeWidth="1.2" />
                <circle cx="86" cy="61" r="5" fill="#0B0103" />
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <rect
                    key={deg}
                    x="84.8"
                    y="49.5"
                    width="2.4"
                    height="4.6"
                    rx="0.8"
                    fill="#F6ECD9"
                    transform={`rotate(${deg} 86 61)`}
                  />
                ))}
              </g>

              {/* Right Spinning Mechanical Hub */}
              <g
                className={isActive ? 'bday-tape-reel-spin' : ''}
                style={{ transformOrigin: '194px 61px' }}
              >
                <circle cx="194" cy="61" r="12.5" fill="#2A0A12" stroke="#E3B866" strokeWidth="1.2" />
                <circle cx="194" cy="61" r="5" fill="#0B0103" />
                {[0, 60, 120, 180, 240, 300].map((deg) => (
                  <rect
                    key={deg}
                    x="192.8"
                    y="49.5"
                    width="2.4"
                    height="4.6"
                    rx="0.8"
                    fill="#F6ECD9"
                    transform={`rotate(${deg} 194 61)`}
                  />
                ))}
              </g>

              {/* Deep Wine Wax Seal stamping onto tape cartridge at 100% */}
              {isSuccess && (
                <g className="paper-wax-stamp" style={{ transformOrigin: '140px 58px' }}>
                  <path
                    d="M140 39 C148 38.4, 155 43, 157.2 49.8 C159.4 56.6, 157.4 65.2, 151.4 70.1 C145.4 75, 135.8 74.8, 129.4 70.4 C123 66, 121.4 57.1, 123.8 50.1 C126.2 43.1, 132.8 39.6, 140 39 Z"
                    fill="#7D1429"
                    stroke="#E5C98D"
                    strokeWidth="1.2"
                  />
                  <path
                    d="M133 56.5 L138 61.5 L148 51"
                    stroke="#F6ECD9"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </g>
              )}
            </svg>
          </div>

          {/* Brass-Groove Progress Bar (tied to real XHR upload progress) */}
          <div
            role="progressbar"
            aria-label={uploadFileName ? `Uploading ${uploadFileName}` : 'Audio upload progress'}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clamped}
            aria-valuetext={`${statusHeading} ${clamped}%`}
            className="relative h-2.5 w-full overflow-hidden rounded-full border border-[#C5A36B]/45 bg-[#120307] p-[2px]"
          >
            <div
              className="h-full rounded-full transition-[width] duration-150"
              style={{
                width: `${clamped}%`,
                background: isError
                  ? 'linear-gradient(90deg, #8F2237 0%, #D9687C 100%)'
                  : 'linear-gradient(90deg, #A97C3A 0%, #E5C98D 65%, #F8E6BD 100%)',
                boxShadow: '0 0 10px rgba(229, 201, 141, 0.45)',
              }}
            />
          </div>

          <div className="bday-sans mt-1.5 flex items-center justify-between text-[10px] tracking-[0.14em] text-[#EAC47B]/75">
            <span>000</span>
            <span>{String(clamped).padStart(3, '0')} / 100</span>
          </div>

          {/* Controls: Cancel while uploading, Retry on error */}
          {isActive && (
            <div className="mt-3 flex justify-end">
              <button
                type="button"
                onClick={handleCancel}
                data-testid="birthday-audio-upload-cancel"
                className="bday-sans min-h-[38px] cursor-pointer rounded-full border border-[#E3B866]/50 px-4 py-1 text-[11px] uppercase tracking-[0.14em] text-[#F6ECD9] hover:bg-[#E3B866]/10"
              >
                {t('musicUploadCancel')}
              </button>
            </div>
          )}

          {isError && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#FF9EAB]/45 bg-[#3D0B18] px-3 py-2">
              <p role="alert" className="bday-sans text-xs text-[#FFD6DC]">
                {uploadError || t('musicUploadFailed')}
              </p>
              <button
                type="button"
                onClick={handleRetry}
                data-testid="birthday-audio-upload-retry"
                className="bday-sans min-h-[36px] cursor-pointer rounded-full bg-[#E3B866] px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#25060F]"
              >
                {t('musicUploadRetry')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Uploaded Tracks Index Ledger (1–5 tracks) */}
      {trackIds.length > 0 && (
        <div className="space-y-2" data-testid="birthday-uploaded-tracks-list">
          {trackIds.map((trackId, idx) => {
            const trackMeta = getBirthdayTrackById(trackId);
            const displayLabel =
              trackNames[trackId] ||
              (trackMeta && !trackMeta.isUploaded
                ? t(trackMeta.labelKey)
                : t('musicUploadTrackLabel', { num: String(idx + 1).padStart(2, '0') }));
            const samplePlaying = previewTrackId === trackId;

            return (
              <div
                key={trackId}
                data-testid={`birthday-uploaded-track-${idx}`}
                className="flex min-h-[50px] items-center justify-between gap-2.5 rounded-[10px] border border-[#E3B866]/55 bg-[#20050C]/90 px-3 py-2 shadow-[inset_0_1px_0_rgba(229,201,141,0.12)]"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <span className="bday-sans inline-flex shrink-0 items-center rounded border border-[#E3B866]/55 bg-[#3B0D18] px-2 py-0.5 text-[10px] font-semibold tracking-[0.14em] text-[#E5C98D]">
                    A·{String(idx + 1).padStart(2, '0')}
                  </span>
                  <span className="bday-serif truncate text-[16px] text-[#F6ECD9]">
                    {displayLabel}
                  </span>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {trackIds.length > 1 && (
                    <>
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => moveTrack(idx, -1)}
                        aria-label={t('musicOrderUp')}
                        className="bday-sans min-h-[34px] min-w-[34px] cursor-pointer rounded-full border border-[#E3B866]/40 text-xs text-[#F6ECD9] disabled:opacity-30"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        disabled={idx === trackIds.length - 1}
                        onClick={() => moveTrack(idx, 1)}
                        aria-label={t('musicOrderDown')}
                        className="bday-sans min-h-[34px] min-w-[34px] cursor-pointer rounded-full border border-[#E3B866]/40 text-xs text-[#F6ECD9] disabled:opacity-30"
                      >
                        ↓
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => onToggleSample(trackId)}
                    aria-label={samplePlaying ? t('vinylPauseLabel') : t('vinylPlayLabel')}
                    className="bday-sans min-h-[36px] min-w-[36px] cursor-pointer rounded-full border border-[#E3B866]/75 bg-[#E3B866]/10 text-xs text-[#E5C98D] hover:bg-[#E3B866]/20"
                  >
                    {samplePlaying ? '❚❚' : '▶'}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeTrack(trackId)}
                    aria-label={t('musicRemoveTrack')}
                    data-testid={`birthday-remove-track-${idx}`}
                    className="bday-sans min-h-[36px] min-w-[36px] cursor-pointer rounded-full border border-[#FF9EAB]/40 text-xs text-[#FFD6DC] hover:bg-[#8A1A38]/45"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={() => onChangeTrackIds([])}
              data-testid="birthday-music-none"
              className="bday-sans cursor-pointer text-[11px] uppercase tracking-[0.14em] text-[#F0D9C8]/70 underline decoration-[#E3B866]/45 underline-offset-4 hover:text-[#F6ECD9]"
            >
              {t('musicUploadClearAll')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
