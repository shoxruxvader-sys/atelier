'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';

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

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const palette = getPaperPalette(config.stationery.paperColor);
  const paperId = config.stationery.paperId || 'classic';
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

  const togglePlay = async () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    }
  };

  const toggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  return (
    <div className="relative mx-auto w-full max-w-2xl py-4">
      {config.music.type === 'uploaded' && config.music.mediaId && (
        <audio
          ref={audioRef}
          src={`/api/v1/media/${config.music.mediaId}`}
          loop
          preload="metadata"
          onEnded={() => setIsPlaying(false)}
        />
      )}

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

                {/* Rising letter card inside envelope (z-25 when opening so it glides in front of open liner) */}
                <div
                  className={`atelier-card-pocket pointer-events-none absolute inset-x-5 top-3 rounded-[4px] border border-[#B08D57]/45 p-5 text-left shadow-md ${
                    stage === 'opening' ? 'atelier-card-pocket--risen z-25' : 'z-10'
                  } h-44`}
                  style={{ backgroundColor: palette.hex, color: palette.ink, fontFamily }}
                >
                  <p className="text-[10px] uppercase tracking-[0.22em] text-[#7C5C34]">
                    {config.occasion}
                  </p>
                  <p className="mt-2 truncate text-lg italic" style={{ color: palette.muted }}>
                    {config.content.recipient || t('sealedForYou')}
                  </p>
                  <p className="mt-1 line-clamp-2 text-sm opacity-80">
                    {config.content.body || '…'}
                  </p>
                </div>

                {/* Envelope front pocket */}
                <svg
                  viewBox="0 0 420 250"
                  className="pointer-events-none absolute inset-0 z-30 h-full w-full rounded-[6px]"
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

                {/* Two-sided 3D Animated Top Flap (drops to z-15 once open) */}
                <div
                  className={`atelier-flap pointer-events-none absolute inset-x-0 top-0 h-[142px] ${
                    stage === 'opening' ? 'atelier-flap--open z-15' : 'z-35'
                  }`}
                >
                  {/* Outer flap */}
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
                  {/* Inner gold-bordered ivory liner */}
                  <svg
                    viewBox="0 0 420 142"
                    className="atelier-flap-back absolute inset-0 h-full w-full"
                    preserveAspectRatio="none"
                    aria-hidden="true"
                  >
                    <polygon points="0,0 420,0 210,142" fill={envelopeColor} />
                    <polygon
                      points="18,4 402,4 210,132"
                      fill="#F4ECDD"
                      stroke="#B08D57"
                      strokeWidth="1"
                    />
                  </svg>
                </div>

                {/* Wax Seal */}
                <div
                  className={`absolute left-1/2 top-[122px] z-40 -translate-x-1/2 -translate-y-1/2 transition-all duration-400 ${
                    stage === 'opening' ? 'scale-125 opacity-0' : ''
                  }`}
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
              className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-6 py-2.5 text-xs font-medium uppercase tracking-wider text-white shadow-sm hover:opacity-90 cursor-pointer"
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReplay}
              className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
            >
              ↺ {t('replayOpening')}
            </button>

            {config.music.type === 'uploaded' && config.music.mediaId && (
              <div className="inline-flex items-center gap-3 rounded-full border border-[#B08D57]/40 bg-[#1B2438] px-3.5 py-1.5 text-xs text-[#F4ECDD] shadow-md">
                <span
                  className={`inline-block h-5 w-5 rounded-full border border-[#B08D57] bg-gradient-to-tr from-[#101728] via-[#2C3854] to-[#B08D57]/60 ${
                    isPlaying ? 'atelier-vinyl-spin' : ''
                  }`}
                />
                <button
                  type="button"
                  onClick={togglePlay}
                  className="font-medium tracking-wide cursor-pointer"
                >
                  {isPlaying ? t('pauseMusic') : t('playMusic')}
                </button>
                <span className="opacity-30">|</span>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="opacity-80 hover:opacity-100 cursor-pointer"
                >
                  {isMuted ? t('unmuteMusic') : t('muteMusic')}
                </button>
              </div>
            )}

            {config.music.type === 'external' && config.music.externalUrl && (
              <a
                href={config.music.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-[#B08D57]/40 bg-[#1B2438] px-4 py-1.5 text-xs text-[#F4ECDD] shadow-sm hover:opacity-90"
              >
                <span>♪</span>
                <span>{t('openExternalMusic')}</span>
              </a>
            )}
          </div>

          <article
            className="relative mx-auto min-h-[500px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] px-8 py-14 shadow-[var(--shadow-card)] sm:px-14"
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

            <div className="relative z-20 mx-auto max-w-prose space-y-5">
              {config.content.recipient && (
                <p className="text-lg italic" style={{ color: palette.muted }}>
                  {config.content.recipient}
                </p>
              )}

              {config.content.title && (
                <h2 className="text-3xl font-semibold tracking-tight">{config.content.title}</h2>
              )}

              <div className="whitespace-pre-wrap text-xl leading-8">
                {config.content.body || (isPreview ? '—' : '')}
              </div>

              {config.content.signature && (
                <p className="pt-4 text-right text-lg italic" style={{ color: palette.muted }}>
                  — {config.content.signature}
                </p>
              )}
            </div>
          </article>
        </div>
      )}
    </div>
  );
}
