import {
  scrubMonitoringBreadcrumb,
  scrubMonitoringEvent,
  scrubMonitoringSpan,
} from '@/lib/monitoring/sanitize';

/**
 * Strict zero-PII data collection policy for Sentry v11 (`@sentry/nextjs@11+`,
 * where `dataCollection` supersedes `sendDefaultPii`).
 */
export const STRICT_SENTRY_DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as [],
  urlQueryParams: false,
  databaseQueryData: false,
  stackFrameVariables: false,
  queues: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
};

export function normalizeDsn(value: string | undefined): string | null {
  const trimmed = value?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return trimmed;
  } catch {
    return null;
  }
}

export function resolveServerSentryDsn(
  serverDsn: string | undefined,
  publicDsn: string | undefined,
): string | null {
  return normalizeDsn(serverDsn) ?? normalizeDsn(publicDsn);
}

export function isAnalyticsFlagEnabled(flag: string | undefined): boolean {
  return flag?.trim().toLowerCase() === 'true';
}

export function buildSentryInitOptions(dsn: string) {
  return {
    dsn,
    enabled: true,
    tracesSampleRate: 0.1,
    dataCollection: STRICT_SENTRY_DATA_COLLECTION,
    beforeSend: scrubMonitoringEvent,
    beforeBreadcrumb: scrubMonitoringBreadcrumb,
    beforeSendSpan: scrubMonitoringSpan,
  };
}
