import { describe, expect, it } from 'vitest';
import {
  clampMonotonicProgress,
  MAX_AUDIO_UPLOAD_BYTES,
  MIN_UPLOAD_ANIMATION_MS,
  validateAudioFileBeforeUpload,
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
    expect(MAX_AUDIO_UPLOAD_BYTES).toBe(20 * 1024 * 1024);
  });
});

describe('Client audio pre-validation (20 MB & allowed MIME types)', () => {
  it('accepts supported audio formats up to 20 MB and rejects > 20 MB or invalid types', () => {
    expect(
      validateAudioFileBeforeUpload({
        name: 'song.mp3',
        type: 'audio/mpeg',
        size: 18 * 1024 * 1024,
      }),
    ).toBeNull();

    expect(
      validateAudioFileBeforeUpload({
        name: 'voice.webm',
        type: 'audio/webm',
        size: 512_000,
      }),
    ).toBeNull();

    expect(
      validateAudioFileBeforeUpload({
        name: 'too-big.mp3',
        type: 'audio/mpeg',
        size: 21 * 1024 * 1024,
      }),
    ).toContain('20 MB');

    expect(
      validateAudioFileBeforeUpload({
        name: 'document.pdf',
        type: 'application/pdf',
        size: 100_000,
      }),
    ).toContain('Unsupported audio format');
  });
});

describe('Direct signed upload header & size pre-validation', () => {
  it('accepts valid 18 MB MP3 (ID3 header) and WebM (EBML header)', () => {
    const mp3Header = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00]); // ID3
    const mp3Result = validateMediaHeaderAndDeclaredSize({
      headerBuffer: mp3Header,
      declaredSizeBytes: 18 * 1024 * 1024,
      mimeType: 'audio/mpeg',
    });
    expect(mp3Result.ok).toBe(true);
    if (mp3Result.ok) {
      expect(mp3Result.mediaType).toBe('audio');
      expect(mp3Result.detectedFormat).toBe('mp3');
      expect(mp3Result.sizeBytes).toBe(18 * 1024 * 1024);
    }

    const webmHeader = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42]); // EBML
    const webmResult = validateMediaHeaderAndDeclaredSize({
      headerBuffer: webmHeader,
      declaredSizeBytes: 500_000,
      mimeType: 'audio/webm',
    });
    expect(webmResult.ok).toBe(true);
    if (webmResult.ok) {
      expect(webmResult.detectedFormat).toBe('webm');
    }
  });

  it('rejects audio files over 20 MB and spoofed headers', () => {
    const mp3Header = new Uint8Array([0x49, 0x44, 0x33, 0x03, 0x00, 0x00]);
    const tooLarge = validateMediaHeaderAndDeclaredSize({
      headerBuffer: mp3Header,
      declaredSizeBytes: 21 * 1024 * 1024,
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
    expect(inferMediaMimeFromFilename('voice.webm')).toBe('audio/webm');
    expect(inferMediaMimeFromFilename('unknown.exe')).toBe('');
  });
});
