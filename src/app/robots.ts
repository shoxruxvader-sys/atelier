import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo/site-url';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = getSiteUrl();
  return {
    rules: [
      {
        userAgent: '*',
        allow: [
          '/uz',
          '/en',
          '/ru',
          '/uz/occasions',
          '/en/occasions',
          '/ru/occasions',
          '/uz/collections',
          '/en/collections',
          '/ru/collections',
          '/uz/invitation',
          '/en/invitation',
          '/ru/invitation',
          '/uz/demo/love',
          '/en/demo/love',
          '/ru/demo/love',
          '/uz/demo/birthday',
          '/en/demo/birthday',
          '/ru/demo/birthday',
          '/uz/tape',
          '/en/tape',
          '/ru/tape',
          '/uz/privacy',
          '/en/privacy',
          '/ru/privacy',
          '/uz/terms',
          '/en/terms',
          '/ru/terms',
        ],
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
    host: baseUrl,
  };
}
