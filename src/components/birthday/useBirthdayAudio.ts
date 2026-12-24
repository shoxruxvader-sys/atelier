'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getBirthdayTrackById,
  type BirthdayMusicTrack,
} from '@/lib/validation/birthday';

export function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  return reduced;
}

/**
 * Formats seconds as m:ss (e.g., 0:00, 0:24, 1:05). Never returns NaN or negative values.
 */
export function formatMediaTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const totalSec = Math.floor(seconds);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export interface BirthdayPlaylistAudioState {
  tracks: BirthdayMusicTrack[];
  hasMusic: boolean;
  currentIndex: number;
  currentTrack: BirthdayMusicTrack | null;
  isPlaying: boolean;
  isMuted: boolean;
  currentTime: number;
  duration: number;
  shuffle: boolean;
  isFavorite: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  togglePlay: () => Promise<void>;
  startOnUserGesture: () => Promise<void>;
  pause: () => void;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  toggleShuffle: () => void;
  toggleFavorite: () => void;
  seekTo: (seconds: number) => void;
  ensureMetadataLoaded: () => void;
}

/**
 * Pure helper for choosing the next shuffled index without repeating the current track.
 */
export function pickNextShuffleIndex(
  currentIndex: number,
  length: number,
  rand = Math.random,
): number {
  if (length <= 1) return 0;
  if (length === 2) return currentIndex === 0 ? 1 : 0;
  const candidate = Math.floor(rand() * (length - 1));
  return candidate >= currentIndex ? candidate + 1 : candidate;
}

/**
 * Single shared app-level HTMLAudioElement playlist controller for Birthday letters.
 * - Never autoplays before a user tap.
 * - Lazily assigns audio `src` on user tap or player open (`preload="none"` initially).
 * - `isPlaying` strictly mirrors real `<audio>` `play`, `pause`, `ended`, and `volumechange` (muted).
 * - `currentTime` and `duration` strictly mirror real audio element properties (0 until loaded).
 * - Automatically pauses when the tab becomes hidden (`visibilitychange`).
 */
export function useBirthdayPlaylistAudio(
  trackIds: string[],
  storageKey = 'default',
): BirthdayPlaylistAudioState {
  const tracks = useMemo(() => {
    const seen = new Set<string>();
    const resolved: BirthdayMusicTrack[] = [];
    for (const id of trackIds) {
      if (seen.has(id)) continue;
      const track = getBirthdayTrackById(id);
      if (track) {
        seen.add(id);
        resolved.push(track);
      }
    }
    return resolved.slice(0, 5);
  }, [trackIds]);

  const hasMusic = tracks.length > 0;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const historyRef = useRef<number[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [shuffle, setShuffle] = useState(false);
  const [favorites, setFavorites] = useState<Record<string, boolean>>({});

  const safeIndex = tracks.length > 0 ? Math.min(currentIndex, tracks.length - 1) : 0;
  const currentTrack = tracks[safeIndex] ?? null;

  const tracksRef = useRef(tracks);
  const indexRef = useRef(safeIndex);
  const shuffleRef = useRef(shuffle);
  tracksRef.current = tracks;
  indexRef.current = safeIndex;
  shuffleRef.current = shuffle;

  // Load persisted favorites for this letter from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const raw = localStorage.getItem(`atelier_bday_favs_${storageKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, boolean>;
        if (parsed && typeof parsed === 'object') setFavorites(parsed);
      }
    } catch {
      // ignore storage failures
    }
  }, [storageKey]);

  const syncFromAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el) {
      setIsPlaying(false);
      setIsMuted(false);
      return;
    }
    const muted = el.muted || el.volume === 0;
    setIsMuted(muted);
    setIsPlaying(!el.paused && !el.ended && !muted);
    if (Number.isFinite(el.currentTime)) setCurrentTime(el.currentTime);
    if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  }, []);

  // Reset if playlist track list changes
  const trackKeySignature = tracks.map((t) => t.id).join(',');
  useEffect(() => {
    const el = audioRef.current;
    setCurrentIndex(0);
    setShuffle(false);
    historyRef.current = [];
    setCurrentTime(0);
    setDuration(0);
    if (el) {
      el.pause();
      el.removeAttribute('src');
      loadedSrcRef.current = null;
      setIsPlaying(false);
    }
  }, [trackKeySignature]);

  const loadTrackAtIndex = useCallback(
    async (targetIdx: number, shouldPlay: boolean) => {
      const el = audioRef.current;
      const list = tracksRef.current;
      const target = list[targetIdx];
      if (!el || !target) return;

      setCurrentIndex(targetIdx);
      indexRef.current = targetIdx;
      setCurrentTime(0);
      setDuration(0);

      if (loadedSrcRef.current !== target.src) {
        el.src = target.src;
        loadedSrcRef.current = target.src;
        el.preload = 'metadata';
        el.load();
      } else {
        el.currentTime = 0;
      }

      el.loop = list.length === 1;

      if (shouldPlay) {
        try {
          if (el.muted) el.muted = false;
          await el.play();
        } catch {
          syncFromAudio();
        }
      } else {
        el.pause();
        syncFromAudio();
      }
    },
    [syncFromAudio],
  );

  // Attach real HTMLAudioElement listeners + visibilitychange auto-pause
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onPlay = () => syncFromAudio();
    const onPause = () => syncFromAudio();
    const onVolumeChange = () => syncFromAudio();
    const onTimeUpdate = () => {
      if (Number.isFinite(el.currentTime)) setCurrentTime(el.currentTime);
    };
    const onMetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };
    const onEnded = () => {
      const list = tracksRef.current;
      if (list.length <= 1) {
        syncFromAudio();
        return;
      }
      const cur = indexRef.current;
      historyRef.current.push(cur);
      const next = shuffleRef.current
        ? pickNextShuffleIndex(cur, list.length)
        : (cur + 1) % list.length;
      void loadTrackAtIndex(next, true);
    };

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('volumechange', onVolumeChange);
    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('seeked', onTimeUpdate);
    el.addEventListener('loadedmetadata', onMetadata);
    el.addEventListener('durationchange', onMetadata);
    el.addEventListener('ended', onEnded);

    const onVisibilityChange = () => {
      if (document.hidden && !el.paused) {
        el.pause();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('volumechange', onVolumeChange);
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('seeked', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onMetadata);
      el.removeEventListener('durationchange', onMetadata);
      el.removeEventListener('ended', onEnded);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      el.pause();
    };
  }, [loadTrackAtIndex, syncFromAudio]);

  const ensureMetadataLoaded = useCallback(() => {
    const el = audioRef.current;
    const track = tracksRef.current[indexRef.current];
    if (!el || !track) return;
    if (loadedSrcRef.current !== track.src) {
      el.src = track.src;
      loadedSrcRef.current = track.src;
      el.preload = 'metadata';
      el.loop = tracksRef.current.length === 1;
      el.load();
    } else if (Number.isFinite(el.duration) && el.duration > 0) {
      setDuration(el.duration);
    }
  }, []);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    const track = tracksRef.current[indexRef.current];
    if (!el || !track) return;

    if (!el.paused && !el.ended) {
      el.pause();
      return;
    }

    if (loadedSrcRef.current !== track.src) {
      el.src = track.src;
      loadedSrcRef.current = track.src;
      el.preload = 'metadata';
    }
    el.loop = tracksRef.current.length === 1;
    if (el.muted) el.muted = false;
    try {
      await el.play();
    } catch {
      syncFromAudio();
    }
  }, [syncFromAudio]);

  const startOnUserGesture = useCallback(async () => {
    const el = audioRef.current;
    const track = tracksRef.current[indexRef.current];
    if (!el || !track) return;
    if (!el.paused && !el.ended) return;
    await togglePlay();
  }, [togglePlay]);

  const pause = useCallback(() => {
    const el = audioRef.current;
    if (el && !el.paused) el.pause();
  }, []);

  const nextTrack = useCallback(async () => {
    const el = audioRef.current;
    const list = tracksRef.current;
    if (!el || list.length === 0) return;
    const wasPlaying = !el.paused && !el.ended;

    if (list.length === 1) {
      ensureMetadataLoaded();
      el.currentTime = 0;
      setCurrentTime(0);
      if (wasPlaying) {
        try {
          await el.play();
        } catch {
          syncFromAudio();
        }
      }
      return;
    }

    const cur = indexRef.current;
    historyRef.current.push(cur);
    const next = shuffleRef.current
      ? pickNextShuffleIndex(cur, list.length)
      : (cur + 1) % list.length;
    await loadTrackAtIndex(next, wasPlaying);
  }, [ensureMetadataLoaded, loadTrackAtIndex, syncFromAudio]);

  const prevTrack = useCallback(async () => {
    const el = audioRef.current;
    const list = tracksRef.current;
    if (!el || list.length === 0) return;
    const wasPlaying = !el.paused && !el.ended;

    // 1 track OR > 3 seconds played on 2+ tracks: restart current track
    if (list.length === 1 || el.currentTime > 3) {
      ensureMetadataLoaded();
      el.currentTime = 0;
      setCurrentTime(0);
      if (wasPlaying) {
        try {
          await el.play();
        } catch {
          syncFromAudio();
        }
      }
      return;
    }

    const cur = indexRef.current;
    let prev: number;
    if (shuffleRef.current && historyRef.current.length > 0) {
      prev = historyRef.current.pop()!;
    } else {
      prev = (cur - 1 + list.length) % list.length;
    }
    await loadTrackAtIndex(prev, wasPlaying);
  }, [ensureMetadataLoaded, loadTrackAtIndex, syncFromAudio]);

  const toggleShuffle = useCallback(() => {
    if (tracksRef.current.length < 2) return;
    setShuffle((prev) => !prev);
  }, []);

  const toggleFavorite = useCallback(() => {
    const track = tracksRef.current[indexRef.current];
    if (!track) return;
    setFavorites((prev) => {
      const next = { ...prev, [track.id]: !prev[track.id] };
      try {
        localStorage.setItem(`atelier_bday_favs_${storageKey}`, JSON.stringify(next));
      } catch {
        // ignore storage failures
      }
      return next;
    });
  }, [storageKey]);

  const seekTo = useCallback(
    (seconds: number) => {
      const el = audioRef.current;
      if (!el || !tracksRef.current[indexRef.current]) return;
      ensureMetadataLoaded();
      const maxDur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      if (!Number.isFinite(maxDur) || maxDur <= 0) return;
      const clamped = Math.max(0, Math.min(maxDur, seconds));
      el.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration, ensureMetadataLoaded],
  );

  return {
    tracks,
    hasMusic,
    currentIndex: safeIndex,
    currentTrack,
    isPlaying,
    isMuted,
    currentTime,
    duration,
    shuffle,
    isFavorite: Boolean(currentTrack && favorites[currentTrack.id]),
    audioRef,
    togglePlay,
    startOnUserGesture,
    pause,
    nextTrack,
    prevTrack,
    toggleShuffle,
    toggleFavorite,
    seekTo,
    ensureMetadataLoaded,
  };
}

/**
 * Drives smooth compositor-only `transform: rotate(Xdeg)` on a vinyl disc element.
 * - Spins ONLY while `isSpinning && !reducedMotion`.
 * - Smoothly decelerates to a complete stop when paused or muted.
 * - Never moves when no music is attached or prefers-reduced-motion is active.
 */
export function useVinylRotation(isSpinning: boolean, reducedMotion: boolean) {
  const elementRef = useRef<HTMLDivElement | null>(null);
  const angleRef = useRef(0);
  const velocityRef = useRef(0); // degrees per second
  const targetSpinRef = useRef(false);

  targetSpinRef.current = isSpinning && !reducedMotion;

  useEffect(() => {
    if (reducedMotion) {
      velocityRef.current = 0;
      if (elementRef.current) {
        elementRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }
      return;
    }

    if (!targetSpinRef.current && velocityRef.current < 0.1) {
      if (elementRef.current) {
        elementRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }
      return;
    }

    let rafId = 0;
    let lastTime = performance.now();
    const TARGET_SPEED_DPS = 48; // 7.5s per revolution

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (targetSpinRef.current) {
        velocityRef.current += (TARGET_SPEED_DPS - velocityRef.current) * Math.min(1, dt * 6);
      } else {
        velocityRef.current *= Math.pow(0.04, dt);
        if (velocityRef.current < 0.25) {
          velocityRef.current = 0;
        }
      }

      if (velocityRef.current > 0) {
        angleRef.current = (angleRef.current + velocityRef.current * dt) % 360;
        if (elementRef.current) {
          elementRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
        }
        rafId = window.requestAnimationFrame(tick);
      } else if (elementRef.current) {
        elementRef.current.style.transform = `rotate(${angleRef.current.toFixed(2)}deg)`;
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isSpinning, reducedMotion]);

  return elementRef;
}
