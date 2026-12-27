import * as Sentry from '@sentry/nextjs';
import {
  buildSentryInitOptions,
  resolveServerSentryDsn,
} from '@/lib/monitoring/config';

const dsn = resolveServerSentryDsn(
  process.env.SENTRY_DSN,
  process.env.NEXT_PUBLIC_SENTRY_DSN,
);

if (dsn) {
  Sentry.init({
    ...buildSentryInitOptions(dsn),
    _experiments: { agentSetupComplete: true },
  });
}
