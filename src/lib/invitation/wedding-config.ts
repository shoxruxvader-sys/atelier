import {
  DEFAULT_WEDDING_PLACEHOLDER_PHOTOS,
  demoContent,
  type InvitationContent,
  type InvitationLanguageCopy,
  type InvitationLocale,
  type InvitationPhotoUrls,
} from '@/components/invitation/demoContent';
import {
  DEFAULT_SAVE_THE_DATE_PHOTOS,
  DEFAULT_SAVE_THE_DATE_TEXTS,
  type SaveTheDateData,
} from '@/components/invitation/save-the-date/types';
import type { CreationConfig, WeddingConfig } from '@/lib/validation/creation';

export const DEFAULT_WEDDING_ENVELOPE_COLOR = '#6A2230';
export const DEFAULT_WEDDING_FONT_ID = 'classic-script';

const WEEKDAYS: Record<InvitationLocale, readonly string[]> = {
  en: ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'],
  uz: ['YAKSHANBA', 'DUSHANBA', 'SESHANBA', 'CHORSHANBA', 'PAYSHANBA', 'JUMA', 'SHANBA'],
  ru: ['ВОСКРЕСЕНЬЕ', 'ПОНЕДЕЛЬНИК', 'ВТОРНИК', 'СРЕДА', 'ЧЕТВЕРГ', 'ПЯТНИЦА', 'СУББОТА'],
};

const MONTHS: Record<InvitationLocale, readonly string[]> = {
  en: [
    'JANUARY',
    'FEBRUARY',
    'MARCH',
    'APRIL',
    'MAY',
    'JUNE',
    'JULY',
    'AUGUST',
    'SEPTEMBER',
    'OCTOBER',
    'NOVEMBER',
    'DECEMBER',
  ],
  uz: [
    'YANVAR',
    'FEVRAL',
    'MART',
    'APREL',
    'MAY',
    'IYUN',
    'IYUL',
    'AVGUST',
    'SENTYABR',
    'OKTYABR',
    'NOYABR',
    'DEKABR',
  ],
  ru: [
    'ЯНВАРЯ',
    'ФЕВРАЛЯ',
    'МАРТА',
    'АПРЕЛЯ',
    'МАЯ',
    'ИЮНЯ',
    'ИЮЛЯ',
    'АВГУСТА',
    'СЕНТЯБРЯ',
    'ОКТЯБРЯ',
    'НОЯБРЯ',
    'ДЕКАБРЯ',
  ],
};

function parseIsoDateParts(iso?: string): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

/** Formats YYYY-MM-DD into MM.DD.YY for L7 Olive Heart (e.g. "2027-10-20" -> "10.20.27"). */
export function formatHeartDate(iso?: string, fallback = '10.20.27'): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return fallback;
  const mm = String(parts.month).padStart(2, '0');
  const dd = String(parts.day).padStart(2, '0');
  const yy = String(parts.year % 100).padStart(2, '0');
  return `${mm}.${dd}.${yy}`;
}

/** Formats YYYY-MM-DD into localized weekday + day + month for L9 (e.g. "WEDNESDAY, 20 OCTOBER"). */
export function formatLocalizedWeekdayDate(
  iso: string | undefined,
  locale: InvitationLocale,
  fallback = '',
): string {
  const parts = parseIsoDateParts(iso);
  if (!parts) return fallback;
  const utc = new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
  const weekday = WEEKDAYS[locale][utc.getUTCDay()];
  const month = MONTHS[locale][parts.month - 1];
  return `${weekday}, ${parts.day} ${month}`;
}

/** Derives a single monogram letter (or custom 1–2 chars) for L4 oval monogram. */
export function deriveWeddingMonogram(wedding: Pick<WeddingConfig, 'monogram' | 'brideName' | 'groomName'>): string {
  const explicit = wedding.monogram?.trim();
  if (explicit) return explicit.slice(0, 2).toUpperCase();
  const brideTokens = wedding.brideName.trim().split(/\s+/).filter(Boolean);
  const groomTokens = wedding.groomName.trim().split(/\s+/).filter(Boolean);
  // Prefer surname initial if present, otherwise bride's first initial
  const candidate =
    (brideTokens.length > 1 ? brideTokens[brideTokens.length - 1] : null) ??
    (groomTokens.length > 1 ? groomTokens[groomTokens.length - 1] : null) ??
    brideTokens[0] ??
    groomTokens[0] ??
    'A';
  return candidate.charAt(0).toUpperCase();
}

/** Splits an address string into 2 balanced lines for L9 (y=1102 and y=1123). */
export function splitAddressTwoLines(address: string): [string, string] {
  const clean = address.trim();
  if (!clean) return ['', ''];
  const explicitLines = clean
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (explicitLines.length >= 2) {
    return [explicitLines[0], explicitLines.slice(1).join(', ')];
  }
  const single = explicitLines[0] ?? clean;
  if (single.length <= 34) return [single, ''];

  // Prefer splitting on a comma closest to the midpoint
  const mid = Math.floor(single.length / 2);
  let bestSplit = -1;
  let bestDist = Infinity;
  for (let i = 0; i < single.length; i++) {
    if (single[i] === ',') {
      const dist = Math.abs(i - mid);
      if (dist < bestDist) {
        bestDist = dist;
        bestSplit = i + 1;
      }
    }
  }
  if (bestSplit > 6 && bestSplit < single.length - 4) {
    return [single.slice(0, bestSplit).trim(), single.slice(bestSplit).trim()];
  }
  // Fallback: split on whitespace nearest midpoint
  const spaceAfter = single.indexOf(' ', mid);
  const spaceBefore = single.lastIndexOf(' ', mid);
  const splitIdx =
    spaceAfter > 0 && (spaceBefore < 0 || spaceAfter - mid <= mid - spaceBefore)
      ? spaceAfter
      : spaceBefore;
  if (splitIdx > 0) {
    return [single.slice(0, splitIdx).trim(), single.slice(splitIdx + 1).trim()];
  }
  return [single, ''];
}

export function buildDefaultWeddingConfig(locale: InvitationLocale = 'en'): WeddingConfig {
  const copy = demoContent.languages[locale] ?? demoContent.languages.en;
  const iso = demoContent.eventDateIso ?? '2027-10-20';
  return {
    template: 'editorial-collage',
    brideName: demoContent.sampleNames.first,
    groomName: demoContent.sampleNames.second,
    monogram: demoContent.monogram ?? 'K',
    heading: copy.invitedLine,
    message: copy.gettingMarried,
    overline: '',
    tapLabel: '',
    saveTheDateTitle: '',
    eventDateIso: iso,
    date: formatLocalizedWeekdayDate(iso, locale, copy.date ?? demoContent.date),
    time: copy.time ?? demoContent.time,
    venueName: copy.venueName ?? demoContent.venueName,
    venueAddress: copy.venueAddress ?? demoContent.venueAddress,
    mapUrl: '',
    rsvpContactName: copy.contactName ?? demoContent.contactName,
    rsvpContactPhone: copy.contactPhone ?? demoContent.contactPhone,
    rsvpDeadline: copy.rsvpDeadline ?? demoContent.rsvpDeadline,
    website: copy.website ?? demoContent.website,
    photos: {},
  };
}

export function resolveWeddingConfig(
  config: Pick<CreationConfig, 'locale' | 'wedding'>,
  fallbackLocale?: InvitationLocale,
): WeddingConfig {
  const defaults = buildDefaultWeddingConfig(fallbackLocale ?? config.locale ?? 'en');
  if (!config.wedding) return defaults;
  return {
    ...defaults,
    ...config.wedding,
    photos: {
      ...defaults.photos,
      ...config.wedding.photos,
    },
  };
}

export function hasWeddingPublishableContent(config: CreationConfig): boolean {
  if (config.occasion !== 'wedding') return false;
  const w = resolveWeddingConfig(config);
  return Boolean(w.brideName.trim() || w.groomName.trim() || w.heading.trim() || w.message.trim());
}

export function buildWeddingSummaryTitle(wedding: WeddingConfig): string {
  const parts = [wedding.brideName.trim(), wedding.groomName.trim()].filter(Boolean);
  if (parts.length === 2) return `${parts[0]} & ${parts[1]}`;
  return parts[0] || wedding.heading.trim() || 'Wedding Invitation';
}

export function resolveWeddingPhotoUrls(wedding: WeddingConfig): InvitationPhotoUrls {
  const p = wedding.photos ?? {};
  const toUrl = (id: string | null | undefined, fallback: string) =>
    id && /^[0-9a-f-]{36}$/i.test(id) ? `/api/v1/media/${encodeURIComponent(id)}` : fallback;

  return {
    strip1: toUrl(p.strip1, DEFAULT_WEDDING_PLACEHOLDER_PHOTOS.strip1),
    strip2: toUrl(p.strip2, DEFAULT_WEDDING_PLACEHOLDER_PHOTOS.strip2),
    strip3: toUrl(p.strip3, DEFAULT_WEDDING_PLACEHOLDER_PHOTOS.strip3),
    oval: toUrl(p.oval, DEFAULT_WEDDING_PLACEHOLDER_PHOTOS.oval),
    vinyl: toUrl(p.vinyl, DEFAULT_WEDDING_PLACEHOLDER_PHOTOS.vinyl),
  };
}

export function buildInvitationContentFromCreation(
  config: CreationConfig,
  displayLocale?: InvitationLocale,
): InvitationContent {
  const activeLocale: InvitationLocale = displayLocale ?? config.locale ?? 'en';
  const w = resolveWeddingConfig(config, activeLocale);

  const musicUrl =
    config.music.type === 'uploaded' && config.music.mediaId
      ? `/api/v1/media/${encodeURIComponent(config.music.mediaId)}`
      : '';

  const heartDate = w.eventDateIso
    ? formatHeartDate(w.eventDateIso)
    : w.date
      ? w.date.slice(0, 10)
      : '10.20.27';

  const buildLangCopy = (code: InvitationLocale): InvitationLanguageCopy => {
    const base = demoContent.languages[code] ?? demoContent.languages.en;
    const formattedDate = w.eventDateIso
      ? formatLocalizedWeekdayDate(w.eventDateIso, code, w.date)
      : w.date;
    return {
      ...base,
      invitedLine: w.heading,
      gettingMarried: w.message,
      date: formattedDate,
      time: w.time,
      venueName: w.venueName,
      venueAddress: w.venueAddress,
      rsvpDeadline: w.rsvpDeadline,
      contactName: w.rsvpContactName,
      contactPhone: w.rsvpContactPhone,
      website: w.website,
    };
  };

  return {
    defaultLanguage: activeLocale,
    sampleNames: {
      first: w.brideName,
      second: w.groomName,
    },
    monogram: deriveWeddingMonogram(w),
    eventDateIso: w.eventDateIso || undefined,
    heartDate,
    date: w.eventDateIso ? formatLocalizedWeekdayDate(w.eventDateIso, activeLocale, w.date) : w.date,
    time: w.time,
    venueName: w.venueName,
    venueAddress: w.venueAddress,
    mapUrl: w.mapUrl || undefined,
    rsvpDeadline: w.rsvpDeadline,
    contactName: w.rsvpContactName,
    contactPhone: w.rsvpContactPhone,
    website: w.website,
    musicUrl,
    photos: resolveWeddingPhotoUrls(w),
    languages: {
      en: buildLangCopy('en'),
      uz: buildLangCopy('uz'),
      ru: buildLangCopy('ru'),
    },
  };
}

export function buildSaveTheDateDataFromCreation(
  config: CreationConfig,
  displayLocale?: InvitationLocale,
): SaveTheDateData {
  const activeLocale: InvitationLocale = displayLocale ?? config.locale ?? 'uz';
  const w = resolveWeddingConfig(config, activeLocale);
  const baseTexts = DEFAULT_SAVE_THE_DATE_TEXTS[activeLocale] ?? DEFAULT_SAVE_THE_DATE_TEXTS.en;
  const p = w.photos ?? {};

  const toPhotoUrl = (id: string | null | undefined, fallback: string) =>
    id && /^[0-9a-f-]{36}$/i.test(id) ? `/api/v1/media/${encodeURIComponent(id)}` : fallback;

  const musicUrl =
    config.music.type === 'uploaded' && config.music.mediaId
      ? `/api/v1/media/${encodeURIComponent(config.music.mediaId)}`
      : undefined;

  const isoDate = w.eventDateIso
    ? `${w.eventDateIso}T17:00:00+05:00`
    : '2027-10-19T17:00:00+05:00';

  return {
    locale: activeLocale,
    names: [w.brideName.trim() || 'Aziza', w.groomName.trim() || 'Timur'],
    date: isoDate,
    texts: {
      ...baseTexts,
      overline: w.overline?.trim() || baseTexts.overline,
      tap: w.tapLabel?.trim() || baseTexts.tap,
      title: w.saveTheDateTitle?.trim() || baseTexts.title,
    },
    photos: [
      toPhotoUrl(p.strip1, DEFAULT_SAVE_THE_DATE_PHOTOS[0]),
      toPhotoUrl(p.strip2, DEFAULT_SAVE_THE_DATE_PHOTOS[1]),
      toPhotoUrl(p.strip3, DEFAULT_SAVE_THE_DATE_PHOTOS[2]),
      toPhotoUrl(p.strip4, DEFAULT_SAVE_THE_DATE_PHOTOS[3]),
      toPhotoUrl(p.oval, DEFAULT_SAVE_THE_DATE_PHOTOS[4]),
    ],
    music: musicUrl,
  };
}
