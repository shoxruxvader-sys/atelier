'use client';

import React, { useEffect } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { BIRTHDAY_TRACK_IDS } from '@/lib/validation/birthday';
import {
  useBirthdayPlaylistAudio,
  usePrefersReducedMotion,
} from '@/components/birthday/useBirthdayAudio';
import { PersianCassetteStage } from '@/components/birthday/PersianVintageCassettePlayer';

/**
 * Standalone full-bleed 9:16 Dark Persian Vintage Cassette ambient room (/[locale]/tape).
 * Purely additive Atelier experience: zero modern buttons or chrome; tap the cassette to play/pause
 * Atelier's bundled analog melodies, tap the left/right reels to switch tracks, or Tab to return home.
 */
export function VintageCassetteRoom() {
  const t = useTranslations('birthday');
  const reducedMotion = usePrefersReducedMotion();
  const audio = useBirthdayPlaylistAudio(BIRTHDAY_TRACK_IDS, 'atelier-tape-room');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && e.target === document.body) {
        e.preventDefault();
        void audio.togglePlay();
      } else if (e.key === 'ArrowRight') {
        void audio.nextTrack();
      } else if (e.key === 'ArrowLeft') {
        void audio.prevTrack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [audio]);

  return (
    <div
      className="bday-theme relative flex min-h-[100svh] w-full items-center justify-center overflow-hidden bg-[#120407]"
      data-testid="vintage-cassette-room"
    >
      {/* Hidden audio element — never autoplays; begins strictly after a user tap */}
      <audio ref={audio.audioRef} preload="none" className="hidden" />

      {/* Visually hidden keyboard-focusable return link (no chrome over the Persian carpet) */}
      <Link
        href="/"
        data-testid="cassette-room-back-link"
        className="bday-sr-focusable"
      >
        ← {t('cassetteBackHome')}
      </Link>

      <h1 className="sr-only">{t('cassetteRoomTitle')}</h1>

      <PersianCassetteStage
        audio={audio}
        reducedMotion={reducedMotion}
        loadArtwork
      />
    </div>
  );
}
