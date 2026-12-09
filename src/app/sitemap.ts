import type { MetadataRoute } from 'next';
import { getCollections } from '@/lib/catalog/repository';

function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return 'https://atelier-five-pearl.vercel.app';
}

const LOCALES = ['uz', 'en', 'ru'] as const;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getBaseUrl();
  const entries: MetadataRoute.Sitemap = [];

  for (const locale of LOCALES) {
    entries.push(
      { url: `${baseUrl}/${locale}`, changeFrequency: 'weekly', priority: 1.0 },
      { url: `${baseUrl}/${locale}/occasions`, changeFrequency: 'weekly', priority: 0.8 },
      { url: `${baseUrl}/${locale}/collections`, changeFrequency: 'weekly', priority: 0.8 },
    );
  }

  const { data: collections } = await getCollections();
  for (const col of collections) {
    for (const locale of LOCALES) {
      entries.push({
        url: `${baseUrl}/${locale}/collections/${col.slug}`,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  }

  return entries;
}
