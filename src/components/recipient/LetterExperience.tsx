'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';
import { getLetterBackground } from '@/components/stationery/letter-backgrounds';
import { SongPlayer, type SongPlayerHandle } from '@/components/recipient/SongPlayer';

/**
 * Tactile wax-seal & envelope-open micro-sound (inspired by WinterLetter / GiftFeels).
 * Synthesized softly via Web Audio API inside the user's tap gesture — zero audio files.
 */
function playEnvelopeOpenSound() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    // Gentle warm two-note harp/chime chord
    const notes = [523.25, 659.25]; // C5 -> E5
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.0001, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.045, now + i * 0.08 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.08 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.6);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore if audio context is unavailable or blocked
  }
}

function getEnvelopeTexture(hex?: string): string {
  const lower = (hex ?? '#1B2438').toLowerCase();
  if (lower === '#4a553b' || lower === '#25422f') return '/assets/textures/texGreen.png';
  if (lower === '#6a2230') return '/assets/textures/texRed.png';
  return '/assets/textures/texNavy.png';
}

interface LetterExperienceProps {
  config: CreationConfig;
  isPreview?: boolean;
  slug?: string;
}

export function LetterExperience({
  config,
  isPreview = false,
  slug,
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
    if (!reduced) {
      playEnvelopeOpenSound();
    }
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
                  className={`atelier-card-pocket pointer-events-none absolute inset-x-5 top-3 rounded-[4px] border border-[#B08D57]/45 bg-cover bg-center p-5 text-left shadow-md ${
                    stage === 'opening' ? 'atelier-card-pocket--risen' : ''
                  } h-44`}
                  style={{
                    backgroundColor: floralBg ? (floralBg.pageBackdrop ?? '#f4ecdd') : palette.hex,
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
                  <p className="mt-1 line-clamp-2 text-sm opacity-85">
                    {config.content.body || '…'}
                  </p>
                </div>

                {/* Vintage Postage Stamp Accent (Paperless Post / Greenvelope touch) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute right-3.5 top-3.5 flex h-11 w-9 flex-col items-center justify-center rounded-[2px] border border-dashed border-[#f1e6d6]/55 bg-[#f1e6d6]/12 text-[#f1e6d6]/80"
                  style={{ zIndex: 30 }}
                >
                  <span className="text-[8px] tracking-widest">✦</span>
                  <span className="mt-0.5 text-[6px] uppercase tracking-[0.14em]">POST</span>
                </div>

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
                    <defs>
                      <pattern id="atelier-envelope-liner" width="14" height="14" patternUnits="userSpaceOnUse">
                        <rect width="14" height="14" fill="#F4ECDD" />
                        <rect width="7" height="14" fill="#E9B9C0" fillOpacity="0.34" />
                      </pattern>
                    </defs>
                    <polygon points="0,0 420,0 210,142" fill={envelopeColor} />
                    <polygon
                      points="18,4 402,4 210,132"
                      fill="url(#atelier-envelope-liner)"
                      stroke="#B08D57"
                      strokeWidth="1.2"
                    />
                  </svg>
                </div>

                <div
                  className={`pointer-events-none absolute left-1/2 top-[122px] -translate-x-1/2 -translate-y-1/2 transition-all duration-400 ${
                    stage === 'opening' ? 'scale-125 opacity-0' : ''
                  }`}
                  style={{ zIndex: 45 }}
                >
                  <img
                    src={`/assets/seals/${sealId}.webp`}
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
                    src={`/assets/seals/${sealId}.webp`}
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
        <div className="atelier-letter-reveal space-y-5">
          <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReplay}
              className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
            >
              ↺ {t('replayOpening')}
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="font-label-sans inline-flex min-h-[36px] items-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)]/80 px-3.5 py-1 text-[11px] uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
            >
              ⎙ {t('saveKeepsake')}
            </button>
          </div>

          {floralBg ? (
            <div
              className="mx-auto w-full max-w-[440px] rounded-[20px] p-3 sm:p-5 transition-colors duration-400"
              style={{ backgroundColor: floralBg.pageBackdrop ?? 'transparent' }}
            >
              <article
                data-letter-template={floralBg.id}
                className="relative aspect-[9/16] w-full overflow-hidden rounded-[14px] border border-[var(--color-gold)]/55 shadow-[var(--shadow-card)]"
                style={{
                  backgroundColor: floralBg.pageBackdrop ?? '#f4ecdd',
                  color: floralBg.textColor,
                  fontFamily,
                }}
              >
                <div
                  key={floralBg.id}
                  aria-hidden="true"
                  className="atelier-bg-crossfade pointer-events-none absolute inset-0 overflow-hidden"
                >
                  <div
                    className="atelier-ken-burns h-full w-full bg-cover bg-center"
                    style={{ backgroundImage: `url(${floralBg.imageUrl})` }}
                  />
                </div>

                {[...config.decorations]
                  .sort((a, b) => a.zIndex - b.zIndex)
                  .map((item) => {
                    const src = resolveAssetUrl(item.assetId);
                    if (!src) return null;
                    return (
                      <img
                        key={item.id}
                        src={src}
                        alt=""
                        aria-hidden="true"
                        className="pointer-events-none absolute object-contain transition-transform duration-700"
                        style={{
                          left: `${item.x * 100}%`,
                          top: `${item.y * 100}%`,
                          width: `${item.width * 100}%`,
                          height: `${item.height * 100}%`,
                          zIndex: 5 + item.zIndex,
                          transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                        }}
                      />
                    );
                  })}

                <div
                  className="absolute z-20 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain pr-1"
                  style={{
                    top: floralBg.safeArea.top,
                    right: floralBg.safeArea.right,
                    bottom: floralBg.safeArea.bottom,
                    left: floralBg.safeArea.left,
                  }}
                >
                  <div className="my-auto min-w-0 space-y-4">
                    {config.content.recipient && (
                      <p className="break-words [overflow-wrap:anywhere] text-base font-medium italic sm:text-lg" style={{ color: floralBg.mutedColor }}>
                        {config.content.recipient}
                      </p>
                    )}

                    {config.content.title && (
                      <h2 className="font-script-accent break-words [overflow-wrap:anywhere] text-3xl leading-snug sm:text-4xl">
                        {config.content.title}
                      </h2>
                    )}

                    <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-base leading-7 sm:text-lg sm:leading-8">
                      {config.content.body || (isPreview ? '—' : '')}
                    </div>

                    {config.content.signature && (
                      <p className="break-words [overflow-wrap:anywhere] pt-2 text-right font-script-accent text-2xl" style={{ color: floralBg.mutedColor }}>
                        — {config.content.signature}
                      </p>
                    )}
                  </div>
                </div>
              </article>
            </div>
          ) : (
            <article
              className="relative mx-auto min-h-[500px] w-full rounded-[var(--radius-card)] border border-[var(--color-border)] px-8 py-14 shadow-[var(--shadow-card)] sm:px-14"
              style={{
                backgroundColor: palette.hex,
                color: palette.ink,
                fontFamily,
                backgroundImage:
                  paperId === 'ruled'
                    ? `repeating-linear-gradient(transparent, transparent 31px, ${palette.ink}18 32px)`
                    : undefined,
              }}
            >
              {paperId === 'lace' && (
                <div
                  className="pointer-events-none absolute inset-3.5 rounded-[var(--radius-control)] border border-dashed opacity-35"
                  style={{ borderColor: palette.ink }}
                  aria-hidden="true"
                />
              )}
              {paperId === 'eastern' && (
                <div
                  className="pointer-events-none absolute inset-3.5 border opacity-45"
                  style={{ borderColor: '#B89549' }}
                  aria-hidden="true"
                />
              )}

              {[...config.decorations]
                .sort((a, b) => a.zIndex - b.zIndex)
                .map((item) => {
                  const src = resolveAssetUrl(item.assetId);
                  if (!src) return null;
                  return (
                    <img
                      key={item.id}
                      src={src}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute object-contain transition-transform duration-700"
                      style={{
                        left: `${item.x * 100}%`,
                        top: `${item.y * 100}%`,
                        width: `${item.width * 100}%`,
                        height: `${item.height * 100}%`,
                        zIndex: 5 + item.zIndex,
                        transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                      }}
                    />
                  );
                })}

              <div className="relative z-20 mx-auto min-w-0 max-w-prose space-y-5">
                {config.content.recipient && (
                  <p className="break-words [overflow-wrap:anywhere] text-lg italic" style={{ color: palette.muted }}>
                    {config.content.recipient}
                  </p>
                )}

                {config.content.title && (
                  <h2 className="break-words [overflow-wrap:anywhere] text-3xl font-semibold tracking-tight">{config.content.title}</h2>
                )}

                <div className="whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-xl leading-8">
                  {config.content.body || (isPreview ? '—' : '')}
                </div>

                {config.content.signature && (
                  <p className="break-words [overflow-wrap:anywhere] pt-4 text-right text-lg italic" style={{ color: palette.muted }}>
                    — {config.content.signature}
                  </p>
                )}
              </div>
            </article>
          )}
        </div>
      )}

      {/* Single persistent SongPlayer (kept mounted so envelope tap can start audio in gesture) */}
      <div className={stage === 'opened' ? 'print:hidden' : 'sr-only'}>
        <SongPlayer
          ref={songPlayerRef}
          music={config.music}
          allowFloating={stage === 'opened'}
        />
      </div>

      {/* Tasteful Reply-Letter Viral Loop for Recipients (A Love Letter / GiftFeels pattern) */}
      {stage === 'opened' && !isPreview && (
        <div className="print:hidden mx-auto mt-10 max-w-md rounded-[var(--radius-card)] border border-dashed border-[var(--color-gold)]/55 bg-[var(--color-surface)]/75 px-6 py-5 text-center shadow-[var(--shadow-soft)]">
          <p className="text-sm text-[var(--color-text-secondary)]">
            {t('writeBackPrompt')}
          </p>
          <Link
            href="/create"
            className="font-label-sans mt-3 inline-flex min-h-[44px] items-center rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-5 py-2 text-xs font-medium uppercase tracking-wider text-[var(--color-accent-contrast)] shadow-sm hover:opacity-90"
          >
            {t('writeBackCta')} →
          </Link>
        </div>
      )}
    </div>
  );
}
