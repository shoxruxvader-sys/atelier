import { describe, expect, it } from 'vitest';
import {
  clampMonotonicProgress,
  MIN_UPLOAD_ANIMATION_MS,
} from '@/lib/audio/upload-progress';
import {
  inferMediaMimeFromFilename,
  validateMediaHeaderAndDeclaredSize,
} from '@/lib/security/media-validation';

describe('Audio upload progress monotonic clamping', () => {
  it('never moves backwards and never reaches 100 before server confirms', () => {
    expect(clampMonotonicProgress(0, 42, false)).toBe(42);
    expect(clampMonotonicProgress(42, 30, false)).toBe(42);
    expect(clampMonotonicProgress(42, 100, false)).toBe(99);
    expect(clampMonotonicProgress(99, 100, true)).toBe(100);
    expect(clampMonotonicProgress(100, 50, true)).toBe(100);
    expect(MIN_UPLOAD_ANIMATION_MS).toBeGreaterThanOrEqual(1500);
  });
});

describe('Direct signed upload header & size pre-validation', () => {
  it('accepts valid 7.5 MB MP3 (ID3 header) that exceeds Vercel 4.5 MB proxy limit', () => {
    const mp3Header = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00]); // ID3
    const result = validateMediaHeaderAndDeclaredSize({
      headerBuffer: mp3Header,
      declaredSizeBytes: 7_500_000,
      mimeType: 'audio/mpeg',
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.mediaType).toBe('audio');
      expect(result.detectedFormat).toBe('mp3');
      expect(result.sizeBytes).toBe(7_500_000);
    }
  });

  it('rejects audio files over 10 MB and spoofed headers', () => {
    const mp3Header = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00]);
    const tooLarge = validateMediaHeaderAndDeclaredSize({
      headerBuffer: mp3Header,
      declaredSizeBytes: 11 * 1024 * 1024,
      mimeType: 'audio/mpeg',
    });
    expect(tooLarge.ok).toBe(false);
    if (!tooLarge.ok) {
      expect(tooLarge.reason).toBe('FILE_TOO_LARGE');
    }

    const fakeHeader = new Uint8Array([0x3c, 0x68, 0x74, 0x6d, 0x6c, 0x3e]); // <html>
    const spoofed = validateMediaHeaderAndDeclaredSize({
      headerBuffer: fakeHeader,
      declaredSizeBytes: 100_000,
      mimeType: 'audio/mpeg',
    });
    expect(spoofed.ok).toBe(false);
    if (!spoofed.ok) {
      expect(spoofed.reason).toBe('INVALID_MAGIC_BYTES');
    }
  });

  it('infers MIME type from filename when browser leaves file.type empty', () => {
    expect(inferMediaMimeFromFilename('Wham! - Last Christmas.mp3')).toBe('audio/mpeg');
    expect(inferMediaMimeFromFilename('song.m4a')).toBe('audio/mp4');
    expect(inferMediaMimeFromFilename('voice.ogg')).toBe('audio/ogg');
    expect(inferMediaMimeFromFilename('unknown.exe')).toBe('');
  });
});
