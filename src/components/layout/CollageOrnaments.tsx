'use client';

import React from 'react';
import { useAtelierTheme } from '@/components/layout/ThemeProvider';

export function CollageOrnaments() {
  const { theme } = useAtelierTheme();
  const isVelvet = theme === 'velvet';

  const stemColor = isVelvet ? '#b6c97c' : '#6f7a3a';
  const bloomOuter = isVelvet ? '#f2c4cc' : '#e9b9c0';
  const bloomInner = isVelvet ? '#9b2942' : '#6a1628';
  const swanFill = isVelvet ? '#f1e6d6' : '#6a1628';
  const goldStroke = isVelvet ? '#e4c98f' : '#b79a62';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden select-none xl:block"
    >
      {/* Top-left botanical floral sprig */}
      <svg
        viewBox="0 0 120 120"
        className="ornament-float absolute left-1 top-20 h-20 w-20 opacity-80 drop-shadow-sm sm:left-4 sm:top-24 sm:h-28 sm:w-28"
        style={{ ['--sway-dur' as string]: '7.6s', ['--sway-delay' as string]: '0.2s' }}
      >
        <path
          d="M20 104 C35 76, 52 50, 86 24"
          fill="none"
          stroke={stemColor}
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <ellipse cx="44" cy="70" rx="15" ry="7.5" transform="rotate(-38 44 70)" fill={stemColor} opacity="0.88" />
        <ellipse cx="64" cy="56" rx="15" ry="7.5" transform="rotate(22 64 56)" fill={stemColor} opacity="0.82" />
        <circle cx="88" cy="24" r="13" fill={bloomOuter} stroke={goldStroke} strokeWidth="1" />
        <circle cx="88" cy="24" r="6.5" fill={bloomInner} opacity="0.85" />
        <circle cx="71" cy="35" r="7.5" fill={bloomOuter} />
      </svg>

      {/* Top-right drifting swan silhouette */}
      <svg
        viewBox="0 0 120 96"
        className="ornament-float absolute right-2 top-24 h-14 w-18 opacity-70 drop-shadow-sm sm:right-6 sm:top-28 sm:h-20 sm:w-24"
        style={{ ['--sway-dur' as string]: '8.2s', ['--sway-delay' as string]: '1.4s' }}
      >
        <path
          d="M24 70 C24 52, 46 46, 62 52 C74 56, 78 42, 74 28 C71 18, 82 12, 88 20 C92 25, 86 30, 84 32 C92 38, 94 56, 86 68 C74 82, 34 84, 24 70 Z"
          fill={swanFill}
        />
        <path
          d="M16 74 Q58 84 98 74"
          fill="none"
          stroke={goldStroke}
          strokeWidth="1.8"
          strokeLinecap="round"
        />
      </svg>

      {/* Bottom-left rose petal */}
      <svg
        viewBox="0 0 64 64"
        className="ornament-float absolute bottom-8 left-2 h-12 w-12 opacity-75 drop-shadow-sm sm:left-6 sm:h-14 sm:w-14"
        style={{ ['--sway-dur' as string]: '6.2s', ['--sway-delay' as string]: '0.8s' }}
      >
        <path
          d="M32 6 C46 14, 52 34, 32 58 C12 34, 18 14, 32 6 Z"
          fill={bloomOuter}
          stroke={goldStroke}
          strokeWidth="1.5"
        />
      </svg>

      {/* Bottom-right lace heart */}
      <svg
        viewBox="0 0 100 92"
        className="ornament-float absolute bottom-6 right-2 h-14 w-14 opacity-75 drop-shadow-sm sm:bottom-10 sm:right-6 sm:h-20 sm:w-20"
        style={{ ['--sway-dur' as string]: '6.9s', ['--sway-delay' as string]: '2.1s' }}
      >
        <path
          d="M50 82 C24 64, 10 48, 10 30 C10 17, 20 8, 32 8 C40 8, 46 13, 50 20 C54 13, 60 8, 68 8 C80 8, 90 17, 90 30 C90 48, 76 64, 50 82 Z"
          fill={bloomOuter}
          stroke={goldStroke}
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />
      </svg>
    </div>
  );
}
