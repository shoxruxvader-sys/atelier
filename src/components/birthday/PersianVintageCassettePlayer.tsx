'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { BirthdayPlaylistAudioState } from '@/components/birthday/useBirthdayAudio';

/**
 * Pure full-bleed 9:16 Dark Persian Vintage Cassette Stage
 * - Authentic dark crimson Persian carpet + centered transparent smoky-black cassette.
 * - Zero modern UI buttons, zero visible text overlays, zero carpet/camera movement.
 * - Subtle analog film grain + gentle warm light breathing (opt-in under reduced-motion: no-preference).
 * - Two translucent inner reel hubs rotate ONLY while real HTML <audio> is playing.
 * - Invisible tactile hit zones on the cassette body (Play/Pause) and left/right reels (Prev/Next),
 *   keyboard-operable with antique-gold focus rings visible on :focus-visible.
 */
export function PersianCassetteStage({
  audio,
  reducedMotion,
  loadArtwork = true,
  cassetteRef,
  onTouchStart,
  onTouchEnd,
}: {
  audio: BirthdayPlaylistAudioState;
  reducedMotion: boolean;
  loadArtwork?: boolean;
  cassetteRef?: React.RefObject<HTMLDivElement | null>;
  onTouchStart?: (e: React.TouchEvent<HTMLDivElement>) => void;
  onTouchEnd?: (e: React.TouchEvent<HTMLDivElement>) => void;
}) {
  const t = useTranslations('birthday');
  const activeTrackTitle = audio.currentTrack ? t(audio.currentTrack.labelKey) : '';
  const isMultiTrack = audio.tracks.length >= 2;
  const spinReels = audio.isPlaying && !reducedMotion;

  return (
    <div
      className="bday-vintage-stage bday-cassette-stage"
      data-testid="persian-cassette-stage"
      data-playing={audio.isPlaying ? 'true' : 'false'}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      {/* Screen-reader live region announcing playback & track (never visually rendered) */}
      <div className="sr-only" aria-live="polite" data-testid="cassette-sr-status">
        {activeTrackTitle
          ? `${audio.isPlaying ? t('vinylPlayingBadge') : t('vinylPauseLabel')} — ${t(
              'playerTrackAnnounce',
              {
                title: activeTrackTitle,
                index: audio.currentIndex + 1,
                total: audio.tracks.length,
              },
            )}`
          : ''}
      </div>

      {/* Antique Dark Persian Carpet + Centered Transparent Smoky Cassette Artwork */}
      {loadArtwork && (
        <img
          src="/assets/birthday/cassette/persian-cassette-720.webp"
          srcSet="/assets/birthday/cassette/persian-cassette-720.webp 720w, /assets/birthday/cassette/persian-cassette-1440.webp 1440w"
          sizes="(max-width: 768px) 100vw, 720px"
          alt=""
          decoding="async"
          draggable={false}
          data-testid="persian-cassette-artwork"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        />
      )}

      {/* Subtle cinematic upper-left light breathing (static position, opacity only) */}
      <div aria-hidden="true" className="bday-cassette-light pointer-events-none absolute inset-0" />

      {/* Subtle analog film grain texture (low opacity, no carpet motion) */}
      <div aria-hidden="true" className="bday-cassette-grain pointer-events-none absolute inset-0" />

      {/* Left & Right Mechanical Reel Hub Teeth Overlays — aligned to measured pixel centers */}
      <div
        aria-hidden="true"
        data-testid="cassette-reel-left"
        data-spinning={spinReels ? 'true' : 'false'}
        className={`bday-cassette-reel ${spinReels ? 'bday-cassette-reel-spinning' : ''}`}
        style={{ left: '36.2%', top: '51.5%' }}
      >
        <CassetteReelSpokes />
      </div>

      <div
        aria-hidden="true"
        data-testid="cassette-reel-right"
        data-spinning={spinReels ? 'true' : 'false'}
        className={`bday-cassette-reel ${spinReels ? 'bday-cassette-reel-spinning' : ''}`}
        style={{ left: '62.5%', top: '51.5%' }}
      >
        <CassetteReelSpokes />
      </div>

      {/* Physical Cassette Interaction Region (completely transparent until keyboard focus) */}
      <div
        ref={cassetteRef}
        className="absolute"
        style={{
          left: '21.5%',
          top: '41.8%',
          width: '58%',
          height: '22%',
        }}
      >
        {/* Main cassette tap zone: Play / Pause */}
        <button
          type="button"
          onClick={() => void audio.togglePlay()}
          aria-label={audio.isPlaying ? t('cassettePauseZone') : t('cassettePlayZone')}
          aria-pressed={audio.isPlaying}
          data-testid="cassette-play-zone"
          className="bday-cassette-zone absolute inset-0 h-full w-full rounded-[2cqw]"
        />

        {/* Left reel tap zone: Previous track (or restart if >3s) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            void audio.prevTrack();
          }}
          aria-label={t('playerPrevious')}
          data-testid="cassette-prev-zone"
          className="bday-cassette-zone absolute rounded-full"
          style={{
            left: '25.3%',
            top: '44.1%',
            width: '21%',
            height: '49%',
            transform: 'translate(-50%, -50%)',
          }}
        />

        {/* Right reel tap zone: Next track */}
        <button
          type="button"
          disabled={!isMultiTrack && !audio.hasMusic}
          onClick={(e) => {
            e.stopPropagation();
            void audio.nextTrack();
          }}
          aria-label={t('playerNext')}
          data-testid="cassette-next-zone"
          className="bday-cassette-zone absolute rounded-full"
          style={{
            left: '70.7%',
            top: '44.1%',
            width: '21%',
            height: '49%',
            transform: 'translate(-50%, -50%)',
          }}
        />
      </div>
    </div>
  );
}

/**
 * Ultra-subtle translucent mechanical hub teeth so rotation is authentically visible
 * through the smoky plastic reel windows without obscuring the photorealistic cassette.
 */
function CassetteReelSpokes() {
  return (
    <svg viewBox="0 0 64 64" fill="none" className="h-full w-full">
      <circle cx="32" cy="32" r="24" stroke="rgba(196, 175, 137, 0.22)" strokeWidth="1" strokeDasharray="5 7" />
      <circle cx="32" cy="32" r="14.5" stroke="rgba(220, 206, 180, 0.26)" strokeWidth="1.2" />
      {[0, 60, 120, 180, 240, 300].map((deg) => (
        <rect
          key={deg}
          x="30.8"
          y="16.5"
          width="2.4"
          height="5.2"
          rx="0.8"
          fill="rgba(218, 204, 180, 0.34)"
          transform={`rotate(${deg} 32 32)`}
        />
      ))}
    </svg>
  );
}

/**
 * Full-viewport native <dialog> modal version of the Dark Persian Vintage Cassette Player
 * (selectable as an optional atmosphere alongside the default Burgundy Floral Vintage Player).
 */
export function PersianVintageCassettePlayer({
  open,
  onClose,
  audio,
  reducedMotion,
}: {
  open: boolean;
  onClose: () => void;
  audio: BirthdayPlaylistAudioState;
  reducedMotion: boolean;
}) {
  const t = useTranslations('birthday');
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const cassetteRef = useRef<HTMLDivElement | null>(null);
  const pressedOutsideRef = useRef(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [hasEverOpened, setHasEverOpened] = useState(false);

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

  const isOutsideCassette = useCallback((clientX: number, clientY: number) => {
    const box = cassetteRef.current;
    if (!box) return false;
    const r = box.getBoundingClientRect();
    return clientX < r.left || clientX > r.right || clientY < r.top || clientY > r.bottom;
  }, []);

  const handleDialogPointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    pressedOutsideRef.current = isOutsideCassette(e.clientX, e.clientY);
  };

  const handleDialogPointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    if (pressedOutsideRef.current && isOutsideCassette(e.clientX, e.clientY)) {
      dialogRef.current?.close();
    }
    pressedOutsideRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    swipeStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;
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

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-testid="persian-cassette-dialog"
      onPointerDown={handleDialogPointerDown}
      onPointerUp={handleDialogPointerUp}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="bday-vintage-dialog bday-cassette-dialog"
    >
      <h1 id={titleId} className="sr-only">
        {t('playerStyleCassette')}
      </h1>

      {/* Visually hidden keyboard-focusable Close button (zero visible UI over the carpet) */}
      <button
        type="button"
        onClick={() => dialogRef.current?.close()}
        data-testid="cassette-player-hidden-close"
        className="bday-sr-focusable"
      >
        {t('playerClose')}
      </button>

      <PersianCassetteStage
        audio={audio}
        reducedMotion={reducedMotion}
        loadArtwork={hasEverOpened}
        cassetteRef={cassetteRef}
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      />
    </dialog>
  );
}
