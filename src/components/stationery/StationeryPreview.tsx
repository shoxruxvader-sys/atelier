'use client';

import React from 'react';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getLetterBackground } from '@/components/stationery/letter-backgrounds';

export const PAPER_COLORS = [
  { hex: '#F4ECDD', label: 'Warm Ivory', labelKey: 'paperToneIvory', ink: '#221D17', muted: '#5D5245' },
  { hex: '#FFFDF7', label: 'Cotton White', labelKey: 'paperToneCotton', ink: '#221D17', muted: '#5D5245' },
  { hex: '#EFE6D5', label: 'Aged Parchment', labelKey: 'paperToneParchment', ink: '#2B2219', muted: '#655748' },
  { hex: '#ECE5D2', label: 'Linen Cream', labelKey: 'paperToneLinen', ink: '#221D17', muted: '#5D5245' },
  { hex: '#101728', label: 'Midnight Ink', labelKey: 'paperToneMidnight', ink: '#F4ECDD', muted: '#B6B0A4' },
] as const;

export function getPaperPalette(paperColor?: string) {
  const found = PAPER_COLORS.find(
    (c) => c.hex.toLowerCase() === (paperColor ?? '#F4ECDD').toLowerCase(),
  );
  return found ?? PAPER_COLORS[0];
}

export function getFontFamily(fontId?: string): string {
  switch (fontId) {
    case 'ebgaramond':
      return 'var(--font-eb-garamond), Georgia, serif';
    case 'marck':
      return 'var(--font-script), Georgia, serif';
    case 'cormorant':
    default:
      return 'var(--font-display), Georgia, serif';
  }
}

interface StationeryPreviewProps {
  config: CreationConfig;
  sampleGreeting: string;
  sampleBody: string;
  sampleSignature: string;
  hideEnvelope?: boolean;
}

export function StationeryPreview({
  config,
  sampleGreeting,
  sampleBody,
  sampleSignature,
  hideEnvelope = false,
}: StationeryPreviewProps) {
  const palette = getPaperPalette(config.stationery.paperColor);
  const envelopeColor = config.stationery.envelopeColor || '#6f7a3a';
  const sealId = config.stationery.sealId || 'seal0';
  const paperId = config.stationery.paperId || 'classic';
  const fontFamily = getFontFamily(config.stationery.fontId);
  const floralBg = getLetterBackground(paperId);

  const greeting = config.content.recipient.trim() || sampleGreeting;
  const body = config.content.body.trim() || sampleBody;
  const signature = config.content.signature.trim() || sampleSignature;

  return (
    <div className="space-y-5">
      {/* Patterned-liner Envelope & Larger Wax Seal Medallion */}
      {!hideEnvelope && (
        <div className="relative mx-auto w-full max-w-sm pt-12">
          <svg
            viewBox="0 0 320 110"
            className="pointer-events-none absolute inset-x-0 top-0 h-16 w-full drop-shadow-sm"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <defs>
              <pattern id="linerStripes" width="16" height="16" patternUnits="userSpaceOnUse">
                <rect width="16" height="16" fill="#f5dce0" />
                <rect width="8" height="16" fill="#6a1628" fillOpacity="0.24" />
              </pattern>
              <clipPath id="flapTriangle">
                <polygon points="8,110 160,6 312,110" />
              </clipPath>
            </defs>
            <polygon points="0,110 160,0 320,110" fill={envelopeColor} />
            <g clipPath="url(#flapTriangle)">
              <rect x="0" y="0" width="320" height="110" fill="url(#linerStripes)" />
              <circle cx="160" cy="54" r="18" fill="#e9b9c0" fillOpacity="0.88" />
              <circle cx="160" cy="54" r="9" fill="#6a1628" fillOpacity="0.45" />
              <circle cx="110" cy="86" r="14" fill="#e9b9c0" fillOpacity="0.82" />
              <circle cx="210" cy="86" r="14" fill="#e9b9c0" fillOpacity="0.82" />
            </g>
          </svg>

          <div
            className="relative flex h-36 w-full items-center justify-center overflow-hidden rounded-b-[14px] border-2 border-[var(--sticker-edge)] shadow-[var(--sticker-shadow)]"
            style={{ backgroundColor: envelopeColor }}
          >
            <svg
              viewBox="0 0 320 144"
              className="pointer-events-none absolute inset-0 h-full w-full opacity-30"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 0 L160 86 L320 0" fill="none" stroke="#f1e6d6" strokeWidth="1.4" />
              <path d="M0 144 L125 68 M320 144 L195 68" fill="none" stroke="#f1e6d6" strokeWidth="1" />
            </svg>

            <div className="atelier-seal-pulse relative z-10 flex h-20 w-20 items-center justify-center rounded-full bg-[#e9b9c0]/25 ring-2 ring-[#b79a62]/65">
              <img
                src={`/assets/seals/${sealId}.webp`}
                alt={sealId}
                className="h-16 w-16 object-contain drop-shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Letter Card Preview: 9:16 Floral Background Template OR Ornate Arch Paper */}
      {floralBg ? (
        <div
          className="mx-auto w-full max-w-[270px] rounded-[16px] p-2 transition-colors duration-400"
          style={{ backgroundColor: floralBg.pageBackdrop ?? 'transparent' }}
        >
          <div
            data-letter-template={floralBg.id}
            className="relative aspect-[9/16] w-full overflow-hidden rounded-[12px] border border-[var(--color-gold)]/55 shadow-[var(--sticker-shadow)]"
            style={{
              backgroundColor: floralBg.pageBackdrop ?? '#f4ecdd',
              color: floralBg.textColor,
              fontFamily,
            }}
          >
            {/* Crossfading + Slow Ken Burns real floral background image */}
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

            {/* User-placed flower decorations */}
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
                    className="pointer-events-none absolute object-contain opacity-95"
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

            {/* Per-template Safe Area (long letters scroll cleanly inside) */}
            <div
              className="absolute z-20 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain pr-1"
              style={{
                top: floralBg.safeArea.top,
                right: floralBg.safeArea.right,
                bottom: floralBg.safeArea.bottom,
                left: floralBg.safeArea.left,
              }}
            >
              <div className="my-auto min-w-0 space-y-2.5 text-center">
                {config.content.title.trim() && (
                  <p className="font-script-accent break-words [overflow-wrap:anywhere] text-2xl leading-snug" style={{ color: floralBg.textColor }}>
                    {config.content.title}
                  </p>
                )}
                <p className="break-words [overflow-wrap:anywhere] text-sm font-medium italic" style={{ color: floralBg.mutedColor }}>
                  {greeting}
                </p>
                <p className="whitespace-pre-line break-words [overflow-wrap:anywhere] text-left text-[14px] leading-relaxed">
                  {body}
                </p>
                <p className="break-words [overflow-wrap:anywhere] pt-1 text-right font-script-accent text-xl" style={{ color: floralBg.mutedColor }}>
                  — {signature}
                </p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div
          key={paperId}
          className="ornate-arch-sheet atelier-bg-crossfade relative mx-auto w-full max-w-sm overflow-hidden px-7 pb-7 pt-12 transition-colors"
          style={{
            backgroundColor: palette.hex,
            color: palette.ink,
            fontFamily,
            backgroundImage:
              paperId === 'ruled'
                ? `repeating-linear-gradient(transparent, transparent 27px, ${palette.ink}18 28px)`
                : undefined,
          }}
        >
          <svg
            viewBox="0 0 120 22"
            aria-hidden="true"
            className="pointer-events-none mx-auto mb-3 h-5 w-24 opacity-70"
          >
            <path
              d="M8 12 Q34 2 60 12 Q86 2 112 12"
              fill="none"
              stroke="#b79a62"
              strokeWidth="1.3"
            />
            <circle cx="60" cy="11" r="3" fill="#b79a62" />
          </svg>

          {paperId === 'lace' && (
            <div
              className="pointer-events-none absolute inset-3.5 rounded-t-[124px] rounded-b-[8px] border border-dashed opacity-40"
              style={{ borderColor: palette.ink }}
              aria-hidden="true"
            />
          )}
          {paperId === 'eastern' && (
            <div
              className="pointer-events-none absolute inset-3.5 rounded-t-[124px] rounded-b-[8px] border-2 opacity-50"
              style={{ borderColor: '#b79a62' }}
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
                  className="pointer-events-none absolute object-contain opacity-90"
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

          <div className="relative z-10 min-w-0 space-y-3 text-center">
            {config.content.title.trim() && (
              <p className="font-script-accent break-words [overflow-wrap:anywhere] text-2xl" style={{ color: palette.ink }}>
                {config.content.title}
              </p>
            )}
            <p className="break-words [overflow-wrap:anywhere] text-sm italic" style={{ color: palette.muted }}>
              {greeting}
            </p>
            <p className="line-clamp-5 whitespace-pre-line break-words [overflow-wrap:anywhere] text-left text-base leading-7">{body}</p>
            <p className="break-words [overflow-wrap:anywhere] pt-2 text-right font-script-accent text-xl" style={{ color: palette.muted }}>
              — {signature}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
