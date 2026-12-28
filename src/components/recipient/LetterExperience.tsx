'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CreationConfig } from '@/lib/validation/creation';
import { LetterCanvas } from '@/components/letter/LetterCanvas';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';
import { getLetterBackground } from '@/components/stationery/letter-backgrounds';
import { SongPlayer, type SongPlayerHandle } from '@/components/recipient/SongPlayer';
import { LetterReplyCard } from '@/components/recipient/LetterReplyCard';
import { ViralCreateCta } from '@/components/recipient/ViralCreateCta';
import { resolveSealImageUrl } from '@/lib/catalog/seals';

function getEnvelopeTexture(hex?: string): string {
  const lower = (hex ?? '#1B2438').toLowerCase();
  if (lower === '#4a553b' || lower === '#25422f') return '/assets/textures/texGreen.webp';
  if (lower === '#6a2230') return '/assets/textures/texRed.webp';
  return '/assets/textures/texNavy.webp';
}

interface LetterExperienceProps {
  config: CreationConfig;
  isPreview?: boolean;
  slug?: string;
  shareSlug?: string;
  isDemo?: boolean;
}

export function LetterExperience({
  config,
  isPreview = false,
  slug,
  shareSlug,
  isDemo = false,
}: LetterExperienceProps) {
  const t = useTranslations('recipient');
  const preset = config.opening.preset ?? 'classic-envelope';
  const [stage, setStage] = useState<'sealed' | 'opening' | 'opened'>('sealed');

  const songPlayerRef = useRef<SongPlayerHandle | null>(null);
  const timerRef = useRef<number | null>(null);

  const palette = getPaperPalette(config.stationery.paperColor);
  const paperId = config.stationery.paperId || 'classic';
  const floralBg = getLetterBackground(paperId);
  const fontFamily = getFontFamily(config.stationery.fontId);
  const envelopeColor = config.stationery.envelopeColor || '#1B2438';
  const envelopeTexture = getEnvelopeTexture(envelopeColor);
  const sealId = config.stationery.sealId || 'seal0';
  const sealImageUrl = resolveSealImageUrl(sealId);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isPreview && slug && sessionStorage.getItem(`atelier_opened_${slug}`) === '1') {
      setStage('opened');
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced && preset === 'minimal-reveal') {
      setStage('opened');
    }
  }, [isPreview, preset, slug]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const markOpened = () => {
    if (!isPreview && slug && typeof window !== 'undefined') {
      sessionStorage.setItem(`atelier_opened_${slug}`, '1');
    }
    setStage('opened');
  };

  const handleOpen = () => {
    if (stage !== 'sealed') return;
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate?.(15);
    }
    // Attempt starting attached song inside the user's envelope-open tap gesture
    if (config.music.type === 'uploaded' && config.music.mediaId) {
      void songPlayerRef.current?.tryPlayFromGesture();
    }
    if (preset === 'minimal-reveal') {
      markOpened();
      return;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      markOpened();
      return;
    }
    setStage('opening');
    timerRef.current = window.setTimeout(() => {
      markOpened();
    }, 1050);
  };

  const handleSkip = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    markOpened();
  };

  const handleReplay = () => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setStage('sealed');
  };

  return (
    <div className="relative mx-auto w-full max-w-2xl py-4">
      {stage !== 'opened' ? (
        <div className="flex flex-col items-center justify-center py-10 text-center">
          {/* 1. Classic 3D Flap + Inner Liner + Card Slide-Out */}
          {preset === 'classic-envelope' && (
            <div className="atelier-perspective relative mx-auto w-full max-w-[420px] pt-20">
              <div
                onClick={handleOpen}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpen();
                  }
                }}
                aria-label={t('breakSeal')}
                className="group relative h-[250px] w-full cursor-pointer select-none rounded-[6px] shadow-[0_24px_60px_rgba(20,16,10,0.28)]"
                style={{ backgroundColor: envelopeColor }}
              >
                <div
                  className="pointer-events-none absolute inset-0 rounded-[6px] bg-cover bg-center opacity-35 mix-blend-soft-light"
                  style={{ backgroundImage: `url(${envelopeTexture})` }}
                />

                <div
                  className={`atelier-card-pocket pointer-events-none absolute inset-x-5 top-3 rounded-[4px] border border-[#8A6634]/55 bg-cover bg-center p-5 text-left shadow-md ${
                    stage === 'opening' ? 'atelier-card-pocket--risen' : ''
                  } h-44`}
                  style={{
                    backgroundColor: floralBg ? (floralBg.pageBackdrop ?? '#e8d7b4') : palette.hex,
                    backgroundImage: floralBg ? `url(${floralBg.imageUrl})` : undefined,
                    color: floralBg ? floralBg.textColor : palette.ink,
                    fontFamily,
                    zIndex: 15,
                  }}
                >
                  <p
                    className="text-[10px] uppercase tracking-[0.22em]"
                    style={{ color: floralBg ? floralBg.mutedColor : '#7C5C34' }}
                  >
                    {config.occasion}
                  </p>
                  <p
                    className="mt-2 truncate text-lg italic"
                    style={{ color: floralBg ? floralBg.mutedColor : palette.muted }}
                  >
                    {config.content.recipient || t('sealedForYou')}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm opacity-80">
                    {config.content.body || '…'}
                  </p>
                </div>

                {/* Hemp twine binding that parts when the seal breaks */}
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-0 top-[121px] h-[2px] bg-[#6e4e2e]/75 transition-opacity duration-300 ${
                    stage === 'opening' ? 'opacity-0' : 'opacity-100'
                  }`}
                  style={{ zIndex: 38 }}
                />

                <svg
                  viewBox="0 0 420 250"
                  className="pointer-events-none absolute inset-0 h-full w-full rounded-[6px]"
                  style={{ zIndex: 25 }}
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <polygon points="0,0 210,136 0,250" fill="rgba(0,0,0,0.14)" />
                  <polygon points="420,0 210,136 420,250" fill="rgba(0,0,0,0.18)" />
                  <polygon
                    points="0,250 210,122 420,250"
                    fill={envelopeColor}
                    stroke="rgba(244,236,221,0.22)"
                    strokeWidth="1"
                  />
                </svg>

                <div
                  className={`atelier-flap pointer-events-none absolute inset-x-0 top-0 h-[142px] ${
                    stage === 'opening' ? 'atelier-flap--open' : ''
                  }`}
                  style={{ zIndex: stage === 'opening' ? 8 : 35 }}
                >
                  <svg
                    viewBox="0 0 420 142"
                    className="atelier-flap-face absolute inset-0 h-full w-full drop-shadow-md"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <polygon
                      points="0,0 420,0 210,142"
                      fill={envelopeColor}
                      stroke="rgba(244,236,221,0.28)"
                      strokeWidth="1"
                    />
                  </svg>
                  <svg
                    viewBox="0 0 420 142"
                    className="atelier-flap-back absolute inset-0 h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <polygon points="0,0 420,0 210,142" fill={envelopeColor} />
                    <polygon
                      points="18,4 402,4 210,132"
                      fill="#E8D7B4"
                      stroke="#8A6634"
                      strokeWidth="1.2"
                    />
                    <line x1="210" y1="4" x2="210" y2="132" stroke="#4F3320" strokeOpacity="0.16" strokeWidth="1" />
                  </svg>
                </div>

                <div
                  className={`pointer-events-none absolute left-1/2 top-[122px] -translate-x-1/2 -translate-y-1/2 ${
                    stage === 'opening' ? 'atelier-seal-cracking' : ''
                  }`}
                  style={{ zIndex: 45 }}
                >
                  <img
                    src={sealImageUrl}
                    alt={sealId}
                    className="atelier-seal-pulse h-20 w-20 object-contain"
                  />
                </div>
              </div>

              <p className="mt-5 text-xs uppercase tracking-[0.22em] text-[var(--color-text-secondary)]">
                {config.content.recipient || t('sealedForYou')}
              </p>
            </div>
          )}

          {/* 2. 3D Unfolding Stationery */}
          {preset === 'unfolding-stationery' && (
            <div className="atelier-perspective mx-auto w-full max-w-[400px]">
              <button
                type="button"
                onClick={handleOpen}
                aria-label={t('unfoldLetter')}
                className="relative w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] shadow-[var(--shadow-card)] cursor-pointer"
                style={{ backgroundColor: palette.hex, color: palette.ink, fontFamily }}
              >
                <div
                  className={`atelier-unfold-panel border-b border-black/10 p-8 ${
                    stage === 'opening' ? '[transform:rotateX(165deg)] opacity-20' : ''
                  }`}
                  style={{ backgroundColor: palette.hex }}
                >
                  <img
                    src={sealImageUrl}
                    alt={sealId}
                    className="atelier-seal-pulse mx-auto h-16 w-16 object-contain"
                  />
                  <p className="mt-4 text-lg italic" style={{ color: palette.muted }}>
                    {config.content.recipient || t('sealedForYou')}
                  </p>
                </div>
                <div className="p-6 text-xs uppercase tracking-[0.22em] opacity-70">
                  {t('unfoldLetter')}
                </div>
              </button>
            </div>
          )}

          {/* 3. Minimal Editorial Reveal */}
          {preset === 'minimal-reveal' && (
            <button
              type="button"
              onClick={handleOpen}
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-12 py-14 text-center shadow-[var(--shadow-card)] transition-transform duration-300 hover:-translate-y-0.5 cursor-pointer"
            >
              <p className="text-xs uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
                {config.occasion}
              </p>
              <p className="mt-3 font-[family-name:var(--font-display)] text-3xl">
                {config.content.recipient || t('sealedForYou')}
              </p>
              <div className="mx-auto my-5 h-px w-16 bg-[var(--color-accent-gold)]/50" />
              <p className="text-xs uppercase tracking-widest text-[var(--color-text-secondary)]">
                {t('openLetter')}
              </p>
            </button>
          )}

          <div className="mt-7 flex items-center gap-4">
            <button
              type="button"
              onClick={handleOpen}
              className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-[var(--color-accent-contrast)] shadow-sm hover:opacity-90 cursor-pointer"
            >
              {t('openLetter')}
            </button>
            <button
              type="button"
              onClick={handleSkip}
              className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
            >
              {t('skipAnimation')}
            </button>
          </div>
        </div>
      ) : (
        <div className="atelier-perspective ancient-parchment-unfold space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReplay}
              className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
            >
              ↺ {t('replayOpening')}
            </button>
          </div>

          <div className="mx-auto w-full max-w-[460px]">
            <LetterCanvas
              config={config}
              fallbackBody={isPreview ? '—' : ''}
              animateBackground
            />
          </div>

          {shareSlug && !isPreview && !isDemo && (
            <LetterReplyCard shareSlug={shareSlug} />
          )}

          {!isPreview && <ViralCreateCta variant="light" className="mt-6" />}
        </div>
      )}

      {/* Single persistent SongPlayer (kept mounted so envelope tap can start audio in gesture) */}
      <div className={stage === 'opened' ? '' : 'sr-only'}>
        <SongPlayer
          ref={songPlayerRef}
          music={config.music}
          allowFloating={stage === 'opened'}
        />
      </div>
    </div>
  );
}
