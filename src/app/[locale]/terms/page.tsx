import type { Metadata } from 'next';
import React from 'react';
import { setRequestLocale } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { TERMS_OF_SERVICE } from '@/lib/legal/content';
import { LegalDocumentView } from '@/components/legal/LegalDocumentView';
import { getSiteUrl } from '@/lib/seo/site-url';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : 'uz';
  const doc = TERMS_OF_SERVICE[appLocale];
  const baseUrl = getSiteUrl();

  return {
    title: doc.title,
    description: doc.subtitle,
    alternates: {
      canonical: `${baseUrl}/${appLocale}/terms`,
      languages: {
        uz: `${baseUrl}/uz/terms`,
        en: `${baseUrl}/en/terms`,
        ru: `${baseUrl}/ru/terms`,
      },
    },
  };
}

export default async function TermsOfServicePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : 'uz';
  setRequestLocale(appLocale);

  return <LegalDocumentView doc={TERMS_OF_SERVICE[appLocale]} otherHref="/privacy" />;
}
