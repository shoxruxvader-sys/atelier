import type { MetadataRoute } from 'next';
import { getCollections } from '@/lib/catalog/repository';
import { getSiteUrl } from '@/lib/seo/site-url';

const LOCALES = ['uz', 'en', 'ru'] as const;

function buildAlternates(baseUrl: string, suffix: string) {
  return {
    languages: {
      uz: `${baseUrl}/uz${suffix}`,
      en: `${baseUrl}/en${suffix}`,
      ru: `${baseUrl}/ru${suffix}`,
    },
  };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getSiteUrl();
  const lastModified = new Date();
  const entries: MetadataRoute.Sitemap = [];

  const staticPages: Array<{ suffix: string; priority: number; freq: 'weekly' | 'monthly' }> = [
    { suffix: '', priority: 1.0, freq: 'weekly' },
    { suffix: '/occasions', priority: 0.85, freq: 'weekly' },
    { suffix: '/collections', priority: 0.85, freq: 'weekly' },
    { suffix: '/invitation', priority: 0.85, freq: 'monthly' },
    { suffix: '/demo/love', priority: 0.85, freq: 'monthly' },
    { suffix: '/demo/birthday', priority: 0.85, freq: 'monthly' },
    { suffix: '/tape', priority: 0.75, freq: 'monthly' },
    { suffix: '/privacy', priority: 0.4, freq: 'monthly' },
    { suffix: '/terms', priority: 0.4, freq: 'monthly' },
  ];

  for (const page of staticPages) {
    const alternates = buildAlternates(baseUrl, page.suffix);
    for (const locale of LOCALES) {
      entries.push({
        url: `${baseUrl}/${locale}${page.suffix}`,
        lastModified,
        changeFrequency: page.freq,
        priority: page.priority,
        alternates,
      });
    }
  }

  const { data: collections } = await getCollections();
  for (const col of collections) {
    const suffix = `/collections/${col.slug}`;
    const alternates = buildAlternates(baseUrl, suffix);
    for (const locale of LOCALES) {
      entries.push({
        url: `${baseUrl}/${locale}${suffix}`,
        lastModified,
        changeFrequency: 'weekly',
        priority: 0.7,
        alternates,
      });
    }
  }

  return entries;
}
