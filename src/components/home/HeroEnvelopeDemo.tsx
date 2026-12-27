'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';

interface HeroEnvelopeDemoProps {
  badgeText: string;
  titleText: string;
  sampleBody: string;
  tapPrompt: string;
  replayLabel: string;
}

const DEMO_THEMES = [
  { id: 'burgundy', hex: '#58121E', tex: '/assets/textures/texRed.webp', seal: '/assets/seals/seal0.webp' },
  { id: 'navy', hex: '#1B2438', tex: '/assets/textures/texNavy.webp', seal: '/assets/seals/seal2.webp' },
  { id: 'olive', hex: '#3D4B34', tex: '/assets/textures/texGreen.webp', seal: '/assets/seals/seal4.webp' },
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
  const [nearViewport, setNearViewport] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const theme = DEMO_THEMES[themeIdx];

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setNearViewport(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNearViewport(true);
          observer.disconnect();
        }
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const handleToggle = () => {
    if (!opened && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(12);
    }
    setOpened((v) => !v);
  };

  return (
    <div ref={containerRef} className="flex flex-col items-center">
      <div className="atelier-perspective relative w-full max-w-[380px] pt-24">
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
          className="relative h-[230px] w-full cursor-pointer select-none rounded-[6px] shadow-[0_20px_48px_rgba(10,4,6,0.4)] transition-colors duration-300"
          style={{ backgroundColor: theme.hex }}
        >
          {/* Paper texture overlay (loads when within 300px of viewport) */}
          <div
            className="pointer-events-none absolute inset-0 rounded-[6px] bg-cover bg-center opacity-35 mix-blend-soft-light"
            style={{ backgroundImage: nearViewport ? `url(${theme.tex})` : undefined, zIndex: 5 }}
          />

          {/* Rising letter card (zIndex 15: in front of open flap zIndex 8, behind front pocket zIndex 25) */}
          <div
            className={`atelier-card-pocket pointer-events-none absolute inset-x-4 top-3 h-48 rounded-[4px] border border-[#B08D57]/55 bg-[#FFFDF7] p-5 text-left shadow-lg ${
              opened ? 'atelier-card-pocket--risen' : ''
            }`}
            style={{ zIndex: 15 }}
          >
            <Image
              src="/assets/flowers/watercolor-peony-bouquet.webp"
              alt=""
              aria-hidden="true"
              width={80}
              height={80}
              sizes="80px"
              loading="lazy"
              className="pointer-events-none absolute -right-2 -top-2 h-20 w-20 object-contain opacity-95"
            />
            <p className="text-[10px] uppercase tracking-[0.22em] text-[#7C5C34]">{badgeText}</p>
            <p className="mt-2 font-[family-name:var(--font-display)] text-xl italic text-[#221D17]">
              {titleText}
            </p>
            <p className="mt-1.5 line-clamp-3 pr-14 text-xs leading-relaxed text-[#4A4136]">
              {sampleBody}
            </p>
          </div>

          {/* Front pocket (zIndex 25) */}
          <svg
            viewBox="0 0 380 230"
            className="pointer-events-none absolute inset-0 h-full w-full rounded-[6px]"
            style={{ zIndex: 25 }}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points="0,0 190,126 0,230" fill="rgba(0,0,0,0.16)" />
            <polygon points="380,0 190,126 380,230" fill="rgba(0,0,0,0.22)" />
            <polygon
              points="0,230 190,114 380,230"
              fill={theme.hex}
              stroke="rgba(244,236,221,0.22)"
              strokeWidth="1"
            />
          </svg>

          {/* Botanical white calla sprig tucked on right edge */}
          <Image
            src="/assets/flowers/watercolor-white-calla.webp"
            alt=""
            aria-hidden="true"
            width={100}
            height={160}
            sizes="100px"
            loading="lazy"
            className="pointer-events-none absolute -bottom-10 -right-8 h-40 w-auto object-contain transition-transform duration-300"
            style={{
              zIndex: 32,
              transform: opened ? 'rotate(6deg) translateY(4px)' : 'rotate(0deg)',
            }}
          />

          {/* Two-sided 3D Top Flap (zIndex 35 closed -> zIndex 8 open behind rising card) */}
          <div
            className={`atelier-flap pointer-events-none absolute inset-x-0 top-0 h-[132px] ${
              opened ? 'atelier-flap--open' : ''
            }`}
            style={{ zIndex: opened ? 8 : 35 }}
          >
            <svg
              viewBox="0 0 380 132"
              className="atelier-flap-face absolute inset-0 h-full w-full drop-shadow-md"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon
                points="0,0 380,0 190,132"
                fill={theme.hex}
                stroke="rgba(244,236,221,0.28)"
                strokeWidth="1"
              />
            </svg>
            <svg
              viewBox="0 0 380 132"
              className="atelier-flap-back absolute inset-0 h-full w-full"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <polygon points="0,0 380,0 190,132" fill={theme.hex} />
              <polygon
                points="16,4 364,4 190,122"
                fill="#F4ECDD"
                stroke="#B08D57"
                strokeWidth="1"
              />
            </svg>
          </div>

          {/* Clean Wax Seal (zIndex 45) */}
          <div
            className={`pointer-events-none absolute left-1/2 top-[116px] -translate-x-1/2 -translate-y-1/2 transition-all duration-400 ${
              opened ? 'scale-125 opacity-0' : 'opacity-100'
            }`}
            style={{ zIndex: 45 }}
          >
            <Image
              src={theme.seal}
              alt="Wax seal"
              width={64}
              height={64}
              sizes="64px"
              loading="lazy"
              className="atelier-seal-pulse h-16 w-16 object-contain"
            />
          </div>
        </div>
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <div className="flex items-center gap-2">
          {DEMO_THEMES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setThemeIdx(idx)}
              aria-label={item.id}
              className={`h-5 w-5 rounded-full border transition-transform cursor-pointer ${
                themeIdx === idx
                  ? 'scale-115 border-[#F4ECDD] ring-2 ring-[#C9A96E]/60'
                  : 'border-white/30 opacity-80 hover:opacity-100'
              }`}
              style={{ backgroundColor: item.hex }}
            />
          ))}
        </div>
        <button
          type="button"
          onClick={handleToggle}
          className="rounded-full border border-[#F4ECDD]/35 px-4 py-1 text-xs text-[#F4ECDD] hover:bg-white/10 cursor-pointer"
        >
          {opened ? replayLabel : tapPrompt}
        </button>
      </div>
    </div>
  );
}
