import type { Metadata } from 'next';
import React from 'react';
import { NextIntlClientProvider } from 'next-intl';
import { getMessages, setRequestLocale } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing, type AppLocale } from '@/i18n/routing';
import { SiteChrome } from '@/components/layout/SiteChrome';
import { AnalyticsMount } from '@/components/monitoring/AnalyticsMount';
import {
  getGoogleSiteVerification,
  getLocalizedSiteMeta,
  getSiteUrl,
} from '@/lib/seo/site-url';
import '../globals.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : 'uz';
  const baseUrl = getSiteUrl();
  const meta = getLocalizedSiteMeta(appLocale);
  const googleVerification = getGoogleSiteVerification();

  return {
    metadataBase: new URL(baseUrl),
    title: {
      default: meta.title,
      template: '%s | Letters Atelier',
    },
    description: meta.description,
    keywords: meta.keywords,
    applicationName: 'Letters Atelier',
    alternates: {
      canonical: `${baseUrl}/${appLocale}`,
      languages: {
        uz: `${baseUrl}/uz`,
        en: `${baseUrl}/en`,
        ru: `${baseUrl}/ru`,
        'x-default': `${baseUrl}/uz`,
      },
    },
    openGraph: {
      type: 'website',
      siteName: 'Letters Atelier',
      locale: meta.ogLocale,
      alternateLocale: ['uz_UZ', 'en_US', 'ru_RU'].filter((l) => l !== meta.ogLocale),
      url: `${baseUrl}/${appLocale}`,
      title: meta.title,
      description: meta.description,
      images: [
        {
          url: '/assets/editorial/hero-white-roses.webp',
          width: 1200,
          height: 630,
          alt: 'Letters Atelier — Digital Stationery & Keepsake Invitations',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.title,
      description: meta.description,
      images: ['/assets/editorial/hero-white-roses.webp'],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
      },
    },
    ...(googleVerification
      ? { verification: { google: googleVerification } }
      : {}),
  };
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!routing.locales.includes(locale as AppLocale)) {
    notFound();
  }

  setRequestLocale(locale);
  const messages = await getMessages();
  const baseUrl = getSiteUrl();
  const siteMeta = getLocalizedSiteMeta(locale as AppLocale);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Letters Atelier',
    alternateName: 'Atelier',
    url: `${baseUrl}/${locale}`,
    description: siteMeta.description,
    inLanguage: ['uz', 'en', 'ru'],
  };

  return (
    <html lang={locale} suppressHydrationWarning>
      <head>
        <link
          rel="preload"
          href={
            locale === 'ru'
              ? '/fonts/eb-garamond-cyrillic.woff2'
              : '/fonts/eb-garamond-latin.woff2'
          }
          as="font"
          type="font/woff2"
          crossOrigin="anonymous"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen flex flex-col">
        <NextIntlClientProvider messages={messages}>
          <SiteChrome>{children}</SiteChrome>
        </NextIntlClientProvider>
        <AnalyticsMount />
      </body>
    </html>
  );
}
