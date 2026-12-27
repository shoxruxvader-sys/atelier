import type { Instrumentation } from 'next';
import { resolveServerSentryDsn } from '@/lib/monitoring/config';
import { scrubHeaders, scrubUrl } from '@/lib/monitoring/sanitize';

export async function register() {
  const dsn = resolveServerSentryDsn(
    process.env.SENTRY_DSN,
    process.env.NEXT_PUBLIC_SENTRY_DSN,
  );
  if (!dsn) {
    return;
  }

  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('../sentry.server.config');
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('../sentry.edge.config');
  }
}

export const onRequestError: Instrumentation.onRequestError = async (
  err,
  request,
  context,
) => {
  const dsn = resolveServerSentryDsn(
    process.env.SENTRY_DSN,
    process.env.NEXT_PUBLIC_SENTRY_DSN,
  );
  if (!dsn) {
    return;
  }

  const Sentry = await import('@sentry/nextjs');
  const sanitizedRequest = {
    ...request,
    path: scrubUrl(request.path),
    headers: scrubHeaders(request.headers) ?? {},
  };
  Sentry.captureRequestError(err, sanitizedRequest, context);
};
