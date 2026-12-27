'use client';

import React from 'react';
import { Analytics, type BeforeSendEvent } from '@vercel/analytics/next';
import { isAnalyticsFlagEnabled } from '@/lib/monitoring/config';
import { sanitizeAnalyticsEvent } from '@/lib/monitoring/sanitize';

function handleBeforeSend(event: BeforeSendEvent): BeforeSendEvent {
  return sanitizeAnalyticsEvent(event);
}

export function AnalyticsMount() {
  if (!isAnalyticsFlagEnabled(process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED)) {
    return null;
  }

  return <Analytics beforeSend={handleBeforeSend} />;
}
