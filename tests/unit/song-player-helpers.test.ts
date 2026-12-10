import { describe, expect, it } from 'vitest';
import {
  calculateKeyboardSeek,
  calculateSeekTimeFromPointer,
  formatAudioTime,
  resolveSongTitle,
  stripAudioExtension,
} from '@/lib/audio/player-helpers';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('formatAudioTime', () => {
  it('formats seconds into m:ss with zero-padded seconds', () => {
    expect(formatAudioTime(0)).toBe('0:00');
    expect(formatAudioTime(5)).toBe('0:05');
    expect(formatAudioTime(42.9)).toBe('0:42');
    expect(formatAudioTime(96)).toBe('1:36');
    expect(formatAudioTime(605)).toBe('10:05');
  });

  it('handles invalid or negative values safely', () => {
    expect(formatAudioTime(-10)).toBe('0:00');
    expect(formatAudioTime(Number.NaN)).toBe('0:00');
    expect(formatAudioTime(Number.POSITIVE_INFINITY)).toBe('0:00');
  });
});

describe('stripAudioExtension & resolveSongTitle', () => {
  it('strips common audio file extensions and handles paths', () => {
    expect(stripAudioExtension('autumn-waltz.mp3')).toBe('autumn-waltz');
    expect(stripAudioExtension('C:\\music\\Our Song.m4a')).toBe('Our Song');
    expect(stripAudioExtension('')).toBe('');
  });

  it('prefers explicit title, falls back to file name without extension, then default', () => {
    expect(resolveSongTitle('Clair de Lune', 'track.mp3', 'A song for you')).toBe('Clair de Lune');
    expect(resolveSongTitle('   ', 'Midnight Waltz.m4a', 'A song for you')).toBe('Midnight Waltz');
    expect(resolveSongTitle(null, null, 'A song for you')).toBe('A song for you');
  });
});

describe('Seek calculations', () => {
  it('calculates pointer seek time clamped to [0, duration]', () => {
    expect(calculateSeekTimeFromPointer(150, 100, 200, 120)).toBe(30);
    expect(calculateSeekTimeFromPointer(50, 100, 200, 120)).toBe(0);
    expect(calculateSeekTimeFromPointer(500, 100, 200, 120)).toBe(120);
    expect(calculateSeekTimeFromPointer(150, 100, 0, 120)).toBe(0);
    expect(calculateSeekTimeFromPointer(150, 100, 200, 0)).toBe(0);
  });

  it('calculates keyboard seek for ArrowLeft, ArrowRight, Home, and End', () => {
    expect(calculateKeyboardSeek('ArrowRight', 10, 96, 5)).toBe(15);
    expect(calculateKeyboardSeek('ArrowRight', 94, 96, 5)).toBe(96);
    expect(calculateKeyboardSeek('ArrowLeft', 10, 96, 5)).toBe(5);
    expect(calculateKeyboardSeek('ArrowLeft', 2, 96, 5)).toBe(0);
    expect(calculateKeyboardSeek('Home', 42, 96, 5)).toBe(0);
    expect(calculateKeyboardSeek('End', 42, 96, 5)).toBe(96);
    expect(calculateKeyboardSeek('Enter', 42, 96, 5)).toBeNull();
  });
});

describe('musicPlayer i18n key parity', () => {
  it('keeps identical musicPlayer keys across en, uz, and ru', () => {
    const enKeys = Object.keys(en.musicPlayer).sort();
    const uzKeys = Object.keys(uz.musicPlayer).sort();
    const ruKeys = Object.keys(ru.musicPlayer).sort();
    expect(uzKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
  });
});
