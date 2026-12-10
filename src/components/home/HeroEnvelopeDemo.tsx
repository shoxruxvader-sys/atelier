'use client';

import React, { useState } from 'react';

interface HeroEnvelopeDemoProps {
  badgeText: string;
  titleText: string;
  sampleBody: string;
  tapPrompt: string;
  replayLabel: string;
}

const DEMO_THEMES = [
  { id: 'navy', hex: '#1B2438', tex: '/assets/textures/texNavy.png', seal: '/assets/seals/seal0.webp' },
  { id: 'olive', hex: '#4A553B', tex: '/assets/textures/texGreen.png', seal: '/assets/seals/seal2.webp' },
  { id: 'burgundy', hex: '#6A2230', tex: '/assets/textures/texRed.png', seal: '/assets/seals/seal5.webp' },
] as const;

export function HeroEnvelopeDemo({
  badgeText,
  titleText,
  sampleBody,
  tapPrompt,
  replayLabel,
}: HeroEnvelopeDemoProps) {
  const [opened, setOpened] = useState(false);
  const [themeIdx, setThemeIdx] = useState(0);
  const theme = DEMO_THEMES[themeIdx];

  const handleToggle = () => {
    if (!opened && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(12);
    }
    setOpened((v) => !v);
  };

  return (
    <div className="flex flex-col items-center">
      <div className="atelier-perspective relative w-full max-w-[360px] pt-20">
        <div
          role="button"
          tabIndex={0}
          onClick={handleToggle}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              handleToggle();
            }
          }}
          aria-expanded={opened}
          className="relative h-[220px] w-full cursor-pointer select-none rounded-[6px] shadow-[0_24px_60px_rgba(20,16,10,0.28)] transition-colors duration-500"
          style={{ backgroundColor: theme.hex }}
        >
          <div
            className="pointer-events-none absolute inset-0 rounded-[6px] bg-cover bg-center opacity-35 mix-blend-soft-light"
            style={{ backgroundImage: `url(${theme.tex})` }}
          />

          {/* Rising letter card */}
          <div
            className={`atelier-card-pocket pointer-events-none absolute inset-x-4 top-3 h-44 rounded-[4px] border border-[#B08D57]/45 bg-[#FFFDF7] p-5 text-left shadow-md ${
              opened ? 'atelier-card-pocket--risen z-25' : 'z-10'
            }`}
          >
            <img
              src="/assets/flowers/peony-cluster.svg"
              alt=""
              aria-hidden="true"
              className="pointer-events-none absolute -right-3 -top-3 h-20 w-20 object-contain opacity-90"
            />
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#7C5C34]">{badgeText}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-xl italic text-[#221D17]">
              {titleText}
            </p>
            <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[#4A4136]">
              {sampleBody}
            </p>
          </div>

          {/* Front pocket */}
          <svg
            viewBox="0 0 360 220"
            className="pointer-events-none absolute inset-0 z-30 h-full w-full rounded-[6px]"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points="0,0 180,120 0,220" fill="rgba(0,0,0,0.14)" />
            <polygon points="360,0 180,120 360,220" fill="rgba(0,0,0,0.18)" />
            <polygon
              points="0,220 180,108 360,220"
              fill={theme.hex}
              stroke="rgba(244,236,221,0.22)"
              strokeWidth="1"
            />
          </svg>

          {/* Two-sided 3D Top Flap */}
          <div
            className={`atelier-flap pointer-events-none absolute inset-x-0 top-0 h-[126px] ${
              opened ? 'atelier-flap--open z-15' : 'z-35'
            }`}
          >
            <svg
              viewBox="0 0 360 126"
              className="atelier-flap-face absolute inset-0 h-full w-full drop-shadow-md"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                points="0,0 360,0 180,126"
                fill={theme.hex}
                stroke="rgba(244,236,221,0.28)"
                strokeWidth="1"
              />
            </svg>
            <svg
              viewBox="0 0 360 126"
              className="atelier-flap-back absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon points="0,0 360,0 180,126" fill={theme.hex} />
              <polygon
                points="16,4 344,4 180,116"
                fill="#F4ECDD"
                stroke="#B08D57"
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* Wax Seal */}
          <div
            className={`absolute left-1/2 top-[108px] z-40 -translate-x-1/2 -translate-y-1/2 transition-all duration-400 ${
              opened ? 'scale-125 opacity-0' : ''
            }`}
          >
            <img
              src={theme.seal}
              alt="Wax seal"
              className="atelier-seal-pulse h-16 w-16 object-contain"
            />
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-2">
          {DEMO_THEMES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setThemeIdx(idx)}
              aria-label={item.id}
              className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                themeIdx === idx
                  ? 'scale-115 border-[var(--color-accent-gold)] ring-2 ring-[var(--color-accent-gold)]/40'
                  : 'border-black/20 opacity-75 hover:opacity-100'
              }`}
              style={{ backgroundColor: item.hex }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={handleToggle}
          className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
        >
          {opened ? replayLabel : tapPrompt}
        </button>
      </div>
    </div>
  );
}
