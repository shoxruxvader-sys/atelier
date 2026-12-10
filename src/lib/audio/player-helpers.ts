export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function stripAudioExtension(fileName: string | null | undefined): string {
  if (!fileName) return '';
  const trimmed = fileName.trim();
  if (!trimmed) return '';
  const withoutPath = trimmed.split(/[\\/]/).pop() ?? trimmed;
  return withoutPath.replace(/\.[a-z0-9]{2,5}$/i, '').trim();
}

export function resolveSongTitle(
  title: string | null | undefined,
  fileName: string | null | undefined,
  fallback: string,
): string {
  if (title && title.trim().length > 0) return title.trim();
  const fromFile = stripAudioExtension(fileName);
  if (fromFile.length > 0) return fromFile;
  return fallback;
}

export function calculateSeekTimeFromPointer(
  clientX: number,
  trackLeft: number,
  trackWidth: number,
  duration: number,
): number {
  if (
    !Number.isFinite(clientX) ||
    !Number.isFinite(trackLeft) ||
    !Number.isFinite(trackWidth) ||
    !Number.isFinite(duration) ||
    trackWidth <= 0 ||
    duration <= 0
  ) {
    return 0;
  }
  const ratio = Math.min(1, Math.max(0, (clientX - trackLeft) / trackWidth));
  return Number((ratio * duration).toFixed(3));
}

export function calculateKeyboardSeek(
  key: string,
  currentTime: number,
  duration: number,
  stepSeconds = 5,
): number | null {
  if (!Number.isFinite(duration) || duration <= 0) return null;
  const safeCurrent = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;

  switch (key) {
    case 'ArrowRight':
      return Math.min(duration, safeCurrent + stepSeconds);
    case 'ArrowLeft':
      return Math.max(0, safeCurrent - stepSeconds);
    case 'Home':
      return 0;
    case 'End':
      return duration;
    default:
      return null;
  }
}
