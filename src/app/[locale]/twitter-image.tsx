import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { ImageResponse } from 'next/og';
import { routing, type AppLocale } from '@/i18n/routing';

export const runtime = 'nodejs';
export const alt = 'Letters Atelier — Digital Stationery & Keepsake Invitations';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

interface BrandTwitterCopy {
  eyebrow: string;
  headline: string;
  subtitle: string;
  footer: string;
}

const BRAND_TWITTER_COPY: Record<AppLocale, BrandTwitterCopy> = {
  uz: {
    eyebrow: 'RAQAMLI XAT USTAXONASI',
    headline: 'Saqlab qo‘yishga arziydigan xatlar',
    subtitle: 'Mum muhrli raqamli xatlar, foto-hikoyalar va elektron to‘y taklifnomalari',
    footer: 'O‘ZBEKCHA  ·  ENGLISH  ·  РУССКИЙ',
  },
  en: {
    eyebrow: 'DIGITAL STATIONERY ATELIER',
    headline: 'Letters worth keeping',
    subtitle: 'Wax-sealed digital letters, birthday photo stories & wedding invitations',
    footer: 'O‘ZBEKCHA  ·  ENGLISH  ·  РУССКИЙ',
  },
  ru: {
    eyebrow: 'ЦИФРОВОЕ АТЕЛЬЕ ПИСЕМ',
    headline: 'Письма, которые хочется сохранить',
    subtitle: 'Личные письма с сургучной печатью, фото-истории и свадебные приглашения',
    footer: 'O‘ZBEKCHA  ·  ENGLISH  ·  РУССКИЙ',
  },
};

type TwitterFontConfig = {
  name: string;
  data: Buffer;
  weight: 400;
  style: 'normal';
};

let cachedFonts: TwitterFontConfig[] | null = null;

function readFontSafely(fileName: string, moduleUrl: URL): Buffer | null {
  try {
    return fs.readFileSync(path.join(process.cwd(), 'public', 'fonts', fileName));
  } catch {
    // Fall back to module-relative URL resolution on serverless runtimes
  }
  try {
    return fs.readFileSync(moduleUrl);
  } catch {
    return null;
  }
}

function loadBrandTwitterFonts(): TwitterFontConfig[] {
  if (!cachedFonts) {
    const fonts: TwitterFontConfig[] = [];
    const latin = readFontSafely(
      'eb-garamond-og-latin.ttf',
      new URL('../../../public/fonts/eb-garamond-og-latin.ttf', import.meta.url),
    );
    if (latin) {
      fonts.push({ name: 'EB Garamond', data: latin, weight: 400, style: 'normal' });
    }
    const cyrillic = readFontSafely(
      'eb-garamond-og-cyrillic.ttf',
      new URL('../../../public/fonts/eb-garamond-og-cyrillic.ttf', import.meta.url),
    );
    if (cyrillic) {
      fonts.push({ name: 'EB Garamond Cyrillic', data: cyrillic, weight: 400, style: 'normal' });
    }
    cachedFonts = fonts;
  }
  return cachedFonts;
}

export default async function TwitterImage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : routing.defaultLocale;
  const copy = BRAND_TWITTER_COPY[appLocale];
  const fonts = loadBrandTwitterFonts();

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          position: 'relative',
          background: 'radial-gradient(circle at 50% 35%, #561220 0%, #3B0B14 62%, #24050B 100%)',
          fontFamily: 'EB Garamond, EB Garamond Cyrillic',
          color: '#2B0D12',
        }}
      >
        {/* Outer antique-gold double border */}
        <div
          style={{
            position: 'absolute',
            top: 20,
            right: 20,
            bottom: 20,
            left: 20,
            border: '2px solid rgba(197, 163, 107, 0.72)',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: 30,
            right: 30,
            bottom: 30,
            left: 30,
            border: '1px solid rgba(197, 163, 107, 0.36)',
            display: 'flex',
          }}
        />

        {/* Warm parchment inset panel */}
        <div
          style={{
            width: 1020,
            height: 472,
            background: 'radial-gradient(circle at 50% 25%, #FBF5E8 0%, #F4ECDD 68%, #E9DAC0 100%)',
            border: '1.5px solid #C5A36B',
            borderRadius: 6,
            boxShadow: '0 24px 56px rgba(14, 2, 5, 0.56)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
            padding: '40px 64px',
          }}
        >
          {/* Delicate inner hairline inside parchment */}
          <div
            style={{
              position: 'absolute',
              top: 12,
              right: 12,
              bottom: 12,
              left: 12,
              border: '1px solid rgba(168, 128, 69, 0.38)',
              borderRadius: 3,
              display: 'flex',
            }}
          />

          {/* Top wordmark */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 18,
            }}
          >
            <div style={{ width: 48, height: 1, background: '#C5A36B', display: 'flex' }} />
            <div
              style={{
                fontSize: 20,
                letterSpacing: '0.32em',
                color: '#6A1628',
                display: 'flex',
              }}
            >
              LETTERS ATELIER
            </div>
            <div style={{ width: 48, height: 1, background: '#C5A36B', display: 'flex' }} />
          </div>

          {/* Wax-seal emblem */}
          <div
            style={{
              marginTop: 22,
              width: 78,
              height: 78,
              borderRadius: 999,
              background: 'radial-gradient(circle at 38% 32%, #8A1E35 0%, #6A1628 60%, #430A16 100%)',
              border: '2px solid #C5A36B',
              boxShadow: '0 8px 20px rgba(59, 11, 20, 0.36)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <div
              style={{
                width: 62,
                height: 62,
                borderRadius: 999,
                border: '1px solid rgba(244, 236, 221, 0.45)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#F4ECDD',
                fontSize: 36,
              }}
            >
              A
            </div>
          </div>

          {/* Localized eyebrow */}
          <div
            style={{
              marginTop: 22,
              fontSize: 15,
              letterSpacing: '0.26em',
              color: '#8A6634',
              display: 'flex',
            }}
          >
            {copy.eyebrow}
          </div>

          {/* Localized headline */}
          <div
            style={{
              marginTop: 12,
              fontSize: 48,
              lineHeight: 1.14,
              color: '#2B0D12',
              textAlign: 'center',
              display: 'flex',
            }}
          >
            {copy.headline}
          </div>

          {/* Localized subtitle */}
          <div
            style={{
              marginTop: 14,
              maxWidth: 820,
              fontSize: 23,
              lineHeight: 1.38,
              color: '#5A3A30',
              textAlign: 'center',
              display: 'flex',
            }}
          >
            {copy.subtitle}
          </div>

          {/* Footer language strip */}
          <div
            style={{
              marginTop: 26,
              fontSize: 14,
              letterSpacing: '0.24em',
              color: '#8A6634',
              display: 'flex',
            }}
          >
            {copy.footer}
          </div>
        </div>
      </div>
    ),
    {
      ...size,
      ...(fonts.length > 0 ? { fonts } : {}),
    },
  );
}
