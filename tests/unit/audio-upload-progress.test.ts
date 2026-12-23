import { describe, expect, it } from 'vitest';
import {
  clampMonotonicProgress,
  MIN_UPLOAD_ANIMATION_MS,
} from '@/lib/audio/upload-progress';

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
