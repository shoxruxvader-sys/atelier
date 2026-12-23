'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getBirthdayTrackById } from '@/lib/validation/birthday';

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

export interface BirthdayAudioState {
  hasMusic: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  audioRef: React.RefObject<HTMLAudioElement | null>;
  togglePlay: () => Promise<void>;
  startOnUserGesture: () => Promise<void>;
  pause: () => void;
}

/**
 * Real HTMLAudioElement controller for the Birthday vinyl soundtrack.
 * - Never autoplays before a user tap.
 * - Lazily assigns audio `src` on the first user play gesture (`preload="none"`).
 * - `isPlaying` strictly mirrors real `play`, `pause`, `ended`, and `volumechange` (muted) events.
 * - Automatically pauses when the browser tab becomes hidden (`visibilitychange`).
 */
export function useBirthdayAudio(trackId: string | null | undefined): BirthdayAudioState {
  const track = getBirthdayTrackById(trackId);
  const hasMusic = Boolean(track);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const loadedSrcRef = useRef<string | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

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
  }, []);

  // Reset audio if track changes
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.removeAttribute('src');
    loadedSrcRef.current = null;
    setIsPlaying(false);
  }, [track?.src]);

  // Attach real audio element listeners + visibilitychange pause
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onPlay = () => syncFromAudio();
    const onPause = () => syncFromAudio();
    const onEnded = () => syncFromAudio();
    const onVolumeChange = () => syncFromAudio();

    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('volumechange', onVolumeChange);

    const onVisibilityChange = () => {
      if (document.hidden && !el.paused) {
        el.pause();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('volumechange', onVolumeChange);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      el.pause();
    };
  }, [syncFromAudio]);

  const ensureSrcAndPlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !track) return;
    if (loadedSrcRef.current !== track.src) {
      el.src = track.src;
      loadedSrcRef.current = track.src;
    }
    el.loop = true;
    try {
      await el.play();
    } catch {
      // Autoplay blocked or interrupted — state remains driven strictly by audio events
      syncFromAudio();
    }
  }, [syncFromAudio, track]);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !track) return;
    if (!el.paused && !el.ended) {
      el.pause();
    } else {
      if (el.muted) el.muted = false;
      await ensureSrcAndPlay();
    }
  }, [ensureSrcAndPlay, track]);

  const startOnUserGesture = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !track) return;
    if (el.paused) {
      await ensureSrcAndPlay();
    }
  }, [ensureSrcAndPlay, track]);

  const pause = useCallback(() => {
    const el = audioRef.current;
    if (el && !el.paused) {
      el.pause();
    }
  }, []);

  return {
    hasMusic,
    isPlaying,
    isMuted,
    audioRef,
    togglePlay,
    startOnUserGesture,
    pause,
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
        // Gentle spin-up to target speed
        velocityRef.current += (TARGET_SPEED_DPS - velocityRef.current) * Math.min(1, dt * 6);
      } else {
        // Smooth physical deceleration to a halt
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
