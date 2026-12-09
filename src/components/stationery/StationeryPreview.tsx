'use client';

import React from 'react';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';

export const PAPER_COLORS = [
  { hex: '#F4ECDD', label: 'Warm Ivory', ink: '#221D17', muted: '#5D5245' },
  { hex: '#FFFDF7', label: 'Cotton White', ink: '#221D17', muted: '#5D5245' },
  { hex: '#EFE6D5', label: 'Aged Parchment', ink: '#2B2219', muted: '#655748' },
  { hex: '#ECE5D2', label: 'Linen Cream', ink: '#221D17', muted: '#5D5245' },
  { hex: '#101728', label: 'Midnight Ink', ink: '#F4ECDD', muted: '#B6B0A4' },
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
}

export function StationeryPreview({
  config,
  sampleGreeting,
  sampleBody,
  sampleSignature,
}: StationeryPreviewProps) {
  const palette = getPaperPalette(config.stationery.paperColor);
  const envelopeColor = config.stationery.envelopeColor || '#1B2438';
  const sealId = config.stationery.sealId || 'seal0';
  const paperId = config.stationery.paperId || 'classic';
  const fontFamily = getFontFamily(config.stationery.fontId);

  const greeting = config.content.recipient.trim() || sampleGreeting;
  const body = config.content.body.trim() || sampleBody;
  const signature = config.content.signature.trim() || sampleSignature;

  return (
    <div className="space-y-4">
      {/* Envelope & Wax Seal preview */}
      <div
        className="relative mx-auto flex h-36 w-full max-w-sm items-center justify-center overflow-hidden rounded-[var(--radius-card)] border border-black/15 shadow-sm"
        style={{ backgroundColor: envelopeColor }}
      >
        {/* Envelope flap diagonal lines */}
        <svg
          viewBox="0 0 320 144"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-25"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d="M0 0 L160 82 L320 0" fill="none" stroke="#F4ECDD" strokeWidth="1.2" />
          <path d="M0 144 L125 66 M320 144 L195 66" fill="none" stroke="#F4ECDD" strokeWidth="0.9" />
        </svg>

        <img
          src={`/assets/seals/${sealId}.webp`}
          alt={sealId}
          className="relative z-10 h-14 w-14 object-contain drop-shadow-md"
        />
      </div>

      {/* Letter paper preview */}
      <div
        className="relative mx-auto w-full max-w-sm overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] p-6 shadow-sm transition-colors"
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
        {paperId === 'lace' && (
          <div
            className="pointer-events-none absolute inset-2.5 rounded-[var(--radius-control)] border border-dashed opacity-35"
            style={{ borderColor: palette.ink }}
            aria-hidden="true"
          />
        )}
        {paperId === 'eastern' && (
          <div
            className="pointer-events-none absolute inset-2.5 border opacity-45"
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

        <div className="relative z-10 space-y-3">
          {config.content.title.trim() && (
            <p className="text-xs uppercase tracking-[0.18em]" style={{ color: palette.muted }}>
              {config.content.title}
            </p>
          )}
          <p className="text-base italic" style={{ color: palette.muted }}>
            {greeting}
          </p>
          <p className="line-clamp-5 whitespace-pre-line text-lg leading-7">{body}</p>
          <p className="pt-2 text-right text-base italic" style={{ color: palette.muted }}>
            — {signature}
          </p>
        </div>
      </div>
    </div>
  );
}
