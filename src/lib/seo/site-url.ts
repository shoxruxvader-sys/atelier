import type { AppLocale } from '@/i18n/routing';

export const DEFAULT_PRODUCTION_SITE_URL = 'https://atelier-five-pearl.vercel.app';

export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL.replace(/^https?:\/\//, '').replace(/\/$/, '')}`;
  }
  return DEFAULT_PRODUCTION_SITE_URL;
}

export function getGoogleSiteVerification(): string | undefined {
  const token = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION?.trim();
  return token ? token : undefined;
}

export function getContactEmail(): string | null {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim();
  return email && email.includes('@') ? email : null;
}

export const DEFAULT_CONTACT_URL = 'https://github.com/shoxruxvader-sys/atelier/issues';

export interface LocalizedSiteMeta {
  title: string;
  description: string;
  keywords: string[];
  ogLocale: string;
}

const SITE_META: Record<AppLocale, LocalizedSiteMeta> = {
  uz: {
    title: 'Letters Atelier — Raqamli xatlar, to‘y taklifnomalari va esdalik ochiqxatlar',
    description:
      'Mum muhrli konvert, gullar, musiqa va foto-hikoya bilan shaxsiy raqamli xatlar hamda elektron to‘y va tug‘ilgan kun taklifnomalarini yarating.',
    keywords: [
      'Letters Atelier',
      'Atelier',
      'raqamli xat',
      'elektron taklifnoma',
      'to‘y taklifnomasi',
      'tug‘ilgan kun tabrigi',
      'online xat yaratish',
      'vintaj xat',
    ],
    ogLocale: 'uz_UZ',
  },
  en: {
    title: 'Letters Atelier — Digital Stationery & Keepsake Invitations',
    description:
      'Craft tactile, wax-sealed digital letters, birthday photo stories, and wedding invitations with bespoke stationery, botanicals, and music.',
    keywords: [
      'Letters Atelier',
      'digital letter',
      'online stationery',
      'digital wedding invitation',
      'birthday photo story',
      'wax sealed envelope',
      'keepsake letter',
    ],
    ogLocale: 'en_US',
  },
  ru: {
    title: 'Letters Atelier — Цифровые письма и электронные приглашения',
    description:
      'Создавайте личные цифровые письма в конверте с сургучной печатью, фото-истории ко дню рождения и стильные свадебные приглашения с музыкой.',
    keywords: [
      'Letters Atelier',
      'цифровое письмо',
      'электронное приглашение',
      'свадебное приглашение онлайн',
      'поздравление с днём рождения',
      'письмо в конверте',
    ],
    ogLocale: 'ru_RU',
  },
};

export function getLocalizedSiteMeta(locale: AppLocale): LocalizedSiteMeta {
  return SITE_META[locale] ?? SITE_META.uz;
}
