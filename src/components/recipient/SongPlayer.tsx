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
import {
  calculateKeyboardSeek,
  calculateSeekTimeFromPointer,
  formatAudioTime,
  resolveSongTitle,
} from '@/lib/audio/player-helpers';

const BAR_COUNT = 20;
const FLAT_BARS = Array.from({ length: BAR_COUNT }, () => 6);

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
    const [bars, setBars] = useState<number[]>(FLAT_BARS);
    const [cardVisible, setCardVisible] = useState(true);
    const [isSeeking, setIsSeeking] = useState(false);
    const [reducedMotion, setReducedMotion] = useState(false);

    const hasUploadedSong = music.type === 'uploaded' && Boolean(music.mediaId);
    const audioSrc = hasUploadedSong ? `/api/v1/media/${music.mediaId}` : null;

    // Reset state if song source changes
    useEffect(() => {
      setIsPlaying(false);
      setHasStarted(false);
      setHasError(false);
      setCurrentTime(0);
      setDuration(0);
      setBars(FLAT_BARS);
    }, [audioSrc]);

    // Detect prefers-reduced-motion
    useEffect(() => {
      if (typeof window === 'undefined' || !window.matchMedia) return;
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      setReducedMotion(mq.matches);
      const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }, []);

    // Decorative 20-bar visualizer (160ms interval while playing, flat when paused or reduced-motion)
    useEffect(() => {
      if (!isPlaying || reducedMotion) {
        setBars(FLAT_BARS);
        return;
      }
      const tick = () => {
        setBars(
          Array.from({ length: BAR_COUNT }, () => Math.floor(6 + Math.random() * 21)),
        );
      };
      tick();
      const id = window.setInterval(tick, 160);
      return () => window.clearInterval(id);
    }, [isPlaying, reducedMotion]);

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

        {/* Main Song Player Card — Vinyl Record Collage Sticker */}
        <section
          ref={cardRef}
          aria-label={t('cardLabel')}
          className="mx-auto mt-8 w-full max-w-[380px] md:max-w-[460px] rounded-[28px] border-2 border-[#f1e6d6]/75 bg-[#5a0f1f] px-[26px] py-[30px] text-[#f1e6d6] shadow-[0_18px_45px_rgba(32,4,12,0.42)]"
        >
          {hasError ? (
            <p className="text-center text-sm text-[#f1e6d6]/85">{t('loadError')}</p>
          ) : (
            <div className="flex flex-col items-center text-center">
              {/* Round Spinning Vinyl Record (slow while idle, faster when playing) */}
              <div
                aria-hidden="true"
                className="relative flex h-[144px] w-[144px] items-center justify-center rounded-full shadow-[0_12px_30px_rgba(0,0,0,0.48)] ring-2 ring-[#b79a62]/55"
              >
                <div
                  className={`absolute inset-0 rounded-full ${
                    reducedMotion
                      ? ''
                      : isPlaying
                        ? 'atelier-vinyl-playing'
                        : 'atelier-vinyl-idle'
                  }`}
                  style={{
                    background:
                      'repeating-radial-gradient(circle at center, #181416 0px, #181416 2px, #2a2125 3px, #141012 5px)',
                  }}
                >
                  {/* Specular vinyl sheen */}
                  <div
                    className="absolute inset-0 rounded-full"
                    style={{
                      background:
                        'conic-gradient(from 25deg, transparent 0deg, rgba(255,255,255,0.14) 35deg, transparent 75deg, transparent 180deg, rgba(255,255,255,0.12) 220deg, transparent 265deg)',
                    }}
                  />
                  {/* Center crimson/olive label */}
                  <div className="absolute inset-[31%] flex items-center justify-center rounded-full border border-[#b79a62] bg-[#6f7a3a] shadow-inner">
                    <div className="h-[14px] w-[14px] rounded-full bg-[#181416] ring-2 ring-[#f1e6d6]/65" />
                  </div>
                </div>
              </div>

              {/* Title & Artist */}
              <h3 className="mt-5 font-[family-name:var(--font-display)] text-[20px] font-semibold leading-snug text-[#F4ECDD]">
                {displayTitle}
              </h3>
              {displayArtist && (
                <p className="mt-1 font-[family-name:var(--font-body)] text-[13.5px] italic text-[#D4B57E]">
                  {displayArtist}
                </p>
              )}

              {/* 20-bar Decorative Visualizer */}
              <div
                aria-hidden="true"
                className="mt-5 flex h-[28px] items-end justify-center gap-[4px]"
              >
                {bars.map((height, idx) => (
                  <span
                    key={idx}
                    className="w-[3px] rounded-full bg-[#D4B57E] transition-[height] duration-150 ease-out"
                    style={{ height: `${height}px` }}
                  />
                ))}
              </div>

              {/* Progress Row with Pointer + Keyboard Seeking */}
              <div className="mt-5 flex w-full items-center gap-3">
                <span className="w-9 text-left text-[11px] tabular-nums text-[#F4ECDD]/80">
                  {formattedCurrent}
                </span>

                <div
                  ref={trackRef}
                  role="slider"
                  tabIndex={0}
                  aria-label={t('seekLabel')}
                  aria-valuemin={0}
                  aria-valuemax={Math.floor(duration)}
                  aria-valuenow={Math.floor(currentTime)}
                  aria-valuetext={t('seekValueText', {
                    current: formattedCurrent,
                    total: formattedTotal,
                  })}
                  onPointerDown={handleTrackPointerDown}
                  onPointerMove={handleTrackPointerMove}
                  onPointerUp={handleTrackPointerUp}
                  onPointerCancel={handleTrackPointerUp}
                  onKeyDown={handleTrackKeyDown}
                  className="relative flex h-6 flex-1 cursor-pointer items-center touch-none"
                >
                  <div className="h-[3px] w-full overflow-hidden rounded-full bg-[#F4ECDD]/20">
                    <div
                      className="h-full rounded-full bg-[#D4B57E]"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>

                <span className="w-9 text-right text-[11px] tabular-nums text-[#F4ECDD]/80">
                  {formattedTotal}
                </span>
              </div>

              {/* 56px Antique Gold Play/Pause Circle */}
              <button
                type="button"
                onClick={() => void togglePlay()}
                aria-label={isPlaying ? t('pauseLabel') : t('playLabel')}
                className="mt-5 flex h-[56px] w-[56px] items-center justify-center rounded-full bg-[#C9A96E] text-[#1B2438] shadow-[0_6px_20px_rgba(201,169,110,0.35)] transition-transform duration-150 hover:brightness-105 active:scale-95 cursor-pointer"
              >
                {isPlaying ? (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <rect x="4" y="3" width="4" height="14" rx="1" />
                    <rect x="12" y="3" width="4" height="14" rx="1" />
                  </svg>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M5 3.5L16.5 10L5 16.5V3.5Z" />
                  </svg>
                )}
              </button>

              {!hasStarted && (
                <p className="mt-2.5 text-xs tracking-wide text-[#F4ECDD]/70">
                  {t('tapToPlay')}
                </p>
              )}
            </div>
          )}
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
