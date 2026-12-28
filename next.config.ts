import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

function getConfiguredSupabaseOrigins(): { https: string[]; wss: string[] } {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  if (!raw) return { https: [], wss: [] };
  try {
    const parsed = new URL(raw);
    const httpsOrigin = parsed.origin;
    const wssOrigin = `wss://${parsed.host}`;
    return { https: [httpsOrigin], wss: [wssOrigin] };
  } catch {
    return { https: [], wss: [] };
  }
}

function buildContentSecurityPolicyReportOnly(): string {
  const isDev = process.env.NODE_ENV !== 'production';
  const customSupabase = getConfiguredSupabaseOrigins();

  const supabaseHttps = Array.from(
    new Set(['https://*.supabase.co', 'https://*.supabase.in', ...customSupabase.https]),
  ).join(' ');
  const supabaseWss = Array.from(
    new Set(['wss://*.supabase.co', 'wss://*.supabase.in', ...customSupabase.wss]),
  ).join(' ');

  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(isDev ? ["'unsafe-eval'"] : []),
    'https://va.vercel-scripts.com',
  ].join(' ');

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    `script-src ${scriptSrc}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${supabaseHttps}`,
    `media-src 'self' data: blob: ${supabaseHttps}`,
    "font-src 'self' data:",
    `connect-src 'self' ${supabaseHttps} ${supabaseWss} https://*.ingest.sentry.io https://*.ingest.us.sentry.io https://*.ingest.de.sentry.io https://va.vercel-scripts.com https://vitals.vercel-insights.com`,
    "worker-src 'self' blob:",
    "frame-src 'self'",
  ];

  return directives.join('; ');
}

const securityHeaders = [
  {
    key: 'Content-Security-Policy-Report-Only',
    value: buildContentSecurityPolicyReportOnly(),
  },
  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },
  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=31536000; includeSubDomains',
  },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()',
  },
];

const nextConfig: NextConfig = {
  outputFileTracingIncludes: {
    '/[locale]/opengraph-image': ['./public/fonts/eb-garamond-og-*.ttf'],
    '/[locale]/twitter-image': ['./public/fonts/eb-garamond-og-*.ttf'],
    '/**/opengraph-image*': ['./public/fonts/eb-garamond-og-*.ttf'],
    '/**/twitter-image*': ['./public/fonts/eb-garamond-og-*.ttf'],
  },
  images: {
    unoptimized: false,
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [390, 640, 768, 1024, 1280, 1440],
    imageSizes: [64, 96, 160, 256, 384],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: securityHeaders,
      },
      {
        source: '/assets/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/fonts/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
