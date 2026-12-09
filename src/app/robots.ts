import type { MetadataRoute } from 'next';

function getBaseUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, '');
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  return 'https://atelier-five-pearl.vercel.app';
}

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getBaseUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/uz', '/en', '/ru', '/uz/occasions', '/en/occasions', '/ru/occasions', '/uz/collections', '/en/collections', '/ru/collections'],
        disallow: [
          '/api/',
          '/*/l/',
          '/l/',
          '/*/admin',
          '/*/auth',
          '/*/my-creations',
          '/*/create',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
