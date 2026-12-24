'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  formatMediaTime,
  type BirthdayPlaylistAudioState,
} from '@/components/birthday/useBirthdayAudio';

/**
 * Burgundy Floral Vintage Player
 * - Full-viewport native <dialog> (9:16 portrait stage centered on #130407 desktop backdrop).
 * - Lazy-loads responsive clean-plate WebP artwork (736x1308 / 1472x2616) ONLY on first open.
 * - Close via Esc, tap outside glass panel, swipe down, or visually-hidden focusable Close button.
 * - Empty dark burgundy display window (no vinyl, album art, text, or logos).
 * - Single shared audio state synced with the rest of the letter; playback continues on close.
 */
export function BurgundyVintagePlayer({
  open,
  onClose,
  audio,
}: {
  open: boolean;
  onClose: () => void;
  audio: BirthdayPlaylistAudioState;
}) {
  const t = useTranslations('birthday');
  const titleId = useId();

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const trackRailRef = useRef<HTMLDivElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const draggingSeekRef = useRef(false);

  const [hasEverOpened, setHasEverOpened] = useState(false);
  const [dragPercent, setDragPercent] = useState<number | null>(null);

  useEffect(() => {
    if (open) {
      setHasEverOpened(true);
      audio.ensureMetadataLoaded();
    }
  }, [audio, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const isOutsidePanel = useCallback((clientX: number, clientY: number) => {
    const panel = panelRef.current;
    if (!panel) return false;
    const r = panel.getBoundingClientRect();
    return clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom;
  }, []);

  const handleDialogPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    pressedOutsideRef.current = isOutsidePanel(e.clientX, e.clientY);
  };

  const handleDialogPointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (draggingSeekRef.current) {
      pressedOutsideRef.current = false;
      return;
    }
    if (pressedOutsideRef.current && isOutsidePanel(e.clientX, e.clientY)) {
      dialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (draggingSeekRef.current) return;
    const touch = e.touches[0];
    if (!touch) return;
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (draggingSeekRef.current || !swipeStartRef.current) return;
    const touch = e.changedTouches[0];
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    if (!touch) return;
    const dy = touch.clientY - start.y;
    const dx = touch.clientX - start.x;
    if (dy >= 72 && Math.abs(dy) > Math.abs(dx) * 1.25) {
      dialogRef.current?.close();
    }
  };

  const ratioFromClientX = useCallback((clientX: number): number => {
    const rail = trackRailRef.current;
    if (!rail) return 0;
    const rect = rail.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handleSeekPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    draggingSeekRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    const ratio = ratioFromClientX(e.clientX);
    setDragPercent(ratio);
    if (audio.duration > 0) {
      audio.seekTo(ratio * audio.duration);
    }
  };

  const handleSeekPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSeekRef.current) return;
    e.stopPropagation();
    const ratio = ratioFromClientX(e.clientX);
    setDragPercent(ratio);
    if (audio.duration > 0) {
      audio.seekTo(ratio * audio.duration);
    }
  };

  const handleSeekPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingSeekRef.current) return;
    e.stopPropagation();
    const ratio = ratioFromClientX(e.clientX);
    if (audio.duration > 0) {
      audio.seekTo(ratio * audio.duration);
    }
    draggingSeekRef.current = false;
    setDragPercent(null);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleSeekKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const dur = audio.duration;
    if (dur <= 0) return;
    const step = 5;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      audio.seekTo(audio.currentTime + step);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      audio.seekTo(audio.currentTime - step);
    } else if (e.key === 'Home') {
      e.preventDefault();
      audio.seekTo(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      audio.seekTo(dur);
    }
  };

  const isMultiTrack = audio.tracks.length >= 2;
  const progressRatio =
    dragPercent !== null
      ? dragPercent
      : audio.duration > 0
        ? Math.max(0, Math.min(1, audio.currentTime / audio.duration))
        : 0;
  const displayTime =
    dragPercent !== null && audio.duration > 0
      ? dragPercent * audio.duration
      : audio.currentTime;
  const currentTimeText = formatMediaTime(displayTime);
  const durationText = formatMediaTime(audio.duration);
  const activeTrackTitle = audio.currentTrack ? t(audio.currentTrack.labelKey) : '';

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-testid="vintage-music-player-dialog"
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="bday-vintage-dialog"
    >
      {/* Visually hidden keyboard-focusable Close button (no visible close icon in reference) */}
      <button
        type="button"
        onClick={() => dialogRef.current?.close()}
        data-testid="vintage-player-hidden-close"
        className="bday-sr-focusable"
      >
        {t('playerClose')}
      </button>

      {/* Screen-reader-only live announcement of current track title (never visually shown) */}
      <div className="sr-only" aria-live="polite" data-testid="vintage-player-sr-track">
        {activeTrackTitle
          ? t('playerTrackAnnounce', {
              title: activeTrackTitle,
              index: audio.currentIndex + 1,
              total: audio.tracks.length,
            })
          : ''}
      </div>

      {/* 9:16 portrait stage centered on dark burgundy-black desktop backdrop */}
      <div
        className="bday-vintage-stage"
        data-testid="vintage-player-stage"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Clean-plate oil-painting roses & peonies — lazy-loaded ONLY once player is opened */}
        {hasEverOpened && (
          <img
            src="/assets/birthday/player/floral-clean-736.webp"
            srcSet="/assets/birthday/player/floral-clean-736.webp 736w, /assets/birthday/player/floral-clean-1472.webp 1472w"
            sizes="(max-width: 768px) 100vw, 736px"
            alt=""
            decoding="async"
            draggable={false}
            data-testid="vintage-player-clean-plate"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
          />
        )}

        {/* Code-drawn Burgundy Glass Player Panel aligned over the painted panel region */}
        <div
          ref={panelRef}
          data-testid="vintage-player-panel"
          className="bday-vintage-panel"
        >
          {/* Delicate engraved antique-gold corner filigree accents */}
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

          {/* Top symmetrical botanical ornament + localized uppercase NOW PLAYING */}
          <div className="relative z-10 flex flex-col items-center pt-[1.4cqw]">
            <svg
              viewBox="0 0 112 16"
              fill="none"
              aria-hidden="true"
              className="mb-[1.1cqw] h-[2.8cqw] w-[26cqw] min-h-[9px] max-h-[15px]"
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

            <h1 id={titleId} data-testid="vintage-player-title" className="bday-vintage-title">
              {t('playerNowPlaying')}
            </h1>
          </div>

          {/* Empty Display Window (strictly empty — no vinyl, album art, text, or logos) */}
          <div
            aria-hidden="true"
            data-testid="vintage-player-display-window"
            className="bday-vintage-window"
          />

          {/* Thin antique-gold hairline divider */}
          <div aria-hidden="true" className="bday-vintage-divider" />

          {/* Single-line Controls: SHUFFLE, PREVIOUS, PLAY/PAUSE, NEXT, FAVORITE */}
          <div className="relative z-10 flex w-full items-center justify-between px-[1.5cqw]">
            {/* SHUFFLE */}
            <button
              type="button"
              disabled={!isMultiTrack}
              aria-label={t('playerShuffle')}
              aria-pressed={isMultiTrack ? audio.shuffle : undefined}
              onClick={audio.toggleShuffle}
              data-testid="vintage-player-shuffle"
              data-active={audio.shuffle ? 'true' : 'false'}
              className={`bday-vintage-icon-btn ${
                !isMultiTrack
                  ? 'cursor-default opacity-35'
                  : audio.shuffle
                    ? 'text-[#F5E1B8]'
                    : 'opacity-85'
              }`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[4.6cqw] w-[4.6cqw] min-h-[15px] min-w-[15px] max-h-[21px] max-w-[21px]"
              >
                <polyline points="16 3 21 3 21 8" />
                <line x1="4" y1="20" x2="21" y2="3" />
                <polyline points="21 16 21 21 16 21" />
                <line x1="15" y1="15" x2="21" y2="21" />
                <line x1="4" y1="4" x2="9" y2="9" />
              </svg>
              {isMultiTrack && audio.shuffle && (
                <span
                  aria-hidden="true"
                  data-testid="vintage-player-shuffle-dot"
                  className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#F5E1B8]"
                />
              )}
            </button>

            {/* PREVIOUS */}
            <button
              type="button"
              aria-label={t('playerPrevious')}
              onClick={() => void audio.prevTrack()}
              data-testid="vintage-player-prev"
              className={`bday-vintage-icon-btn ${isMultiTrack ? 'opacity-90' : 'opacity-45'}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[4.6cqw] w-[4.6cqw] min-h-[15px] min-w-[15px] max-h-[21px] max-w-[21px]"
              >
                <line x1="6" y1="5" x2="6" y2="19" />
                <polygon points="18 5 9 12 18 19 18 5" fill="currentColor" stroke="none" />
              </svg>
            </button>

            {/* CENTRAL PLAY / PAUSE */}
            <button
              type="button"
              aria-label={audio.isPlaying ? t('vinylPauseLabel') : t('vinylPlayLabel')}
              onClick={() => void audio.togglePlay()}
              data-testid="vintage-player-play"
              data-playing={audio.isPlaying ? 'true' : 'false'}
              className="bday-vintage-play-btn"
            >
              {audio.isPlaying ? (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="h-[5.4cqw] w-[5.4cqw] min-h-[17px] min-w-[17px] max-h-[24px] max-w-[24px]"
                >
                  <rect x="6.5" y="5" width="3.8" height="14" rx="1" />
                  <rect x="13.7" y="5" width="3.8" height="14" rx="1" />
                </svg>
              ) : (
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                  className="ml-0.5 h-[5.4cqw] w-[5.4cqw] min-h-[17px] min-w-[17px] max-h-[24px] max-w-[24px]"
                >
                  <path d="M7.5 4.8L19.5 12L7.5 19.2V4.8Z" />
                </svg>
              )}
            </button>

            {/* NEXT */}
            <button
              type="button"
              aria-label={t('playerNext')}
              onClick={() => void audio.nextTrack()}
              data-testid="vintage-player-next"
              className={`bday-vintage-icon-btn ${isMultiTrack ? 'opacity-90' : 'opacity-45'}`}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[4.6cqw] w-[4.6cqw] min-h-[15px] min-w-[15px] max-h-[21px] max-w-[21px]"
              >
                <polygon points="6 5 15 12 6 19 6 5" fill="currentColor" stroke="none" />
                <line x1="18" y1="5" x2="18" y2="19" />
              </svg>
            </button>

            {/* FAVORITE */}
            <button
              type="button"
              aria-label={audio.isFavorite ? t('playerUnfavorite') : t('playerFavorite')}
              aria-pressed={audio.isFavorite}
              onClick={audio.toggleFavorite}
              data-testid="vintage-player-favorite"
              data-favorited={audio.isFavorite ? 'true' : 'false'}
              className="bday-vintage-icon-btn opacity-90"
            >
              <svg
                viewBox="0 0 24 24"
                fill={audio.isFavorite ? '#C84B59' : 'none'}
                stroke={audio.isFavorite ? '#E5C98D' : 'currentColor'}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
                className="h-[4.6cqw] w-[4.6cqw] min-h-[15px] min-w-[15px] max-h-[21px] max-w-[21px]"
              >
                <path d="M12 20.4C11.6 20.1 4 14.4 4 8.9C4 6 6.2 4 8.8 4C10.5 4 11.5 4.9 12 5.9C12.5 4.9 13.5 4 15.2 4C17.8 4 20 6 20 8.9C20 14.4 12.4 20.1 12 20.4Z" />
              </svg>
            </button>
          </div>

          {/* Seekable Progress Track + Real Timestamps (m:ss) */}
          <div className="relative z-10 mx-auto mt-[3.2cqw] w-[86%]">
            <div
              ref={trackRailRef}
              role="slider"
              tabIndex={0}
              aria-label={t('playerSeek')}
              aria-valuemin={0}
              aria-valuemax={Math.max(0, Math.round(audio.duration))}
              aria-valuenow={Math.round(displayTime)}
              aria-valuetext={`${currentTimeText} / ${durationText}`}
              data-testid="vintage-player-seek"
              onPointerDown={handleSeekPointerDown}
              onPointerMove={handleSeekPointerMove}
              onPointerUp={handleSeekPointerUp}
              onKeyDown={handleSeekKeyDown}
              className="relative flex cursor-pointer items-center py-2.5 touch-none"
            >
              <div className="relative h-[3px] w-full rounded-full bg-[#1B080B]/90 shadow-[inset_0_1px_1px_rgba(0,0,0,0.6)]">
                <div
                  className="h-full rounded-full bg-[#E5C98D]"
                  style={{ width: `${(progressRatio * 100).toFixed(2)}%` }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 h-[9px] w-[9px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#E5C98D] shadow-[0_0_8px_rgba(229,201,141,0.75)]"
                  style={{ left: `${(progressRatio * 100).toFixed(2)}%` }}
                />
              </div>
            </div>

            <div className="bday-serif flex items-center justify-between text-[clamp(9.5px,2.4cqw,12px)] tracking-[0.04em] text-[#D7BD91]/90">
              <span data-testid="vintage-player-time-current">{currentTimeText}</span>
              <span data-testid="vintage-player-time-duration">{durationText}</span>
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
