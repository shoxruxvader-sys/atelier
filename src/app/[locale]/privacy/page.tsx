import type { Metadata } from 'next';
import React from 'react';
import { setRequestLocale } from 'next-intl/server';
import { routing, type AppLocale } from '@/i18n/routing';
import { PRIVACY_POLICY } from '@/lib/legal/content';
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
  const doc = PRIVACY_POLICY[appLocale];
  const baseUrl = getSiteUrl();

  return {
    title: doc.title,
    description: doc.subtitle,
    alternates: {
      canonical: `${baseUrl}/${appLocale}/privacy`,
      languages: {
        uz: `${baseUrl}/uz/privacy`,
        en: `${baseUrl}/en/privacy`,
        ru: `${baseUrl}/ru/privacy`,
      },
    },
  };
}

export default async function PrivacyPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const appLocale: AppLocale = routing.locales.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : 'uz';
  setRequestLocale(appLocale);

  return <LegalDocumentView doc={PRIVACY_POLICY[appLocale]} otherHref="/terms" />;
}
