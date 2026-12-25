'use client';

import React from 'react';
import { useTranslations } from 'next-intl';

export interface FloralVintagePlayerCardProps {
  /** Whether audio is currently playing */
  isPlaying: boolean;
  /** Real formatted current playback time (e.g. "0:00") */
  formattedCurrent: string;
  /** Real formatted duration (e.g. "3:12") */
  formattedTotal: string;
  /** Progress percentage 0..100 */
  progressPercent: number;
  /** Optional accessible track title announced only to screen readers */
  srTitle?: string;
  /** Optional error message to show inside the panel */
  errorMessage?: string | null;
  /** Play/Pause click handler (omit if using playButtonAsLabelFor) */
  onTogglePlay?: () => void;
  /** When no song is uploaded yet, make the golden play button open the file picker */
  playButtonAsLabelFor?: string;
  /** Accessible aria-label for play/pause button */
  playAriaLabel: string;
  /** Optional seek slider props */
  seekRef?: React.RefObject<HTMLDivElement | null>;
  duration?: number;
  currentTime?: number;
  seekAriaLabel?: string;
  seekValueText?: string;
  onSeekPointerDown?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerMove?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSeekPointerUp?: (e: React.PointerEvent<HTMLDivElement>) => void;
  onSeekKeyDown?: (e: React.KeyboardEvent<HTMLDivElement>) => void;
  /** Optional restart handlers for prev/next icons */
  onRestart?: () => void;
  /** Optional favorite toggle */
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  /** Extra classes on outer 9:16 card container */
  className?: string;
}

/**
 * Shared inline Burgundy Floral Vintage Player card.
 * Uses the exact oil-painting roses & peonies clean-plate background with the
 * code-drawn burgundy glass panel, double antique-gold/dusty-rose borders,
 * localized uppercase "NOW PLAYING", empty display window, golden play circle,
 * and real m:ss seekable progress track.
 */
export function FloralVintagePlayerCard({
  isPlaying,
  formattedCurrent,
  formattedTotal,
  progressPercent,
  srTitle,
  errorMessage,
  onTogglePlay,
  playButtonAsLabelFor,
  playAriaLabel,
  seekRef,
  duration = 0,
  currentTime = 0,
  seekAriaLabel,
  seekValueText,
  onSeekPointerDown,
  onSeekPointerMove,
  onSeekPointerUp,
  onSeekKeyDown,
  onRestart,
  isFavorite = false,
  onToggleFavorite,
  className = '',
}: FloralVintagePlayerCardProps) {
  const t = useTranslations('birthday');
  const clampedPct = Math.max(0, Math.min(100, progressPercent));

  return (
    <div
      className={`bday-vintage-card mx-auto w-full max-w-[340px] ${className}`}
      data-testid="floral-vintage-player-card"
    >
      {/* Screen-reader-only track title (never visually shown over the glass panel) */}
      {srTitle && (
        <div className="sr-only" aria-live="polite">
          {srTitle}
        </div>
      )}

      {/* Clean-plate oil-painting roses & peonies artwork */}
      <img
        src="/assets/birthday/player/floral-clean-736.webp"
        srcSet="/assets/birthday/player/floral-clean-736.webp 736w, /assets/birthday/player/floral-clean-1472.webp 1472w"
        sizes="(max-width: 768px) 90vw, 360px"
        alt=""
        decoding="async"
        draggable={false}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />

      {/* Code-drawn Burgundy Glass Player Panel aligned over the painted glass area */}
      <div className="bday-vintage-panel">
        {/* Engraved antique-gold corner flourishes */}
        <svg
          viewBox="0 0 240 340"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-[1.6cqw] h-[calc(100%-3.2cqw)] w-[calc(100%-3.2cqw)] opacity-40"
        >
          <path d="M18 4 C10 4 4 10 4 18" stroke="#C5A36B" strokeWidth="0.9" />
          <path d="M222 4 C230 4 236 10 236 18" stroke="#C5A36B" strokeWidth="0.9" />
          <path d="M18 336 C10 336 4 330 4 322" stroke="#C5A36B" strokeWidth="0.9" />
          <path d="M222 336 C230 336 236 330 236 322" stroke="#C5A36B" strokeWidth="0.9" />
        </svg>

        {/* Top symmetrical botanical ornament + localized NOW PLAYING */}
        <div className="relative z-10 flex flex-col items-center pt-[1.4cqw]">
          <svg
            viewBox="0 0 112 16"
            fill="none"
            aria-hidden="true"
            className="mb-[1.1cqw] h-[2.8cqw] w-[26cqw] min-h-[8px] max-h-[14px]"
          >
            <line x1="4" y1="8" x2="43" y2="8" stroke="#C5A36B" strokeWidth="0.7" strokeOpacity="0.65" />
            <line x1="69" y1="8" x2="108" y2="8" stroke="#C5A36B" strokeWidth="0.7" strokeOpacity="0.65" />
            <path
              d="M44 8 C46.5 4.8 49.5 4.8 52 8 C49.5 11.2 46.5 11.2 44 8 Z"
              stroke="#C5A36B"
              strokeWidth="0.85"
              fill="rgba(197, 163, 107, 0.18)"
            />
            <path
              d="M68 8 C65.5 4.8 62.5 4.8 60 8 C62.5 11.2 65.5 11.2 68 8 Z"
              stroke="#C5A36B"
              strokeWidth="0.85"
              fill="rgba(197, 163, 107, 0.18)"
            />
            <path d="M56 3.5 L59.2 8 L56 12.5 L52.8 8 Z" fill="#D7BD91" />
          </svg>

          <p className="bday-vintage-title">{t('playerNowPlaying')}</p>
        </div>

        {/* Empty Display Window (only shows error text if audio fails to load) */}
        <div
          aria-hidden={!errorMessage}
          className="bday-vintage-window flex items-center justify-center px-3 text-center"
        >
          {errorMessage && (
            <p className="text-[clamp(10px,2.8cqw,13px)] text-[#f6ecd9]/90">{errorMessage}</p>
          )}
        </div>

        {/* Hairline antique-gold divider */}
        <div aria-hidden="true" className="bday-vintage-divider" />

        {/* Single-line Controls: SHUFFLE, PREVIOUS, PLAY/PAUSE, NEXT, FAVORITE */}
        <div className="relative z-10 flex w-full items-center justify-between px-[1.5cqw]">
          <button
            type="button"
            disabled
            aria-label={t('playerShuffle')}
            className="bday-vintage-icon-btn cursor-default opacity-35"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-[4.6cqw] w-[4.6cqw] min-h-[14px] min-w-[14px] max-h-[20px] max-w-[20px]"
            >
              <polyline points="16 3 21 3 21 8" />
              <line x1="4" y1="20" x2="21" y2="3" />
              <polyline points="21 16 21 21 16 21" />
              <line x1="15" y1="15" x2="21" y2="21" />
              <line x1="4" y1="4" x2="9" y2="9" />
            </svg>
          </button>

          <button
            type="button"
            disabled={!onRestart}
            aria-label={t('playerPrevious')}
            onClick={onRestart}
            className={`bday-vintage-icon-btn ${onRestart ? 'opacity-55 hover:opacity-90' : 'cursor-default opacity-35'}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-[4.6cqw] w-[4.6cqw] min-h-[14px] min-w-[14px] max-h-[20px] max-w-[20px]"
            >
              <line x1="6" y1="5" x2="6" y2="19" />
              <polygon points="18 5 9 12 18 19 18 5" fill="currentColor" stroke="none" />
            </svg>
          </button>

          {playButtonAsLabelFor ? (
            <label
              htmlFor={playButtonAsLabelFor}
              aria-label={playAriaLabel}
              className="bday-vintage-play-btn"
              title={playAriaLabel}
            >
              <svg
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-hidden="true"
                className="ml-0.5 h-[5.4cqw] w-[5.4cqw] min-h-[16px] min-w-[16px] max-h-[22px] max-w-[22px]"
              >
                <path d="M7.5 4.8L19.5 12L7.5 19.2V4.8Z" />
              </svg>
            </label>
          ) : (
            <button
              type="button"
              onClick={onTogglePlay}
              aria-label={playAriaLabel}
              data-playing={isPlaying ? 'true' : 'false'}
              className="bday-vintage-play-btn"
            >
              {isPlaying ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-[5.4cqw] w-[5.4cqw] min-h-[16px] min-w-[16px] max-h-[22px] max-w-[22px]"
                >
                  <rect x="6.5" y="5" width="3.8" height="14" rx="1" />
                  <rect x="13.7" y="5" width="3.8" height="14" rx="1" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="ml-0.5 h-[5.4cqw] w-[5.4cqw] min-h-[16px] min-w-[16px] max-h-[22px] max-w-[22px]"
                >
                  <path d="M7.5 4.8L19.5 12L7.5 19.2V4.8Z" />
                </svg>
              )}
            </button>
          )}

          <button
            type="button"
            disabled={!onRestart}
            aria-label={t('playerNext')}
            onClick={onRestart}
            className={`bday-vintage-icon-btn ${onRestart ? 'opacity-55 hover:opacity-90' : 'cursor-default opacity-35'}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-[4.6cqw] w-[4.6cqw] min-h-[14px] min-w-[14px] max-h-[20px] max-w-[20px]"
            >
              <polygon points="6 5 15 12 6 19 6 5" fill="currentColor" stroke="none" />
              <line x1="18" y1="5" x2="18" y2="19" />
            </svg>
          </button>

          <button
            type="button"
            disabled={!onToggleFavorite}
            aria-label={isFavorite ? t('playerUnfavorite') : t('playerFavorite')}
            aria-pressed={onToggleFavorite ? isFavorite : undefined}
            onClick={onToggleFavorite}
            className={`bday-vintage-icon-btn ${onToggleFavorite ? 'opacity-90' : 'cursor-default opacity-45'}`}
          >
            <svg
              viewBox="0 0 24 24"
              fill={isFavorite ? '#C84B59' : 'none'}
              stroke={isFavorite ? '#E5C98D' : 'currentColor'}
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="h-[4.6cqw] w-[4.6cqw] min-h-[14px] min-w-[14px] max-h-[20px] max-w-[20px]"
            >
              <path d="M12 20.4C11.6 20.1 4 14.4 4 8.9C4 6 6.2 4 8.8 4C10.5 4 11.5 4.9 12 5.9C12.5 4.9 13.5 4 15.2 4C17.8 4 20 6 20 8.9C20 14.4 12.4 20.1 12 20.4Z" />
            </svg>
          </button>
        </div>

        {/* Progress track & real m:ss timestamps */}
        <div className="relative z-10 mx-auto mt-[3.2cqw] w-[86%]">
          <div
            ref={seekRef}
            role={seekAriaLabel ? 'slider' : undefined}
            tabIndex={seekAriaLabel ? 0 : undefined}
            aria-label={seekAriaLabel}
            aria-valuemin={seekAriaLabel ? 0 : undefined}
            aria-valuemax={seekAriaLabel ? Math.floor(duration) : undefined}
            aria-valuenow={seekAriaLabel ? Math.floor(currentTime) : undefined}
            aria-valuetext={seekValueText}
            onPointerDown={onSeekPointerDown}
            onPointerMove={onSeekPointerMove}
            onPointerUp={onSeekPointerUp}
            onPointerCancel={onSeekPointerUp}
            onKeyDown={onSeekKeyDown}
            className={`relative flex items-center py-2.5 ${seekAriaLabel ? 'cursor-pointer touch-none' : ''}`}
          >
            <div className="relative h-[3px] w-full rounded-full bg-[#1B080B]/90 shadow-[inset_0_1px_1px_rgba(0,0,0,0.6)]">
              <div
                className="h-full rounded-full bg-[#E5C98D]"
                style={{ width: `${clampedPct.toFixed(2)}%` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E5C98D] shadow-[0_0_8px_rgba(229,201,141,0.75)]"
                style={{ left: `${clampedPct.toFixed(2)}%` }}
              />
            </div>
          </div>

          <div className="bday-serif flex items-center justify-between text-[clamp(9.5px,2.4cqw,12px)] tracking-[0.04em] text-[#D7BD91]/90">
            <span>{formattedCurrent}</span>
            <span>{formattedTotal}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
