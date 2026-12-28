import { NextRequest, NextResponse } from 'next/server';
import {
  cleanupStaleDrafts,
  normalizeCleanupDays,
  verifyCronBearerToken,
} from '@/lib/creations/draft-cleanup';

async function handleCleanupRequest(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (!cronSecret) {
    return NextResponse.json(
      {
        error: {
          code: 'CRON_NOT_CONFIGURED',
          message: 'CRON_SECRET is not configured.',
        },
      },
      { status: 503 },
    );
  }

  if (!verifyCronBearerToken(req.headers.get('authorization'), cronSecret)) {
    return NextResponse.json(
      {
        error: {
          code: 'UNAUTHORIZED',
          message: 'Invalid cron authorization.',
        },
      },
      { status: 401 },
    );
  }

  const dryRunParam = req.nextUrl.searchParams.get('dryRun');
  const dryRun = dryRunParam === 'true' || dryRunParam === '1';
  const days = normalizeCleanupDays(req.nextUrl.searchParams.get('days'));

  try {
    const result = await cleanupStaleDrafts({ dryRun, days });
    return NextResponse.json({
      ok: true,
      ...result,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: {
          code: 'INTERNAL_ERROR',
          message: err instanceof Error ? err.message : 'Draft cleanup failed.',
        },
      },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return handleCleanupRequest(req);
}

export async function POST(req: NextRequest) {
  return handleCleanupRequest(req);
}
