'use client';

import React from 'react';
import type { CreationConfig } from '@/lib/validation/creation';
import { LetterCanvas } from '@/components/letter/LetterCanvas';
import { resolveSealImageUrl } from '@/lib/catalog/seals';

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
  const envelopeColor = config.stationery.envelopeColor || '#6f7a3a';
  const sealId = config.stationery.sealId || 'seal0';
  const sealImageUrl = resolveSealImageUrl(sealId);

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
                src={sealImageUrl}
                alt={sealId}
                className="h-16 w-16 object-contain drop-shadow-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Shared 3:4 LetterCanvas Preview */}
      <div className="mx-auto w-full max-w-sm">
        <LetterCanvas
          config={config}
          fallbackGreeting={sampleGreeting}
          fallbackBody={sampleBody}
          fallbackSignature={sampleSignature}
          animateBackground
        />
      </div>
    </div>
  );
}
