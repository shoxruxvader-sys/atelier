'use client';

import React, { useId } from 'react';
import { useVinylRotation } from '@/components/birthday/useBirthdayAudio';

export function VinylRecord({
  isSpinning,
  reducedMotion,
  size = 190,
  labelTop = 'Happy',
  labelBottom = 'birthday',
  className = '',
  testId = 'birthday-vinyl-record',
}: {
  isSpinning: boolean;
  reducedMotion: boolean;
  size?: number;
  labelTop?: string;
  labelBottom?: string;
  className?: string;
  testId?: string;
}) {
  const uid = useId().replace(/:/g, '');
  const vinylRef = useVinylRotation(isSpinning, reducedMotion);

  return (
    <div
      ref={vinylRef}
      data-testid={testId}
      data-spinning={isSpinning && !reducedMotion ? 'true' : 'false'}
      className={`inline-block shrink-0 will-change-transform select-none ${className}`}
      style={{ width: size, height: size, transform: 'rotate(0deg)' }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 220 220"
        width={size}
        height={size}
        fill="none"
        aria-hidden="true"
        className="block h-full w-full drop-shadow-[0_12px_24px_rgba(14,2,6,0.55)]"
      >
        <defs>
          <radialGradient id={`vbg-${uid}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#2B0712" />
            <stop offset="72%" stopColor="#1D040B" />
            <stop offset="100%" stopColor="#2E0914" />
          </radialGradient>
          <linearGradient id={`vsheen-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#A63455" stopOpacity="0" />
            <stop offset="48%" stopColor="#A63455" stopOpacity="0.34" />
            <stop offset="56%" stopColor="#E3B866" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#A63455" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Main vinyl disc */}
        <circle cx="110" cy="110" r="106" fill={`url(#vbg-${uid})`} stroke="#8C4A58" strokeWidth="1.2" />

        {/* Diagonal burgundy light sheen matching Figma Component Library */}
        <path
          d="M 28 52 A 98 98 0 0 1 192 52 L 154 88 A 56 56 0 0 0 66 88 Z"
          fill={`url(#vsheen-${uid})`}
          transform="rotate(-24 110 110)"
        />
        <path
          d="M 28 168 A 98 98 0 0 0 192 168 L 154 132 A 56 56 0 0 1 66 132 Z"
          fill={`url(#vsheen-${uid})`}
          transform="rotate(-24 110 110)"
        />

        {/* Concentric grooves */}
        {[98, 92, 86, 80, 74, 68, 62, 56, 50].map((r) => (
          <circle
            key={r}
            cx="110"
            cy="110"
            r={r}
            stroke="#F6ECD9"
            strokeOpacity="0.14"
            strokeWidth="0.85"
          />
        ))}

        {/* Generic cream center label (no brands/logos) */}
        <circle cx="110" cy="110" r="39" fill="#E6C88F" stroke="#9C304D" strokeWidth="1.6" />
        <circle
          cx="110"
          cy="110"
          r="34"
          fill="none"
          stroke="#8A1A38"
          strokeWidth="1"
          strokeDasharray="2 3"
        />

        {/* Generic label text */}
        <text
          x="110"
          y="99"
          textAnchor="middle"
          fill="#4A0F1F"
          fontSize="14.5"
          className="bday-script"
        >
          {labelTop}
        </text>
        <circle cx="110" cy="110" r="3.4" fill="#25060F" />
        <text
          x="110"
          y="128"
          textAnchor="middle"
          fill="#4A0F1F"
          fontSize="14"
          className="bday-script"
        >
          {labelBottom}
        </text>
      </svg>
    </div>
  );
}

export function VinylPlayButton({
  hasMusic,
  isPlaying,
  reducedMotion,
  playLabel,
  pauseLabel,
  silentLabel,
  playingBadge,
  onToggle,
}: {
  hasMusic: boolean;
  isPlaying: boolean;
  reducedMotion: boolean;
  playLabel: string;
  pauseLabel: string;
  silentLabel: string;
  playingBadge: string;
  onToggle: () => void;
}) {
  const spinRef = useVinylRotation(isPlaying, reducedMotion);
  const label = !hasMusic ? silentLabel : isPlaying ? pauseLabel : playLabel;

  return (
    <div className="inline-flex items-center gap-2">
      {reducedMotion && isPlaying && (
        <span
          className="bday-sans rounded-full border border-[#E3B866]/70 bg-[#25060F]/80 px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#F6ECD9]"
          aria-live="polite"
        >
          {playingBadge}
        </span>
      )}
      <button
        type="button"
        onClick={onToggle}
        disabled={!hasMusic}
        aria-label={label}
        data-testid="birthday-vinyl-button"
        data-playing={isPlaying ? 'true' : 'false'}
        className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#E3B866] bg-[#25060F] transition-opacity ${
          hasMusic ? 'cursor-pointer hover:opacity-90' : 'cursor-not-allowed opacity-45'
        }`}
      >
        <div
          ref={spinRef}
          data-testid="birthday-vinyl-button-ring"
          className="pointer-events-none absolute inset-1 rounded-full border border-[#E3B866]/55"
          style={{
            background:
              'radial-gradient(circle at center, #7B1834 0%, #7B1834 52%, #25060F 53%, #25060F 100%)',
            transform: 'rotate(0deg)',
          }}
          aria-hidden="true"
        />
        <span className="relative z-10 flex items-center justify-center text-[#F6ECD9]" aria-hidden="true">
          {isPlaying ? (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <rect x="2" y="1.5" width="3" height="9" rx="0.8" />
              <rect x="7" y="1.5" width="3" height="9" rx="0.8" />
            </svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor">
              <path d="M3 1.7L10.2 6L3 10.3V1.7Z" />
            </svg>
          )}
        </span>
      </button>
    </div>
  );
}

export function BirthdayEnvelope({
  state = 'sealed',
  width = 168,
  className = '',
}: {
  state?: 'sealed' | 'open';
  width?: number;
  className?: string;
}) {
  const height = Math.round(width * (state === 'open' ? 0.68 : 0.57));

  if (state === 'open') {
    return (
      <svg
        viewBox="0 0 210 144"
        width={width}
        height={height}
        fill="none"
        aria-hidden="true"
        className={`block drop-shadow-[0_10px_22px_rgba(14,2,6,0.4)] ${className}`}
      >
        {/* Open top flap */}
        <path d="M8 46 L105 8 L202 46 Z" fill="#C99F73" stroke="#E4C59A" strokeWidth="1.5" />
        {/* Back interior */}
        <rect x="8" y="46" width="194" height="90" rx="6" fill="#BA8F63" />
        {/* Peeking cream letter */}
        <rect x="36" y="24" width="138" height="96" rx="4" fill="#F6ECD9" stroke="#E5D3B3" strokeWidth="1" />
        <line x1="56" y1="45" x2="154" y2="45" stroke="#D9C2A3" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="62" y1="57" x2="148" y2="57" stroke="#D9C2A3" strokeWidth="1.6" strokeLinecap="round" />
        <line x1="72" y1="69" x2="138" y2="69" stroke="#D9C2A3" strokeWidth="1.6" strokeLinecap="round" />
        {/* Side triangles */}
        <path d="M8 46 L105 98 L8 136 Z" fill="#C99F73" />
        <path d="M202 46 L105 98 L202 136 Z" fill="#C99F73" />
        {/* Bottom flap */}
        <path d="M8 136 L105 78 L202 136 Z" fill="#E4C59A" stroke="#F6E4C8" strokeWidth="1.2" />
        <rect x="8" y="46" width="194" height="90" rx="6" stroke="#E4C59A" strokeWidth="1.5" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 210 120"
      width={width}
      height={height}
      fill="none"
      aria-hidden="true"
      className={`block drop-shadow-[0_12px_24px_rgba(14,2,6,0.45)] ${className}`}
    >
      {/* Envelope body */}
      <rect x="4" y="4" width="202" height="112" rx="7" fill="#E4C59A" stroke="#F6E4C8" strokeWidth="2" />
      {/* Side folds */}
      <path d="M4 6 L105 64 L4 114 Z" fill="#C99F73" />
      <path d="M206 6 L105 64 L206 114 Z" fill="#C99F73" />
      {/* Bottom fold */}
      <path d="M4 114 L105 56 L206 114 Z" fill="#E4C59A" stroke="#C99F73" strokeWidth="1" />
      {/* Top flap */}
      <path d="M4 6 L105 68 L206 6 Z" fill="#F6E4C8" stroke="#D3B186" strokeWidth="1.2" />
      {/* Irregular wine wax seal with gold heart */}
      <g transform="translate(105 64)">
        <path
          d="M-19 -4 C-21 -14 -8 -21 2 -19 C13 -21 22 -12 19 0 C22 11 12 20 1 18 C-11 21 -21 13 -19 -4 Z"
          fill="#8A1A38"
          stroke="#B53858"
          strokeWidth="1.2"
        />
        <circle cx="0" cy="0" r="12.5" fill="none" stroke="#620E24" strokeWidth="1.2" />
        <path
          d="M0 6.5 C-0.5 6 -7.5 1.8 -7.5 -2.4 C-7.5 -5 -5.3 -6.8 -3 -6.8 C-1.4 -6.8 -0.3 -5.8 0 -4.8 C0.3 -5.8 1.4 -6.8 3 -6.8 C5.3 -6.8 7.5 -5 7.5 -2.4 C7.5 1.8 0.5 6 0 6.5 Z"
          fill="#E3B866"
        />
      </g>
    </svg>
  );
}

export function LaceHeart({
  recipientName,
  senderName,
  size = 112,
  className = '',
}: {
  recipientName: string;
  senderName: string;
  size?: number;
  className?: string;
}) {
  const height = Math.round(size * 0.9);
  const displayRecipient = recipientName.trim() || '—';
  const displaySender = senderName.trim() || '—';

  return (
    <div
      className={`relative inline-flex items-center justify-center select-none ${className}`}
      style={{ width: size, height }}
    >
      <svg
        viewBox="0 0 140 126"
        width={size}
        height={height}
        fill="none"
        aria-hidden="true"
        className="block h-full w-full drop-shadow-[0_8px_18px_rgba(14,2,6,0.4)]"
      >
        {/* Scalloped lace outer rim */}
        <path
          d="M70 120 C52 106 10 78 10 42 C10 21 26 8 44 8 C56 8 65 15 70 24 C75 15 84 8 96 8 C114 8 130 21 130 42 C130 78 88 106 70 120 Z"
          fill="#F6ECD9"
          stroke="#F6ECD9"
          strokeWidth="6"
          strokeDasharray="1 7.5"
          strokeLinecap="round"
        />
        {/* Main cream heart body */}
        <path
          d="M70 116 C53 103 14 76 14 42 C14 23 28 12 44 12 C56 12 65 19 70 27 C75 19 84 12 96 12 C112 12 126 23 126 42 C126 76 87 103 70 116 Z"
          fill="#F6ECD9"
        />
        {/* Inner stitched hairline */}
        <path
          d="M70 108 C55 96 22 72 22 43 C22 28 33 19 45 19 C55 19 64 25 70 33 C76 25 85 19 95 19 C107 19 118 28 118 43 C118 72 85 96 70 108 Z"
          fill="none"
          stroke="#C5A888"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      </svg>
      <div className="bday-script pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-4 pb-3 text-center leading-tight text-[#4A0F1F]">
        <span className="max-w-[68%] truncate text-[13px]">{displayRecipient}</span>
        <span className="max-w-[64%] truncate text-[11px] opacity-90">+ {displaySender}</span>
      </div>
    </div>
  );
}

export function GinghamLaceRibbon({
  className = '',
  height = 58,
}: {
  className?: string;
  height?: number;
}) {
  const uid = useId().replace(/:/g, '');
  return (
    <div
      className={`pointer-events-none relative w-full overflow-hidden select-none ${className}`}
      style={{ height }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 360 64"
        preserveAspectRatio="none"
        className="block h-full w-full"
        fill="none"
      >
        <defs>
          <pattern id={`gingham-${uid}`} width="16" height="16" patternUnits="userSpaceOnUse">
            <rect width="16" height="16" fill="#F6ECD9" />
            <rect width="8" height="16" fill="#BF8187" fillOpacity="0.58" />
            <rect width="16" height="8" fill="#BF8187" fillOpacity="0.58" />
            <rect width="8" height="8" fill="#A05A66" fillOpacity="0.52" />
          </pattern>
        </defs>
        <rect x="0" y="0" width="360" height="54" fill={`url(#gingham-${uid})`} />
        <line
          x1="0"
          y1="4"
          x2="360"
          y2="4"
          stroke="#F6ECD9"
          strokeWidth="1.2"
          strokeDasharray="4 4"
          strokeOpacity="0.85"
        />
        {/* Scalloped eyelet lace bottom border */}
        {Array.from({ length: 30 }).map((_, idx) => (
          <g key={idx} transform={`translate(${idx * 12 + 6} 54)`}>
            <circle cx="0" cy="1" r="6.2" fill="#F6ECD9" />
            <circle cx="0" cy="1" r="2.2" fill="#4A0F1F" />
          </g>
        ))}
      </svg>
    </div>
  );
}

export function ScrapbookStickers({
  width = 104,
  className = '',
}: {
  width?: number;
  className?: string;
}) {
  const height = Math.round(width * 0.62);
  return (
    <svg
      viewBox="0 0 124 78"
      width={width}
      height={height}
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none block select-none ${className}`}
    >
      {/* 4-point gold sparkles */}
      <path d="M12 24 L14.5 29.5 L20 32 L14.5 34.5 L12 40 L9.5 34.5 L4 32 L9.5 29.5 Z" fill="#E3B866" className="bday-sparkle" />
      <path d="M58 58 L60 62 L64 64 L60 66 L58 70 L56 66 L52 64 L56 62 Z" fill="#E3B866" className="bday-sparkle" />
      <path d="M114 8 L116.2 13 L121 15.2 L116.2 17.4 L114 22.4 L111.8 17.4 L107 15.2 L111.8 13 Z" fill="#E3B866" className="bday-sparkle" />

      {/* Glossy wine cherries + gingham bow */}
      <g transform="translate(18 8)">
        <path d="M22 14 C16 24 12 31 11 40" stroke="#7E4A4B" strokeWidth="2" strokeLinecap="round" />
        <path d="M24 14 C30 23 35 30 37 38" stroke="#7E4A4B" strokeWidth="2" strokeLinecap="round" />
        {/* Bow */}
        <path d="M23 13 L11 6 C8 10 9 16 14 17 L23 15 Z" fill="#F2D8DC" stroke="#9C304D" strokeWidth="1" />
        <path d="M23 13 L35 6 C38 10 37 16 32 17 L23 15 Z" fill="#F2D8DC" stroke="#9C304D" strokeWidth="1" />
        <circle cx="23" cy="14" r="3" fill="#BF8187" stroke="#9C304D" strokeWidth="1" />
        {/* Left & right cherry */}
        <circle cx="11" cy="45" r="11.5" fill="#981D3B" stroke="#F6ECD9" strokeWidth="1.4" />
        <ellipse cx="7.5" cy="41.5" rx="3" ry="1.8" transform="rotate(-30 7.5 41.5)" fill="#F6ECD9" fillOpacity="0.45" />
        <circle cx="37" cy="43" r="11.5" fill="#A62244" stroke="#F6ECD9" strokeWidth="1.4" />
        <ellipse cx="33.5" cy="39.5" rx="3" ry="1.8" transform="rotate(-30 33.5 39.5)" fill="#F6ECD9" fillOpacity="0.45" />
      </g>

      {/* Scalloped postage stamp with burgundy kiss-lip */}
      <g transform="translate(74 16) rotate(4)">
        <rect
          x="0"
          y="0"
          width="36"
          height="32"
          rx="3"
          fill="#F6ECD9"
          stroke="#E3B866"
          strokeWidth="1.6"
          strokeDasharray="3 2"
        />
        <path
          d="M9 16 C12 12 15.5 12.2 18 14 C20.5 12.2 24 12 27 16 C23.5 17.5 21 17 18 17 C15 17 12.5 17.5 9 16 Z"
          fill="#981D3B"
        />
        <path
          d="M9.5 16.8 C13 21.8 23 21.8 26.5 16.8 C22.8 18.2 13.2 18.2 9.5 16.8 Z"
          fill="#7D1530"
        />
      </g>

      {/* Tiny 2-hole button */}
      <g transform="translate(88 60)">
        <circle cx="0" cy="0" r="8" fill="#C9CAD8" stroke="#F6ECD9" strokeWidth="1.2" />
        <circle cx="0" cy="0" r="5.5" fill="none" stroke="#9698AF" strokeWidth="0.8" />
        <circle cx="-2.2" cy="0" r="1.2" fill="#4A0F1F" />
        <circle cx="2.2" cy="0" r="1.2" fill="#4A0F1F" />
      </g>
    </svg>
  );
}

export function BirthdayCake({
  candleLit,
  onBlowOut,
  blowAriaLabel,
  className = '',
}: {
  candleLit: boolean;
  onBlowOut?: () => void;
  blowAriaLabel: string;
  className?: string;
}) {
  const uid = useId().replace(/:/g, '');

  const svg = (
    <svg
      viewBox="0 0 280 230"
      className="mx-auto block h-auto w-full max-w-[260px] drop-shadow-[0_14px_24px_rgba(14,2,6,0.45)]"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`tier-${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#661228" />
          <stop offset="48%" stopColor="#9E2D4C" />
          <stop offset="100%" stopColor="#5D0E23" />
        </linearGradient>
        <radialGradient id={`glow-${uid}`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#FFE9A3" stopOpacity="0.82" />
          <stop offset="45%" stopColor="#E3B866" stopOpacity="0.34" />
          <stop offset="100%" stopColor="#E3B866" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Candle glow or curling smoke */}
      {candleLit ? (
        <g>
          <circle cx="140" cy="36" r="36" fill={`url(#glow-${uid})`} />
          <g className="bday-flame">
            <path
              d="M140 16 C145 25 147 32 140 40 C133 32 135 25 140 16 Z"
              fill="#F7C95B"
            />
            <path
              d="M140 24 C143 29 144 34 140 38 C136 34 137 29 140 24 Z"
              fill="#FFF8DF"
            />
          </g>
        </g>
      ) : (
        <g className="bday-smoke">
          <path
            d="M140 42 C136 34 144 27 141 19 C139 14 143 10 146 7"
            stroke="#D6C6CB"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeOpacity="0.8"
          />
          <path
            d="M145 36 C149 30 144 23 150 16"
            stroke="#D6C6CB"
            strokeWidth="1.2"
            strokeLinecap="round"
            strokeOpacity="0.55"
          />
        </g>
      )}

      {/* Single striped candle */}
      <rect x="135" y="42" width="10" height="40" rx="2.5" fill="#8A1A38" stroke="#F6ECD9" strokeWidth="0.9" />
      <path d="M135 50 L145 45 M135 59 L145 54 M135 68 L145 63 M135 77 L145 72" stroke="#F6ECD9" strokeWidth="1.6" />
      <line x1="140" y1="39" x2="140" y2="43" stroke="#2B0712" strokeWidth="1.6" strokeLinecap="round" />

      {/* Plate */}
      <ellipse cx="140" cy="208" rx="108" ry="16" fill="#8F8A93" />
      <ellipse cx="140" cy="205" rx="104" ry="13.5" fill="#CBC8D0" stroke="#E8E4EC" strokeWidth="1" />

      {/* Bottom tier */}
      <rect x="50" y="158" width="180" height="46" rx="10" fill={`url(#tier-${uid})`} stroke="#AD4562" strokeWidth="0.8" />
      <path
        d="M50 162 Q58 153 68 153 L212 153 Q222 153 230 162 L230 169 C223 176 215 176 210 168 C205 176 196 176 190 168 C184 176 176 176 170 168 C164 176 156 176 150 168 C144 176 136 176 130 168 C124 176 116 176 110 168 C104 176 96 176 90 168 C84 176 76 176 70 168 C64 176 56 176 50 169 Z"
        fill="#F6ECD9"
      />
      {[60, 80, 100, 120, 140, 160, 180, 200, 220].map((cx) => (
        <circle key={cx} cx={cx} cy="177" r="2.3" fill="#E3B866" />
      ))}
      <line x1="60" y1="196" x2="220" y2="196" stroke="#E3B866" strokeWidth="1.2" strokeDasharray="2 5" strokeOpacity="0.7" />

      {/* Middle tier */}
      <rect x="74" y="114" width="132" height="44" rx="10" fill={`url(#tier-${uid})`} stroke="#AD4562" strokeWidth="0.8" />
      <path
        d="M74 118 Q82 110 92 110 L188 110 Q198 110 206 118 L206 125 C200 132 192 132 187 124 C181 132 173 132 167 124 C161 132 153 132 147 124 C141 132 133 132 127 124 C121 132 113 132 107 124 C101 132 93 132 87 124 C82 132 77 131 74 125 Z"
        fill="#F6ECD9"
      />
      {[84, 103, 122, 140, 158, 177, 196].map((cx) => (
        <circle key={cx} cx={cx} cy="133" r="2.2" fill="#E3B866" />
      ))}
      <line x1="84" y1="150" x2="196" y2="150" stroke="#E3B866" strokeWidth="1.2" strokeDasharray="2 5" strokeOpacity="0.7" />

      {/* Top tier */}
      <rect x="96" y="76" width="88" height="39" rx="9" fill={`url(#tier-${uid})`} stroke="#AD4562" strokeWidth="0.8" />
      <ellipse cx="140" cy="78" rx="44" ry="8.5" fill="#F6ECD9" />
      <path
        d="M96 80 L184 80 L184 89 C178 96 171 96 166 88 C161 96 153 96 148 88 C143 96 137 96 132 88 C127 96 119 96 114 88 C109 96 101 96 96 89 Z"
        fill="#F6ECD9"
      />
      {[106, 123, 140, 157, 174].map((cx) => (
        <circle key={cx} cx={cx} cy="97" r="2.1" fill="#E3B866" />
      ))}
      <line x1="104" y1="109" x2="176" y2="109" stroke="#E3B866" strokeWidth="1.1" strokeDasharray="2 5" strokeOpacity="0.7" />
    </svg>
  );

  if (candleLit && onBlowOut) {
    return (
      <button
        type="button"
        onClick={onBlowOut}
        aria-label={blowAriaLabel}
        data-testid="birthday-cake-trigger"
        className={`relative z-10 block w-full cursor-pointer bg-transparent p-0 focus-visible:rounded-2xl ${className}`}
      >
        {svg}
      </button>
    );
  }

  return (
    <div className={`relative z-10 w-full ${className}`} data-testid="birthday-cake-out">
      {svg}
    </div>
  );
}

export function GoldSparkles({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 46 42"
      width="42"
      height="38"
      fill="none"
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    >
      <path
        d="M32 2 L35.2 11.8 L45 15 L35.2 18.2 L32 28 L28.8 18.2 L19 15 L28.8 11.8 Z"
        fill="#E3B866"
        className="bday-sparkle"
      />
      <path
        d="M11 20 L13.4 27.6 L21 30 L13.4 32.4 L11 40 L8.6 32.4 L1 30 L8.6 27.6 Z"
        fill="#E3B866"
        className="bday-sparkle"
      />
    </svg>
  );
}
