'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import '@/styles/fonts-specialty.css';
import './SaveTheDate.css';
import { ViralCreateCta } from '@/components/recipient/ViralCreateCta';
import { ART, SCROLL_STAGE_H } from './timeline';
import { useFrame } from './useFrame';
import { CoverScene, EnvelopeScrollScene, MailingDetailsScene } from './Scenes';
import type { SaveTheDateData } from './types';

export type SaveTheDateScene = 'cover' | 'envelope' | 'mailing';

export interface SaveTheDateExperienceProps {
  data: SaveTheDateData;
  /** Published share slug enabling live submission to /api/v1/public/letters/[slug]/rsvp */
  shareSlug?: string;
  /** Optional starting scene (defaults to 'cover'; e.g. 'envelope' for live editor preview). */
  initialScene?: SaveTheDateScene;
  /** Increment to replay animation from Cover. */
  replaySignal?: number;
  /** Optional deterministic frame override for pixel-overlay QA / MP4 export. */
  fixedFrame?: number;
  /** Optional fixed timestamp for deterministic countdown screenshots. */
  fixedNowMs?: number;
  /** Hide viral CTA footer when embedded inside compact creator sidebar. */
  compact?: boolean;
  /** Render full 720px artboard width (for 1:1 QA overlay comparison against video). */
  fullArtboard?: boolean;
}

export function SaveTheDateExperience({
  data,
  shareSlug,
  initialScene = 'cover',
  replaySignal = 0,
  fixedFrame,
  fixedNowMs,
  compact = false,
  fullArtboard = false,
}: SaveTheDateExperienceProps) {
  const [scene, setScene] = useState<SaveTheDateScene>(initialScene);
  const [fading, setFading] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const frameRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [scale, setScale] = useState(430 / ART.w);

  const f = useFrame(`${scene}-${replaySignal}`, fixedFrame);

  useEffect(() => {
    setScene(initialScene);
  }, [initialScene]);

  useEffect(() => {
    if (replaySignal > 0) {
      setScene('cover');
    }
  }, [replaySignal]);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    const update = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setScale(w / ART.w);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Pause music cleanly if tab becomes hidden
  useEffect(() => {
    const onVis = () => {
      if (document.hidden && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  const startMusicOnTap = useCallback(() => {
    if (!data.music || !audioRef.current) return;
    audioRef.current
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {});
  }, [data.music]);

  const toggleMusic = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch(() => {});
    } else {
      audio.pause();
    }
  };

  // Cover -> Envelope: crisp cut (matches reference video)
  const handleOpenCover = () => {
    startMusicOnTap();
    setScene('envelope');
    if (typeof window !== 'undefined' && !compact) {
      window.scrollTo({ top: 0 });
    }
  };

  // Envelope -> Mailing Details: crisp cut (matches frame 316)
  const handleOpenMailing = () => {
    setScene('mailing');
    if (typeof window !== 'undefined' && !compact) {
      window.scrollTo({ top: 0 });
    }
  };

  // Mailing Details -> Envelope: short fade back to envelope (NOT cover)
  const handleBackToEnvelope = () => {
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setScene('envelope');
      if (typeof window !== 'undefined' && !compact) window.scrollTo({ top: 0 });
      return;
    }
    setFading(true);
    window.setTimeout(() => {
      setScene('envelope');
      setFading(false);
      if (typeof window !== 'undefined' && !compact) window.scrollTo({ top: 0 });
    }, 180);
  };

  const handleBackToCover = () => {
    setScene('cover');
    if (typeof window !== 'undefined' && !compact) {
      window.scrollTo({ top: 0 });
    }
  };

  const stageHeight = scene === 'envelope' ? SCROLL_STAGE_H : ART.h;

  return (
    <div className="std-root" data-testid="save-the-date-root" data-scene={scene}>
      {data.music && (
        <>
          <audio
            ref={audioRef}
            src={data.music}
            loop
            preload="metadata"
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
          />
          {scene !== 'cover' && !compact && (
            <button
              type="button"
              onClick={toggleMusic}
              className="std-music-pill"
              aria-pressed={isPlaying}
              aria-label={isPlaying ? data.texts.musicMuteLabel : data.texts.musicUnmuteLabel}
            >
              {isPlaying ? '❚❚' : '▶'} {isPlaying ? data.texts.musicMuteLabel : data.texts.musicUnmuteLabel}
            </button>
          )}
        </>
      )}

      <div
        ref={frameRef}
        className={`std-frame ${fullArtboard ? 'std-frame--qa720' : ''}`}
        style={{ height: Math.ceil(stageHeight * scale) }}
      >
        <div
          className={`std-stage ${fading ? 'std-stage--fading' : ''}`}
          style={{
            height: stageHeight,
            transform: `scale(${scale})`,
          }}
        >
          {scene === 'cover' && (
            <>
              <CoverScene data={data} f={f} />
              <button
                type="button"
                className="std-hit"
                onClick={handleOpenCover}
                aria-label={data.texts.tap}
              />
            </>
          )}

          {scene === 'envelope' && (
            <EnvelopeScrollScene
              data={data}
              f={f}
              onOpenMailing={handleOpenMailing}
              onBackToCover={handleBackToCover}
              fixedNowMs={fixedNowMs}
            />
          )}

          {scene === 'mailing' && (
            <MailingDetailsScene
              data={data}
              f={f}
              shareSlug={shareSlug}
              onBackToEnvelope={handleBackToEnvelope}
            />
          )}
        </div>
      </div>

      {!compact && scene === 'envelope' && (
        <div className="mx-auto max-w-[430px] px-4 pb-10 pt-2">
          <ViralCreateCta variant="dark" />
        </div>
      )}
    </div>
  );
}
