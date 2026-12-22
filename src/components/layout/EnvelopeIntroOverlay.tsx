'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';

const INTRO_SESSION_KEY = 'atelier_envelope_intro_v1';

export function EnvelopeIntroOverlay() {
  const t = useTranslations('home');
  const [phase, setPhase] = useState<'hidden' | 'sealed' | 'opening' | 'done'>('hidden');

  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1') {
        setPhase('done');
        return;
      }
      setPhase('sealed');
    } catch {
      setPhase('done');
    }
  }, []);

  const handleOpen = () => {
    if (phase !== 'sealed') return;
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPhase('done');
      return;
    }

    setPhase('opening');
    window.setTimeout(() => {
      setPhase('done');
    }, 900);
  };

  useEffect(() => {
    if (phase !== 'sealed') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleOpen();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === 'hidden' || phase === 'done') return null;

  const isOpening = phase === 'opening';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('introAriaLabel')}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden transition-all duration-700 ease-out ${
        isOpening ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
      }`}
      style={{
        backgroundColor: '#6f7a3a',
        backgroundImage:
          'radial-gradient(circle at 50% 25%, rgba(241,230,214,0.16), transparent 55%), linear-gradient(180deg, #74803e 0%, #5e6830 100%)',
      }}
    >
      {/* Top envelope triangular flap */}
      <div
        className="atelier-perspective pointer-events-none absolute inset-x-0 top-0 h-[48vh] w-full"
        aria-hidden="true"
      >
        <div
          className={`atelier-flap h-full w-full ${isOpening ? 'atelier-flap--open' : ''}`}
          style={{
            background: 'linear-gradient(180deg, #788442 0%, #636e34 100%)',
            clipPath: 'polygon(0 0, 100% 0, 50% 100%)',
            boxShadow: '0 14px 30px rgba(24, 28, 10, 0.3)',
          }}
        />
      </div>

      {/* Subtle bottom envelope diagonal folds */}
      <svg
        viewBox="0 0 400 600"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
      >
        <path d="M0 0 L200 290 L400 0" fill="none" stroke="#f1e6d6" strokeWidth="1.4" />
        <path d="M0 600 L165 300 M400 600 L235 300" fill="none" stroke="#2c3314" strokeWidth="1.2" />
      </svg>

      {/* Center invitation copy + interactive blush wax seal */}
      <button
        type="button"
        onClick={handleOpen}
        className="group relative z-10 flex min-h-[44px] min-w-[44px] flex-col items-center px-6 py-8 text-center text-[#f1e6d6] focus-visible:outline-2 focus-visible:outline-[#f1e6d6] cursor-pointer"
      >
        <span className="font-label-sans text-[11px] uppercase tracking-[0.28em] text-[#f1e6d6]/90">
          {t('introDeliveryFrom')}
        </span>
        <span className="font-script-accent mt-2 text-5xl text-[#fbf6ee] drop-shadow-sm sm:text-6xl">
          Atelier
        </span>

        {/* Blush Pink Wax Seal Medallion (inline SVG) */}
        <span
          className={`relative mt-8 flex h-28 w-28 items-center justify-center rounded-full transition-transform duration-300 group-hover:scale-105 ${
            isOpening ? 'atelier-seal-cracking' : 'atelier-seal-pulse'
          }`}
        >
          <svg viewBox="0 0 120 120" className="h-28 w-28 drop-shadow-xl" aria-hidden="true">
            <defs>
              <radialGradient id="introBlushSeal" cx="35%" cy="30%" r="70%">
                <stop offset="0%" stopColor="#f8dce0" />
                <stop offset="60%" stopColor="#e9b9c0" />
                <stop offset="100%" stopColor="#c78d96" />
              </radialGradient>
            </defs>
            <path
              d="M60 6 C72 4, 84 11, 93 18 C103 26, 112 37, 114 51 C116 66, 110 80, 102 92 C94 103, 80 112, 64 114 C48 116, 33 111, 22 100 C11 89, 5 74, 7 58 C9 42, 16 26, 28 17 C39 9, 49 7, 60 6 Z"
              fill="url(#introBlushSeal)"
            />
            <circle cx="60" cy="60" r="40" fill="none" stroke="#fbf6ee" strokeOpacity="0.6" strokeWidth="1.8" />
            <circle cx="60" cy="60" r="34" fill="none" stroke="#9b5f6a" strokeOpacity="0.35" strokeWidth="1.2" />
            {/* Embossed botanical rose crest */}
            <g fill="none" stroke="#8b4e59" strokeWidth="1.6" strokeLinecap="round" opacity="0.82">
              <path d="M60 79 V47" />
              <path d="M60 68 C52 64, 48 58, 52 54 C56 54, 59 60, 60 65" />
              <path d="M60 64 C68 60, 72 54, 68 50 C64 50, 61 56, 60 61" />
              <circle cx="60" cy="43" r="8" />
              <path d="M55 43 C58 38, 62 38, 65 43 C62 47, 58 47, 55 43 Z" />
            </g>
          </svg>
        </span>

        <span className="font-label-sans mt-8 rounded-full border border-[#f1e6d6]/55 bg-[#4f5827]/45 px-5 py-2 text-[11px] uppercase tracking-[0.26em] text-[#fbf6ee] backdrop-blur-xs">
          {t('introTapToOpen')}
        </span>
      </button>
    </div>
  );
}
