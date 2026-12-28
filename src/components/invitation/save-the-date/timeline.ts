import type { SaveTheDateLocale } from './types';

export const FPS = 30;
export const ART = { w: 720, h: 1128 } as const;
/** Total vertical height of the continuous Envelope -> Countdown -> Tray -> Locket scroll scene. */
export const SCROLL_STAGE_H = 2592;

export type Track = {
  from: number;
  to: number;
  y?: number;
  blur?: number;
  ease?: 'linear' | 'out';
};

/** Scene 1 (Cover): frames counted from mount (video frames 0–109). */
export const cover = {
  overline: { from: 0, to: 15, y: 16 },
  names: { from: 8, to: 27, blur: 14 },
  film: { from: 0, to: 96, ease: 'linear' },
  tap: { from: 22, to: 40, y: 16 },
} satisfies Record<string, Track>;

/** Scene 2 (Envelope): frames counted from Tap (video frames ~110–260). */
export const envelope = {
  date: { from: 4, to: 18, y: 75 },
  polaroid: { from: 8, to: 22, y: 40 },
  flowers: { from: 12, to: 27 },
  title: { from: 10, to: 30, blur: 14 }, // per-letter +4 frames
  doily: { from: 18, to: 48, blur: 20 },
  love: { from: 33, to: 55 },
} satisfies Record<string, Track>;

/** Scene 6 (Mailing Details): video cuts at f316, form fields enter at f332 (+16 frames). */
export const mailing = {
  title: { from: 0, to: 14, blur: 10 },
  fields: { from: 16, to: 30, y: 18 },
} satisfies Record<string, Track>;

export const TITLE_STAGGER = 4;
export const END_FRAME = 150;

export function progress(f: number, t: Track): number {
  const span = Math.max(1, t.to - t.from);
  const p = Math.min(1, Math.max(0, (f - t.from) / span));
  return t.ease === 'linear' ? p : 1 - (1 - p) ** 3;
}

/** GPU-only animation properties: opacity, transform, filter. */
export function enter(f: number, t: Track, baseTransform = '') {
  const p = progress(f, t);
  const translatePart = t.y ? `translateY(${((1 - p) * t.y).toFixed(2)}px)` : '';
  const combined = `${translatePart} ${baseTransform}`.trim();
  return {
    opacity: p,
    transform: combined || undefined,
    filter: t.blur && p < 1 ? `blur(${((1 - p) * t.blur).toFixed(2)}px)` : undefined,
  };
}

export interface CountdownParts {
  days: string;
  hours: string;
  minutes: string;
  seconds: string;
  isPast: boolean;
}

export function computeCountdownParts(targetIso: string, nowMs = Date.now()): CountdownParts {
  const parsed = Date.parse(targetIso.includes('T') ? targetIso : `${targetIso}T17:00:00+05:00`);
  if (!Number.isFinite(parsed) || parsed <= nowMs) {
    return { days: '0', hours: '00', minutes: '00', seconds: '00', isPast: true };
  }
  const totalSec = Math.floor((parsed - nowMs) / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return {
    days: String(days),
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    isPast: false,
  };
}

export function deriveLocketInitials(names: [string, string]): [string, string] {
  const first = names[0].trim().charAt(0).toUpperCase() || 'A';
  const second = names[1].trim().charAt(0).toUpperCase() || 'T';
  return [first, second];
}

const UZ_MONTHS_LOWER = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentyabr',
  'oktyabr',
  'noyabr',
  'dekabr',
] as const;

export function formatSaveTheDate(iso: string, locale: SaveTheDateLocale): string {
  const normalized = iso.includes('T') ? iso : `${iso}T12:00:00+05:00`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  if (locale === 'uz') {
    const parts = new Intl.DateTimeFormat('en-US', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      timeZone: 'Asia/Tashkent',
    }).formatToParts(d);
    const day = parts.find((p) => p.type === 'day')?.value ?? String(d.getUTCDate());
    const monthIdx = Math.max(0, Math.min(11, Number(parts.find((p) => p.type === 'month')?.value ?? 1) - 1));
    const year = parts.find((p) => p.type === 'year')?.value ?? String(d.getUTCFullYear());
    return `${day}-${UZ_MONTHS_LOWER[monthIdx]}, ${year}`;
  }
  const intlLocale = locale === 'ru' ? 'ru-RU' : 'en-US';
  return new Intl.DateTimeFormat(intlLocale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'Asia/Tashkent',
  }).format(d);
}

/** Auto-fit font size so long Uzbek/Russian names stay comfortably inside the 720px artboard. */
export function fitScriptSize(text: string, maxPx: number, budgetPx = 1320, minPx = 56): number {
  const len = Math.max(1, text.trim().length);
  return Math.max(minPx, Math.min(maxPx, Math.round(budgetPx / len)));
}
