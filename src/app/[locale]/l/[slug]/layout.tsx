import type { Metadata } from 'next';
import React from 'react';
import { routing, type AppLocale } from '@/i18n/routing';
import { getLocalizedLetterMeta } from '@/lib/seo/site-url';
import '@/styles/fonts-specialty.css';
import '@/styles/birthday-tokens.css';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : routing.defaultLocale;
  const meta = getLocalizedLetterMeta(appLocale);

  return {
    title: {
      absolute: meta.title,
    },
    description: meta.description,
    robots: {
      index: false,
      follow: false,
      nocache: true,
      googleBot: {
        index: false,
        follow: false,
        noimageindex: true,
      },
    },
    openGraph: {
      type: 'website',
      siteName: 'Letters Atelier',
      locale: meta.ogLocale,
      title: meta.ogTitle,
      description: meta.ogDescription,
    },
    twitter: {
      card: 'summary_large_image',
      title: meta.ogTitle,
      description: meta.ogDescription,
    },
  };
}

export default function RecipientLetterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
