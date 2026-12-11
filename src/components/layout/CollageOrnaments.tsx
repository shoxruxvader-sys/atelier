'use client';

import React from 'react';

export function CollageOrnaments() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden select-none"
    >
      {/* Top-left botanical floral sprig */}
      <svg
        viewBox="0 0 120 120"
        className="ornament-float absolute left-2 top-24 h-20 w-20 opacity-30 sm:left-6 sm:h-28 sm:w-28"
        style={{ ['--sway-dur' as string]: '7.6s', ['--sway-delay' as string]: '0.2s' }}
      >
        <path
          d="M22 102 C36 74, 52 50, 86 24"
          fill="none"
          stroke="var(--color-olive)"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <ellipse cx="44" cy="70" rx="14" ry="7" transform="rotate(-38 44 70)" fill="var(--color-olive)" opacity="0.7" />
        <ellipse cx="64" cy="56" rx="15" ry="7" transform="rotate(22 64 56)" fill="var(--color-olive)" opacity="0.65" />
        <circle cx="88" cy="24" r="12" fill="var(--color-blush)" />
        <circle cx="88" cy="24" r="6" fill="var(--color-burgundy)" opacity="0.75" />
        <circle cx="72" cy="34" r="7" fill="var(--color-blush)" opacity="0.85" />
      </svg>

      {/* Top-right drifting swan silhouette */}
      <svg
        viewBox="0 0 120 96"
        className="ornament-float absolute right-3 top-28 h-16 w-20 opacity-25 sm:right-8 sm:h-20 sm:w-24"
        style={{ ['--sway-dur' as string]: '8.2s', ['--sway-delay' as string]: '1.4s' }}
      >
        <path
          d="M24 70 C24 52, 46 46, 62 52 C74 56, 78 42, 74 28 C71 18, 82 12, 88 20 C92 25, 86 30, 84 32 C92 38, 94 56, 86 68 C74 82, 34 84, 24 70 Z"
          fill="var(--color-burgundy)"
        />
        <path
          d="M16 74 Q58 84 98 74"
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>

      {/* Mid-left blush petal */}
      <svg
        viewBox="0 0 64 64"
        className="ornament-float hidden md:block absolute left-8 top-[56%] h-12 w-12 opacity-30"
        style={{ ['--sway-dur' as string]: '6.2s', ['--sway-delay' as string]: '0.8s' }}
      >
        <path
          d="M32 6 C46 14, 52 34, 32 58 C12 34, 18 14, 32 6 Z"
          fill="var(--color-blush)"
          stroke="var(--color-gold)"
          strokeWidth="1.2"
        />
      </svg>

      {/* Bottom-right lace heart */}
      <svg
        viewBox="0 0 100 92"
        className="ornament-float absolute bottom-10 right-4 h-16 w-16 opacity-25 sm:right-10 sm:h-20 sm:w-20"
        style={{ ['--sway-dur' as string]: '6.9s', ['--sway-delay' as string]: '2.1s' }}
      >
        <path
          d="M50 82 C24 64, 10 48, 10 30 C10 17, 20 8, 32 8 C40 8, 46 13, 50 20 C54 13, 60 8, 68 8 C80 8, 90 17, 90 30 C90 48, 76 64, 50 82 Z"
          fill="var(--color-blush)"
          stroke="var(--color-gold)"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      </svg>
    </div>
  );
}
