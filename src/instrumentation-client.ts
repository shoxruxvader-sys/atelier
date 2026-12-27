import * as Sentry from '@sentry/nextjs';
import {
  buildSentryInitOptions,
  normalizeDsn,
} from '@/lib/monitoring/config';
import { scrubUrl } from '@/lib/monitoring/sanitize';

const dsn = normalizeDsn(process.env.NEXT_PUBLIC_SENTRY_DSN);

if (dsn) {
  Sentry.init(buildSentryInitOptions(dsn));
}

export function onRouterTransitionStart(href: string, navigationType: string) {
  if (!dsn) {
    return;
  }
  Sentry.captureRouterTransitionStart(scrubUrl(href), navigationType);
}
