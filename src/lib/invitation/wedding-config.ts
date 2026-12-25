import {
  demoContent,
  type InvitationContent,
  type InvitationLanguageCopy,
  type InvitationLocale,
} from '@/components/invitation/demoContent';
import type { CreationConfig, WeddingConfig } from '@/lib/validation/creation';

export const DEFAULT_WEDDING_ENVELOPE_COLOR = '#6A2230';

export function buildDefaultWeddingConfig(locale: InvitationLocale = 'en'): WeddingConfig {
  const copy = demoContent.languages[locale] ?? demoContent.languages.en;
  return {
    brideName: demoContent.sampleNames.first,
    groomName: demoContent.sampleNames.second,
    heading: copy.invitedLine,
    message: copy.gettingMarried,
    date: copy.date ?? demoContent.date,
    time: copy.time ?? demoContent.time,
    venueName: copy.venueName ?? demoContent.venueName,
    venueAddress: copy.venueAddress ?? demoContent.venueAddress,
    mapUrl: '',
    rsvpContactName: copy.contactName ?? demoContent.contactName,
    rsvpContactPhone: copy.contactPhone ?? demoContent.contactPhone,
    rsvpDeadline: copy.rsvpDeadline ?? demoContent.rsvpDeadline,
    website: copy.website ?? demoContent.website,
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

  const buildLangCopy = (code: InvitationLocale): InvitationLanguageCopy => {
    const base = demoContent.languages[code] ?? demoContent.languages.en;
    return {
      ...base,
      invitedLine: w.heading,
      gettingMarried: w.message,
      date: w.date,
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
    date: w.date,
    time: w.time,
    venueName: w.venueName,
    venueAddress: w.venueAddress,
    mapUrl: w.mapUrl || undefined,
    rsvpDeadline: w.rsvpDeadline,
    contactName: w.rsvpContactName,
    contactPhone: w.rsvpContactPhone,
    website: w.website,
    musicUrl,
    languages: {
      en: buildLangCopy('en'),
      uz: buildLangCopy('uz'),
      ru: buildLangCopy('ru'),
    },
  };
}
