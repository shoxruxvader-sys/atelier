'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown, Pause, Play, RotateCcw, Volume2 } from 'lucide-react';
import { NEW_YEAR_COPY, type NewYearLocale } from './copy';
import './NewYearLetter.css';

export interface NewYearLetterProps {
  locale: 'uz' | 'ru' | 'en';
  slug: string;
  mode: 'locked' | 'unlocked';
  revealAt?: string | null;
  serverNow?: string | null;
  onRequestUnlock?: () => Promise<'unlocked' | 'still_locked' | 'error'>;
  content?: {
    recipientName: string;
    senderName: string;
    heading?: string;
    message: string;
    closingLine?: string;
    photoUrl?: string | null;
    audioUrl?: string | null;
    yearLabel?: string;
  };
  initialOpened?: boolean;
  onOpened?: () => void;
  createHref?: string;
}

type Phase = 'idle' | 'opening' | 'open';
type UnlockStatus = 'none' | 'unlocking' | 'error';

interface ParticleSpec {
  id: number;
  left: number;
  size: number;
  opacity: number;
  duration: number;
  delay: number;
  drift: number;
}

interface TwinkleSpec {
  id: number;
  left: number;
  top: number;
  size: number;
  delay: number;
  duration: number;
}

interface SparkSpec {
  id: number;
  originX: number;
  originY: number;
  dx: number;
  dy: number;
  size: number;
  delay: number;
}

function seededUnit(seed: number): number {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453123;
  return x - Math.floor(x);
}

function createParticles(count: number): ParticleSpec[] {
  const items: ParticleSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    items.push({
      id: i,
      left: seededUnit(i + 1) * 100,
      size: 1 + seededUnit(i + 101) * 3,
      opacity: 0.2 + seededUnit(i + 201) * 0.5,
      duration: 9 + seededUnit(i + 301) * 11,
      delay: -seededUnit(i + 401) * 18,
      drift: (seededUnit(i + 501) - 0.5) * 36,
    });
  }
  return items;
}

const TWINKLE_POINTS: TwinkleSpec[] = [
  { id: 0, left: 50, top: 18, size: 5, delay: 0.1, duration: 2.2 },
  { id: 1, left: 42, top: 32, size: 4, delay: 0.7, duration: 2.6 },
  { id: 2, left: 58, top: 36, size: 4, delay: 1.3, duration: 2.0 },
  { id: 3, left: 36, top: 47, size: 5, delay: 0.4, duration: 2.4 },
  { id: 4, left: 52, top: 49, size: 4, delay: 1.6, duration: 2.8 },
  { id: 5, left: 64, top: 53, size: 4, delay: 0.9, duration: 2.1 },
  { id: 6, left: 31, top: 63, size: 5, delay: 1.1, duration: 2.5 },
  { id: 7, left: 46, top: 66, size: 4, delay: 0.2, duration: 2.3 },
  { id: 8, left: 61, top: 69, size: 5, delay: 1.8, duration: 2.2 },
  { id: 9, left: 26, top: 77, size: 4, delay: 0.6, duration: 2.7 },
  { id: 10, left: 44, top: 80, size: 5, delay: 1.4, duration: 2.1 },
  { id: 11, left: 70, top: 79, size: 4, delay: 0.3, duration: 2.6 },
];

function createFireworks(): SparkSpec[] {
  const bursts = [
    { x: 26, y: 24 },
    { x: 74, y: 28 },
    { x: 50, y: 18 },
  ];
  const sparks: SparkSpec[] = [];
  let id = 0;
  bursts.forEach((burst, bIdx) => {
    const count = 12;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + seededUnit(bIdx * 40 + i) * 0.25;
      const dist = 42 + seededUnit(bIdx * 90 + i + 17) * 58;
      sparks.push({
        id: id += 1,
        originX: burst.x,
        originY: burst.y,
        dx: Math.cos(angle) * dist,
        dy: Math.sin(angle) * dist,
        size: 2.5 + seededUnit(bIdx * 60 + i + 9) * 2.5,
        delay: bIdx * 0.16,
      });
    }
  });
  return sparks;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function splitParagraphs(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const blocks = trimmed
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return blocks.length > 0 ? blocks : [trimmed];
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  return reduced;
}

function useReveal<T extends HTMLElement>(threshold = 0.2): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [threshold, visible]);

  return [ref, visible];
}

export function NewYearLetter({
  locale,
  slug,
  mode,
  revealAt,
  serverNow,
  onRequestUnlock,
  content,
  initialOpened = false,
  onOpened,
  createHref = '/create/occasion',
}: NewYearLetterProps) {
  const safeLocale: NewYearLocale =
    locale === 'ru' || locale === 'en' || locale === 'uz' ? locale : 'uz';
  const copy = NEW_YEAR_COPY[safeLocale];
  const prefersReducedMotion = usePrefersReducedMotion();

  const particles = useMemo(() => createParticles(40), []);
  const fireworks = useMemo(() => createFireworks(), []);

  // Sync device clock to serverNow offset so spoofing device clock never bypasses gating
  const serverOffsetRef = useRef<number>(0);
  useEffect(() => {
    if (!serverNow) return;
    const parsedServer = Date.parse(serverNow);
    if (!Number.isNaN(parsedServer)) {
      serverOffsetRef.current = parsedServer - Date.now();
    }
  }, [serverNow]);

  const revealAtMs = useMemo(() => {
    if (!revealAt) return null;
    const parsed = Date.parse(revealAt);
    return Number.isNaN(parsed) ? null : parsed;
  }, [revealAt]);

  const computeRemainingMs = useCallback((): number => {
    if (mode === 'unlocked') return 0;
    if (revealAtMs === null) return 0;
    const serverEstNow = Date.now() + serverOffsetRef.current;
    return Math.max(0, revealAtMs - serverEstNow);
  }, [mode, revealAtMs]);

  const [remainingMs, setRemainingMs] = useState<number>(() => computeRemainingMs());

  useEffect(() => {
    setRemainingMs(computeRemainingMs());
    if (mode === 'unlocked' || revealAtMs === null) return;
    const id = window.setInterval(() => {
      const next = computeRemainingMs();
      setRemainingMs(next);
      if (next <= 0) {
        window.clearInterval(id);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [mode, revealAtMs, computeRemainingMs]);

  // Phase & timeline flags
  const skipToOpen = Boolean(initialOpened && mode === 'unlocked');
  const [phase, setPhase] = useState<Phase>(skipToOpen ? 'open' : 'idle');
  const [scrollLocked, setScrollLocked] = useState(false);

  // Screen B timeline states
  const [sealShaking, setSealShaking] = useState(false);
  const [sealCracked, setSealCracked] = useState(false);
  const [sealNudge, setSealNudge] = useState(false);
  const [ripplePos, setRipplePos] = useState<{ x: number; y: number } | null>(null);
  const [flapOpen, setFlapOpen] = useState(false);
  const [flapBehind, setFlapBehind] = useState(false);
  const [headerFading, setHeaderFading] = useState(false);
  const [cardState, setCardState] = useState<'hidden' | 'rising' | 'expanding'>('hidden');
  const [envelopeFading, setEnvelopeFading] = useState(false);
  const [showFireworks, setShowFireworks] = useState(false);
  const [treeVisible, setTreeVisible] = useState(skipToOpen);
  const [greetStep, setGreetStep] = useState<number>(skipToOpen ? 4 : 0);

  // Unlock request state
  const [unlockStatus, setUnlockStatus] = useState<UnlockStatus>('none');
  const unlockInFlightRef = useRef(false);
  const retryTimerRef = useRef<number | null>(null);
  const timelineTimersRef = useRef<number[]>([]);
  const openedNotifiedRef = useRef(skipToOpen);
  const pendingOpeningAfterUnlockRef = useRef(false);

  // Scroll UI states
  const [hideScrollCue, setHideScrollCue] = useState(false);
  const heroTreeRef = useRef<HTMLDivElement | null>(null);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  // Scroll reveal observers
  const [bodyRef, bodyVisible] = useReveal<HTMLElement>(0.2);
  const [photoRef, photoVisible] = useReveal<HTMLElement>(0.2);
  const [closingRef, closingVisible] = useReveal<HTMLElement>(0.2);

  const clearTimelineTimers = useCallback(() => {
    timelineTimersRef.current.forEach((t) => window.clearTimeout(t));
    timelineTimersRef.current = [];
  }, []);

  const clearRetryTimer = useCallback(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearTimelineTimers();
      clearRetryTimer();
    };
  }, [clearTimelineTimers, clearRetryTimer]);

  const notifyOpenedOnce = useCallback(() => {
    if (openedNotifiedRef.current) return;
    openedNotifiedRef.current = true;
    onOpened?.();
  }, [onOpened]);

  const finishToOpen = useCallback(() => {
    clearTimelineTimers();
    setPhase('open');
    setScrollLocked(false);
    setTreeVisible(true);
    setGreetStep(4);
    setShowFireworks(false);
    notifyOpenedOnce();
  }, [clearTimelineTimers, notifyOpenedOnce]);

  const startOpeningSequence = useCallback(
    (tapPoint?: { x: number; y: number }) => {
      clearTimelineTimers();
      clearRetryTimer();
      setUnlockStatus('none');
      setHideScrollCue(false);

      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }

      if (prefersReducedMotion) {
        setPhase('open');
        setScrollLocked(false);
        setTreeVisible(true);
        setGreetStep(4);
        notifyOpenedOnce();
        return;
      }

      // Reset all Screen B flags to exact t=0
      setPhase('opening');
      setScrollLocked(true);
      setSealShaking(true);
      setSealCracked(false);
      setFlapOpen(false);
      setFlapBehind(false);
      setHeaderFading(false);
      setCardState('hidden');
      setEnvelopeFading(false);
      setShowFireworks(false);
      setTreeVisible(false);
      setGreetStep(0);
      setRipplePos(tapPoint ?? { x: 50, y: 54.61 });

      const schedule = (ms: number, fn: () => void) => {
        const id = window.setTimeout(fn, ms);
        timelineTimersRef.current.push(id);
      };

      // 0.15s: seal cracks into two halves & fades (0.3s)
      schedule(150, () => {
        setSealShaking(false);
        setSealCracked(true);
      });

      // 0.45s: flap rotates on top edge rotateX(0→180deg) (0.9s)
      schedule(450, () => {
        setFlapOpen(true);
      });

      // 0.55s: title, countdown & hint fade out
      schedule(550, () => {
        setHeaderFading(true);
      });

      // 0.90s: flap z-index moves behind card mid-swing
      schedule(900, () => {
        setFlapBehind(true);
      });

      // 1.20s: mini card rises out of envelope (1.1s)
      schedule(1200, () => {
        setCardState('rising');
      });

      // 2.40s: card scales to full screen, envelope fades (0.6s)
      schedule(2400, () => {
        setCardState('expanding');
        setEnvelopeFading(true);
      });

      // 3.00s: switch to Screen C, tree fades in with warm glow, gold fireworks burst, unlock scroll
      schedule(3000, () => {
        setPhase('open');
        setScrollLocked(false);
        setTreeVisible(true);
        setShowFireworks(true);
        setRipplePos(null);
      });

      // 3.20s: greeting lines reveal 0.6s apart
      schedule(3200, () => setGreetStep(1));
      schedule(3800, () => setGreetStep(2));
      schedule(4400, () => setGreetStep(3));
      schedule(4500, () => setShowFireworks(false));
      schedule(5000, () => {
        setGreetStep(4);
        notifyOpenedOnce();
      });
    },
    [clearRetryTimer, clearTimelineTimers, notifyOpenedOnce, prefersReducedMotion],
  );

  // If parent switched mode from 'locked' -> 'unlocked' after we requested unlock, start Screen B automatically
  useEffect(() => {
    if (mode === 'unlocked' && pendingOpeningAfterUnlockRef.current && phase === 'idle') {
      pendingOpeningAfterUnlockRef.current = false;
      startOpeningSequence();
    }
  }, [mode, phase, startOpeningSequence]);

  const requestServerUnlock = useCallback(
    async (tapPoint?: { x: number; y: number }) => {
      if (unlockInFlightRef.current) return;
      if (!onRequestUnlock) {
        setUnlockStatus('error');
        return;
      }

      unlockInFlightRef.current = true;
      clearRetryTimer();
      setUnlockStatus('unlocking');

      try {
        const result = await onRequestUnlock();
        unlockInFlightRef.current = false;

        if (result === 'unlocked') {
          pendingOpeningAfterUnlockRef.current = true;
          startOpeningSequence(tapPoint);
          pendingOpeningAfterUnlockRef.current = false;
        } else if (result === 'still_locked') {
          setUnlockStatus('unlocking');
          const jitterMs = 2000 + Math.floor(Math.random() * 3000);
          retryTimerRef.current = window.setTimeout(() => {
            void requestServerUnlock(tapPoint);
          }, jitterMs);
        } else {
          setUnlockStatus('error');
        }
      } catch {
        unlockInFlightRef.current = false;
        setUnlockStatus('error');
      }
    },
    [clearRetryTimer, onRequestUnlock, startOpeningSequence],
  );

  const isReadyToOpen = mode === 'unlocked' || remainingMs <= 0;

  const handleSealClick = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      e.stopPropagation();
      if (phase !== 'idle') return;

      const stage = e.currentTarget.closest('.ny-stage');
      let tapPoint = { x: 50, y: 54.61 };
      if (stage) {
        const rect = stage.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          tapPoint = {
            x: ((e.clientX - rect.left) / rect.width) * 100,
            y: ((e.clientY - rect.top) / rect.height) * 100,
          };
        }
      }

      if (!isReadyToOpen) {
        setSealNudge(false);
        window.requestAnimationFrame(() => setSealNudge(true));
        window.setTimeout(() => setSealNudge(false), 420);
        return;
      }

      if (mode === 'unlocked') {
        startOpeningSequence(tapPoint);
      } else {
        void requestServerUnlock(tapPoint);
      }
    },
    [isReadyToOpen, mode, phase, requestServerUnlock, startOpeningSequence],
  );

  const handleStageClick = useCallback(() => {
    if (phase === 'opening') {
      finishToOpen();
    }
  }, [finishToOpen, phase]);

  const handleReplay = useCallback(() => {
    openedNotifiedRef.current = true;
    startOpeningSequence({ x: 50, y: 54.61 });
  }, [startOpeningSequence]);

  // Passive scroll listener for scroll-down arrow hide + subtle tree parallax (0.85x)
  useEffect(() => {
    if (phase !== 'open') return;
    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const y = window.scrollY || 0;
        if (y > 24) {
          setHideScrollCue(true);
        }
        if (!prefersReducedMotion && heroTreeRef.current) {
          // 0.85x scroll speed → shift downward by 0.15 * scrollY
          const offset = Math.min(y * 0.15, 96);
          heroTreeRef.current.style.transform = `translate3d(0, ${offset.toFixed(1)}px, 0)`;
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [phase, prefersReducedMotion]);

  const toggleAudio = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, []);

  // Countdown formatting
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const showDays = days > 0;
  const countdownText = showDays
    ? `${days}${copy.countdownDayUnit} ${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`
    : `${pad2(hours)}:${pad2(minutes)}:${pad2(seconds)}`;

  const hintText = useMemo(() => {
    if (unlockStatus === 'unlocking') return copy.statusUnlocking;
    if (unlockStatus === 'error') return copy.statusError;
    return isReadyToOpen ? copy.hintReady : copy.hintLocked;
  }, [copy.hintLocked, copy.hintReady, copy.statusError, copy.statusUnlocking, isReadyToOpen, unlockStatus]);

  const paragraphs = useMemo(
    () => splitParagraphs(content?.message ?? ''),
    [content?.message],
  );

  const yearLabel = content?.yearLabel?.trim() || '2027';
  const headingText = content?.heading?.trim() || copy.defaultHeading;
  const closingText = content?.closingLine?.trim() || copy.defaultClosingLine;
  const recipientName = content?.recipientName?.trim() || '';
  const senderName = content?.senderName?.trim() || '';

  return (
    <div
      className="ny-root"
      data-locale={safeLocale}
      data-slug={slug}
      data-scroll-locked={scrollLocked ? 'true' : 'false'}
    >
      <div className="ny-column">
        {/* Fixed persistent velvet burgundy background */}
        <div className="ny-fixed-bg" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/newyear/bg.webp"
            alt=""
            className="ny-fixed-bg-img"
            decoding="async"
          />
          <div className="ny-fixed-bg-vignette" />
        </div>

        {/* Fixed persistent falling snow/dust particles */}
        {!prefersReducedMotion && (
          <div className="ny-particles" aria-hidden="true">
            {particles.map((p) => (
              <span
                key={p.id}
                className="ny-particle"
                style={
                  {
                    left: `${p.left}%`,
                    width: `${p.size}px`,
                    height: `${p.size}px`,
                    opacity: p.opacity,
                    animationDuration: `${p.duration}s`,
                    animationDelay: `${p.delay}s`,
                    '--ny-drift': `${p.drift}px`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Light gold fireworks burst (Ekran B -> C transition) */}
        {showFireworks && !prefersReducedMotion && (
          <div className="ny-fireworks" aria-hidden="true">
            {fireworks.map((sp) => (
              <span
                key={sp.id}
                className="ny-spark"
                style={
                  {
                    left: `${sp.originX}%`,
                    top: `${sp.originY}%`,
                    width: `${sp.size}px`,
                    height: `${sp.size}px`,
                    animationDelay: `${sp.delay}s`,
                    '--dx': `${sp.dx}px`,
                    '--dy': `${sp.dy}px`,
                  } as React.CSSProperties
                }
              />
            ))}
          </div>
        )}

        {/* Fixed persistent embossed rose frame */}
        <div className="ny-fixed-frame" aria-hidden="true">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/newyear/frame.webp"
            alt=""
            className="ny-fixed-frame-img"
            decoding="async"
          />
        </div>

        {/* Screen A (Locked/Ready) & Screen B (Opening Animation) */}
        {(phase === 'idle' || phase === 'opening') && (
          <section
            className="ny-stage-wrap"
            aria-label={copy.lockedTitle}
            onClick={handleStageClick}
          >
            <div className="ny-stage">
              <h1 className={`ny-lock-title${headerFading ? ' is-fading' : ''}`}>
                {copy.lockedTitle}
              </h1>

              {mode === 'locked' && (
                <div
                  className={`ny-countdown${headerFading ? ' is-fading' : ''}`}
                  role="timer"
                  aria-live="off"
                  aria-label={copy.countdownAria}
                >
                  {countdownText}
                  <span className="ny-countdown-sub">
                    {showDays
                      ? `${copy.countdownDayUnit} · ${copy.countdownHourLabel} · ${copy.countdownMinuteLabel} · ${copy.countdownSecondLabel}`
                      : `${copy.countdownHourLabel} · ${copy.countdownMinuteLabel} · ${copy.countdownSecondLabel}`}
                  </span>
                </div>
              )}

              {/* Envelope assembly */}
              <div
                className={`ny-envelope-assembly${envelopeFading ? ' is-fading-out' : ''}`}
              >
                <div className="ny-envelope-shadow" aria-hidden="true" />

                {/* Flap */}
                <div
                  className={`ny-envelope-flap-wrap${flapOpen ? ' is-open' : ''}${flapBehind ? ' is-behind' : ''}`}
                  aria-hidden="true"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/newyear/envelope-flap.webp"
                    alt=""
                    className="ny-envelope-flap-img"
                    decoding="async"
                  />
                </div>

                {/* Mini framed card rising from envelope */}
                <div
                  className={`ny-mini-card${cardState === 'rising' ? ' is-rising' : ''}${cardState === 'expanding' ? ' is-expanding' : ''}`}
                  aria-hidden="true"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/newyear/frame.webp"
                    alt=""
                    className="ny-mini-card-frame"
                    decoding="async"
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/newyear/tree.webp"
                    alt=""
                    className="ny-mini-card-tree"
                    decoding="async"
                  />
                </div>

                {/* Envelope body */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/newyear/envelope-body.webp"
                  alt=""
                  className="ny-envelope-body"
                  decoding="async"
                />
              </div>

              {/* Wax seal tap target */}
              <button
                type="button"
                className={`ny-seal-button${isReadyToOpen && phase === 'idle' ? ' is-ready' : ''}${sealShaking ? ' is-shaking' : ''}${sealNudge ? ' is-nudge' : ''}`}
                aria-label={isReadyToOpen ? copy.sealButtonAriaReady : copy.sealButtonAriaLocked}
                onClick={handleSealClick}
                disabled={phase === 'opening' || unlockStatus === 'unlocking'}
              >
                {!sealCracked ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src="/newyear/seal.webp"
                    alt=""
                    className="ny-seal-half ny-seal-half--full"
                    decoding="async"
                  />
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/newyear/seal.webp"
                      alt=""
                      className="ny-seal-half ny-seal-half--left"
                      decoding="async"
                    />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/newyear/seal.webp"
                      alt=""
                      className="ny-seal-half ny-seal-half--right"
                      decoding="async"
                    />
                  </>
                )}
              </button>

              {/* Gold ripple radiating from tap point */}
              {ripplePos && (
                <span
                  className="ny-ripple"
                  aria-hidden="true"
                  style={{ left: `${ripplePos.x}%`, top: `${ripplePos.y}%` }}
                />
              )}

              {/* Bottom hint + retry button */}
              <div className={`ny-hint-area${headerFading ? ' is-fading' : ''}`}>
                <p
                  className={`ny-hint-text${isReadyToOpen && unlockStatus === 'none' ? ' is-ready' : ''}`}
                  aria-live="polite"
                >
                  {hintText}
                </p>
                {unlockStatus === 'error' && phase === 'idle' && (
                  <button
                    type="button"
                    className="ny-retry-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      void requestServerUnlock();
                    }}
                  >
                    {copy.retryButton}
                  </button>
                )}
              </div>
            </div>

            {phase === 'opening' && (
              <span className="ny-skip-note" aria-hidden="true">
                {copy.skipAnimationHint}
              </span>
            )}
          </section>
        )}

        {/* Scrollable Letter Experience: Ekran C, D, Photo, E */}
        {phase === 'open' && content && (
          <main className="ny-scroll-content">
            {/* Ekran C: Greeting */}
            <section className="ny-screen-greeting">
              <div
                ref={heroTreeRef}
                className={`ny-tree-hero${treeVisible ? ' is-visible' : ''}`}
              >
                <div className="ny-tree-glow" aria-hidden="true" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/newyear/tree.webp"
                  alt=""
                  className="ny-tree-img"
                  decoding="async"
                />
                {!prefersReducedMotion &&
                  TWINKLE_POINTS.map((pt) => (
                    <span
                      key={pt.id}
                      className="ny-twinkle"
                      aria-hidden="true"
                      style={{
                        left: `${pt.left}%`,
                        top: `${pt.top}%`,
                        width: `${pt.size}px`,
                        height: `${pt.size}px`,
                        animationDelay: `${pt.delay}s`,
                        animationDuration: `${pt.duration}s`,
                      }}
                    />
                  ))}
              </div>

              <p className={`ny-greet-line ny-greet-dear${greetStep >= 1 ? ' is-visible' : ''}`}>
                {copy.dearPrefix}
                {recipientName ? ` ${recipientName}` : ''}
              </p>

              <h1
                className={`ny-greet-line ny-greet-script${greetStep >= 2 ? ' is-visible' : ''}`}
              >
                {copy.happyNewYearLine}
              </h1>

              <p
                className={`ny-greet-line ny-greet-muborak${greetStep >= 3 ? ' is-visible' : ''}`}
              >
                {copy.blessedWord}
              </p>

              {senderName && (
                <div
                  className={`ny-greet-line ny-greet-from${greetStep >= 4 ? ' is-visible' : ''}`}
                >
                  <span className="ny-greet-from-label">{copy.fromLabel}</span>
                  <span className="ny-greet-sender">{senderName}</span>
                </div>
              )}

              <div
                className={`ny-scroll-cue${hideScrollCue ? ' is-hidden' : ''}`}
                aria-label={copy.scrollDownAria}
              >
                <ChevronDown className="ny-scroll-arrow" aria-hidden="true" />
              </div>
            </section>

            {/* Ekran D: Letter body (no tree) */}
            <section ref={bodyRef} className="ny-screen-body">
              <h2 className={`ny-body-heading ny-reveal${bodyVisible ? ' is-visible' : ''}`}>
                {headingText}
              </h2>

              <div
                className={`ny-divider${bodyVisible ? ' is-visible' : ''}`}
                aria-hidden="true"
              />

              <div className="ny-body-text">
                {paragraphs.map((paragraph, idx) => (
                  <p
                    key={idx}
                    className={`ny-body-paragraph ny-reveal${bodyVisible ? ' is-visible' : ''}`}
                    style={{
                      transitionDelay: prefersReducedMotion ? '0ms' : `${Math.min(idx * 150, 900)}ms`,
                    }}
                  >
                    {paragraph}
                  </p>
                ))}
              </div>

              {content.audioUrl && (
                <div
                  className={`ny-reveal${bodyVisible ? ' is-visible' : ''}`}
                  style={{ transitionDelay: prefersReducedMotion ? '0ms' : '300ms' }}
                >
                  <audio
                    ref={audioRef}
                    src={content.audioUrl}
                    preload="metadata"
                    onEnded={() => setIsPlaying(false)}
                    onPause={() => setIsPlaying(false)}
                    onPlay={() => setIsPlaying(true)}
                  />
                  <button
                    type="button"
                    className="ny-audio-pill"
                    onClick={toggleAudio}
                    aria-label={`${copy.audioLabel}: ${isPlaying ? copy.audioPause : copy.audioPlay}`}
                  >
                    <Volume2 size={14} aria-hidden="true" />
                    <span>{isPlaying ? copy.audioPause : copy.audioPlay}</span>
                    {isPlaying ? (
                      <Pause size={13} aria-hidden="true" />
                    ) : (
                      <Play size={13} aria-hidden="true" />
                    )}
                  </button>
                </div>
              )}
            </section>

            {/* Dedicated Photo screen (only if content.photoUrl is provided) */}
            {content.photoUrl && (
              <section ref={photoRef} className="ny-screen-photo">
                <figure className={`ny-photo-mat ny-reveal${photoVisible ? ' is-visible' : ''}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={content.photoUrl}
                    alt={copy.photoAlt}
                    className="ny-photo-img"
                    loading="lazy"
                    decoding="async"
                  />
                </figure>
              </section>
            )}

            {/* Ekran E: Closing */}
            <section ref={closingRef} className="ny-screen-closing">
              <div
                className={`ny-tree-closing ny-reveal${closingVisible ? ' is-visible' : ''}`}
                aria-hidden="true"
              >
                <div className="ny-tree-glow" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/newyear/tree.webp"
                  alt=""
                  className="ny-tree-img"
                  loading="lazy"
                  decoding="async"
                />
              </div>

              <p
                className={`ny-closing-line ny-reveal${closingVisible ? ' is-visible' : ''}`}
                style={{ transitionDelay: prefersReducedMotion ? '0ms' : '150ms' }}
              >
                {closingText}
              </p>

              <h2
                className={`ny-closing-big ny-reveal${closingVisible ? ' is-visible' : ''}`}
                style={{ transitionDelay: prefersReducedMotion ? '0ms' : '300ms' }}
              >
                {copy.closingBigScript}
              </h2>

              {senderName && (
                <p
                  className={`ny-closing-sender ny-reveal${closingVisible ? ' is-visible' : ''}`}
                  style={{ transitionDelay: prefersReducedMotion ? '0ms' : '450ms' }}
                >
                  {senderName}
                </p>
              )}

              <p
                className={`ny-closing-year ny-reveal${closingVisible ? ' is-visible' : ''}`}
                style={{ transitionDelay: prefersReducedMotion ? '0ms' : '520ms' }}
              >
                {yearLabel}
              </p>

              {senderName && (
                <div
                  className={`ny-signature-reveal${closingVisible ? ' is-visible' : ''}`}
                  style={{ transitionDelay: prefersReducedMotion ? '0ms' : '600ms' }}
                  aria-hidden="true"
                >
                  {senderName}
                </div>
              )}

              <div
                className={`ny-closing-actions ny-reveal${closingVisible ? ' is-visible' : ''}`}
                style={{ transitionDelay: prefersReducedMotion ? '0ms' : '750ms' }}
              >
                <button type="button" className="ny-btn-primary" onClick={handleReplay}>
                  <RotateCcw size={13} style={{ marginRight: 8 }} aria-hidden="true" />
                  {copy.replayButton}
                </button>
                <Link href={createHref} className="ny-btn-secondary">
                  {copy.createOwnButton}
                </Link>
              </div>
            </section>
          </main>
        )}
      </div>
    </div>
  );
}

export default NewYearLetter;
