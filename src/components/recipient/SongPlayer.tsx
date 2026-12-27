'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { useTranslations } from 'next-intl';
import { isSafeHttpsUrl, type CreationConfig } from '@/lib/validation/creation';
import dynamic from 'next/dynamic';
import {
  calculateKeyboardSeek,
  calculateSeekTimeFromPointer,
  formatAudioTime,
  resolveSongTitle,
} from '@/lib/audio/player-helpers';

const FloralVintagePlayerCard = dynamic(
  () =>
    import('@/components/birthday/FloralVintagePlayerCard').then(
      (m) => m.FloralVintagePlayerCard,
    ),
  { ssr: false },
);

export interface SongPlayerHandle {
  tryPlayFromGesture: () => Promise<void>;
}

interface SongPlayerProps {
  music: CreationConfig['music'];
  /** Disable floating mini player (e.g. inside compact cards) */
  allowFloating?: boolean;
}

export const SongPlayer = forwardRef<SongPlayerHandle, SongPlayerProps>(
  function SongPlayer({ music, allowFloating = true }, ref) {
    const t = useTranslations('musicPlayer');

    const audioRef = useRef<HTMLAudioElement | null>(null);
    const cardRef = useRef<HTMLDivElement | null>(null);
    const trackRef = useRef<HTMLDivElement | null>(null);

    const [isPlaying, setIsPlaying] = useState(false);
    const [hasStarted, setHasStarted] = useState(false);
    const [hasError, setHasError] = useState(false);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(0);
    const [cardVisible, setCardVisible] = useState(true);
    const [isSeeking, setIsSeeking] = useState(false);
    const [isFavorite, setIsFavorite] = useState(false);

    const hasUploadedSong = music.type === 'uploaded' && Boolean(music.mediaId);
    const audioSrc = hasUploadedSong ? `/api/v1/media/${music.mediaId}` : null;

    // Reset state if song source changes
    useEffect(() => {
      setIsPlaying(false);
      setHasStarted(false);
      setHasError(false);
      setCurrentTime(0);
      setDuration(0);
    }, [audioSrc]);

    // IntersectionObserver so floating mini player is hidden while main card is visible
    useEffect(() => {
      if (!allowFloating || !cardRef.current || typeof IntersectionObserver === 'undefined') {
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            setCardVisible(entry.isIntersecting);
          }
        },
        { threshold: 0.15 },
      );
      observer.observe(cardRef.current);
      return () => observer.disconnect();
    }, [allowFloating, audioSrc]);

    const tryPlayFromGesture = useCallback(async () => {
      const audio = audioRef.current;
      if (!audio || hasError) return;
      try {
        await audio.play();
        setIsPlaying(true);
        setHasStarted(true);
      } catch {
        // Browser blocked playback — fall back quietly to "Tap to play"
        setIsPlaying(false);
      }
    }, [hasError]);

    useImperativeHandle(
      ref,
      () => ({
        tryPlayFromGesture,
      }),
      [tryPlayFromGesture],
    );

    const togglePlay = useCallback(async () => {
      const audio = audioRef.current;
      if (!audio || hasError) return;
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        await tryPlayFromGesture();
      }
    }, [hasError, isPlaying, tryPlayFromGesture]);

    const applySeek = useCallback((nextTime: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      audio.currentTime = nextTime;
      setCurrentTime(nextTime);
    }, []);

    const seekFromClientX = useCallback(
      (clientX: number) => {
        const track = trackRef.current;
        if (!track || duration <= 0) return;
        const rect = track.getBoundingClientRect();
        const nextTime = calculateSeekTimeFromPointer(
          clientX,
          rect.left,
          rect.width,
          duration,
        );
        applySeek(nextTime);
      },
      [applySeek, duration],
    );

    const handleTrackPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
      if (duration <= 0) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      setIsSeeking(true);
      seekFromClientX(e.clientX);
    };

    const handleTrackPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isSeeking) return;
      seekFromClientX(e.clientX);
    };

    const handleTrackPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
      if (!isSeeking) return;
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
      setIsSeeking(false);
    };

    const handleTrackKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
      const next = calculateKeyboardSeek(e.key, currentTime, duration, 5);
      if (next === null) return;
      e.preventDefault();
      applySeek(next);
    };

    // If the letter has no uploaded song, render external link pill only if externalUrl is a safe https: URL, else nothing
    if (!hasUploadedSong) {
      if (music.type === 'external' && music.externalUrl && isSafeHttpsUrl(music.externalUrl)) {
        return (
          <div className="mx-auto mt-6 flex justify-center">
            <a
              href={music.externalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-[#C9A96E]/40 bg-[#1B2438] px-4 py-2 text-xs text-[#F4ECDD] shadow-sm hover:opacity-90"
            >
              <span aria-hidden="true">♪</span>
              <span>{t('openExternal')}</span>
            </a>
          </div>
        );
      }
      return null;
    }

    const displayTitle = resolveSongTitle(music.title, music.fileName, t('defaultTitle'));
    const displayArtist = music.artist?.trim() || null;
    const progressPercent = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
    const formattedCurrent = formatAudioTime(currentTime);
    const formattedTotal = formatAudioTime(duration);
    const showFloating = allowFloating && hasStarted && !cardVisible && !hasError;

    return (
      <>
        {/* Single shared audio element for the whole page */}
        <audio
          ref={audioRef}
          src={audioSrc ?? undefined}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            setDuration(Number.isFinite(d) ? d : 0);
          }}
          onTimeUpdate={(e) => {
            if (!isSeeking) {
              setCurrentTime(e.currentTarget.currentTime);
            }
          }}
          onEnded={() => {
            setIsPlaying(false);
            if (audioRef.current) {
              audioRef.current.currentTime = 0;
            }
            setCurrentTime(0);
          }}
          onError={() => {
            setIsPlaying(false);
            setHasError(true);
          }}
        />

        {/* Main Song Player Card — Burgundy Floral Vintage Player */}
        <section
          ref={cardRef}
          aria-label={t('cardLabel')}
          className="mx-auto mt-8 flex w-full justify-center"
        >
          <FloralVintagePlayerCard
            isPlaying={isPlaying}
            formattedCurrent={formattedCurrent}
            formattedTotal={formattedTotal}
            progressPercent={progressPercent}
            srTitle={displayArtist ? `${displayTitle} — ${displayArtist}` : displayTitle}
            errorMessage={hasError ? t('loadError') : null}
            onTogglePlay={() => void togglePlay()}
            playAriaLabel={isPlaying ? t('pauseLabel') : t('playLabel')}
            seekRef={trackRef}
            duration={duration}
            currentTime={currentTime}
            seekAriaLabel={t('seekLabel')}
            seekValueText={t('seekValueText', {
              current: formattedCurrent,
              total: formattedTotal,
            })}
            onSeekPointerDown={handleTrackPointerDown}
            onSeekPointerMove={handleTrackPointerMove}
            onSeekPointerUp={handleTrackPointerUp}
            onSeekKeyDown={handleTrackKeyDown}
            onRestart={() => applySeek(0)}
            isFavorite={isFavorite}
            onToggleFavorite={() => setIsFavorite((prev) => !prev)}
          />
        </section>

        {/* Floating Mini Player Pill (appears after start & only when main card is off-screen) */}
        {showFloating && (
          <div
            role="region"
            aria-label={t('miniPlayerLabel')}
            className="fixed right-4 z-40 flex items-center gap-2.5 rounded-full border border-[#C9A96E]/35 bg-[#1B2438] py-1.5 pl-1.5 pr-4 text-[#F4ECDD] shadow-[0_12px_30px_rgba(16,23,40,0.4)]"
            style={{ bottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <button
              type="button"
              onClick={() => void togglePlay()}
              aria-label={isPlaying ? t('pauseLabel') : t('playLabel')}
              className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#C9A96E] text-[#1B2438] active:scale-95 cursor-pointer"
            >
              {isPlaying ? (
                <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <rect x="4" y="3" width="4" height="14" rx="1" />
                  <rect x="12" y="3" width="4" height="14" rx="1" />
                </svg>
              ) : (
                <svg width="12" height="12" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                  <path d="M5 3.5L16.5 10L5 16.5V3.5Z" />
                </svg>
              )}
            </button>
            <span className="max-w-[140px] truncate text-xs font-medium">{displayTitle}</span>
          </div>
        )}
      </>
    );
  },
);
