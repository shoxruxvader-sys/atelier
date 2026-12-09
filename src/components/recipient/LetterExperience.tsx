'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';

interface LetterExperienceProps {
  config: CreationConfig;
  isPreview?: boolean;
}

export function LetterExperience({ config, isPreview = false }: LetterExperienceProps) {
  const t = useTranslations('recipient');
  const preset = config.opening.preset ?? 'classic-envelope';
  const [stage, setStage] = useState<'sealed' | 'opening' | 'opened'>('sealed');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const palette = getPaperPalette(config.stationery.paperColor);
  const paperId = config.stationery.paperId || 'classic';
  const fontFamily = getFontFamily(config.stationery.fontId);
  const envelopeColor = config.stationery.envelopeColor || '#1B2438';
  const sealId = config.stationery.sealId || 'seal0';

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced && preset === 'minimal-reveal') {
      setStage('opened');
    }
  }, [preset]);

  const handleOpen = () => {
    if (stage !== 'sealed') return;
    if (preset === 'minimal-reveal') {
      setStage('opened');
      return;
    }
    setStage('opening');
    window.setTimeout(() => {
      setStage('opened');
    }, 750);
  };

  const handleSkip = () => {
    setStage('opened');
  };

  const handleReplay = () => {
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
      {/* Hidden audio element (manual playback only, never autoplays) */}
      {config.music.type === 'uploaded' && config.music.mediaId && (
        <audio
          ref={audioRef}
          src={`/api/v1/media/${config.music.mediaId}`}
          loop
          preload="metadata"
          onEnded={() => setIsPlaying(false)}
        />
      )}

      {/* Sealed / Opening Stage */}
      {stage !== 'opened' ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          {preset === 'classic-envelope' && (
            <button
              type="button"
              onClick={handleOpen}
              className={`group relative flex h-64 w-full max-w-md flex-col items-center justify-center overflow-hidden rounded-[var(--radius-card)] border border-black/15 shadow-[var(--shadow-card)] transition-transform duration-700 cursor-pointer ${
                stage === 'opening' ? 'scale-105 opacity-0' : 'hover:-translate-y-0.5'
              }`}
              style={{ backgroundColor: envelopeColor }}
              aria-label={t('breakSeal')}
            >
              <svg
                viewBox="0 0 400 256"
                className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d="M0 0 L200 140 L400 0" fill="none" stroke="#F4ECDD" strokeWidth="1.4" />
                <path d="M0 256 L150 112 M400 256 L250 112" fill="none" stroke="#F4ECDD" strokeWidth="1" />
              </svg>

              <img
                src={`/assets/seals/${sealId}.webp`}
                alt={sealId}
                className="relative z-10 h-20 w-20 object-contain drop-shadow-lg transition-transform duration-500 group-hover:scale-105"
              />
              <span className="relative z-10 mt-4 text-xs uppercase tracking-[0.2em] text-[#F4ECDD]/90">
                {config.content.recipient || t('sealedForYou')}
              </span>
            </button>
          )}

          {preset === 'unfolding-stationery' && (
            <button
              type="button"
              onClick={handleOpen}
              className={`relative flex h-64 w-full max-w-md flex-col items-center justify-center rounded-[var(--radius-card)] border border-[var(--color-border)] p-8 shadow-[var(--shadow-card)] transition-all duration-700 cursor-pointer ${
                stage === 'opening' ? 'scale-y-110 opacity-0' : 'hover:-translate-y-0.5'
              }`}
              style={{ backgroundColor: palette.hex, color: palette.ink, fontFamily }}
              aria-label={t('unfoldLetter')}
            >
              <div className="mb-4 h-px w-24 opacity-30" style={{ backgroundColor: palette.ink }} />
              <img
                src={`/assets/seals/${sealId}.webp`}
                alt={sealId}
                className="h-14 w-14 object-contain"
              />
              <p className="mt-4 text-lg italic" style={{ color: palette.muted }}>
                {config.content.recipient || t('sealedForYou')}
              </p>
              <div className="mt-4 h-px w-24 opacity-30" style={{ backgroundColor: palette.ink }} />
            </button>
          )}

          {preset === 'minimal-reveal' && (
            <button
              type="button"
              onClick={handleOpen}
              className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] px-10 py-12 text-center shadow-sm transition-colors hover:bg-[var(--color-surface-muted)]/40 cursor-pointer"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
                {config.occasion}
              </p>
              <p className="mt-3 font-[family-name:var(--font-display)] text-2xl">
                {config.content.recipient || t('sealedForYou')}
              </p>
              <p className="mt-4 text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
                {t('openLetter')}
              </p>
            </button>
          )}

          <div className="mt-5 flex items-center gap-4">
            <button
              type="button"
              onClick={handleOpen}
              className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-5 py-2 text-xs font-medium uppercase tracking-wider text-white cursor-pointer"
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
        /* Opened Stationery View */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleReplay}
              className="text-xs text-[var(--color-text-secondary)] underline cursor-pointer"
            >
              {t('replayOpening')}
            </button>

            {/* Manual Music Control */}
            {config.music.type === 'uploaded' && config.music.mediaId && (
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs shadow-sm">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="font-medium text-[var(--color-accent)] cursor-pointer"
                >
                  {isPlaying ? t('pauseMusic') : t('playMusic')}
                </button>
                <span className="text-[var(--color-border)]">|</span>
                <button
                  type="button"
                  onClick={toggleMute}
                  className="text-[var(--color-text-secondary)] cursor-pointer"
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
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs text-[var(--color-accent)] hover:underline"
              >
                ♪ {t('openExternalMusic')}
              </a>
            )}
          </div>

          <article
            className="relative mx-auto min-h-[460px] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] px-8 py-14 shadow-[var(--shadow-card)] sm:px-14"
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

            {/* Placed Decorations (normalized 0..1 coordinates) */}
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
                    className="pointer-events-none absolute object-contain"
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

            {/* Letter Content */}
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
