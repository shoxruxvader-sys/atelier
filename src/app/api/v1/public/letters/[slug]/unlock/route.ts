import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import {
  getPublicShareBySlug,
  logCreationEvent,
} from '@/lib/creations/share-repository';
import { verifyPassword } from '@/lib/security/password';
import { createUnlockToken, unlockCookieName } from '@/lib/security/unlock-cookie';

const unlockSchema = z.object({
  password: z.string().min(1).max(72),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const raw = await req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Passcode is required');
  }

  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Letter not found or unavailable');
  }

  const { creation, share } = found;
  if (share.hasPassword && share.passwordHash) {
    const valid = await verifyPassword(parsed.data.password.trim(), share.passwordHash);
    if (!valid) {
      return apiError('FORBIDDEN', 'Incorrect passcode');
    }
  }

  await logCreationEvent(creation.id, 'unlocked');

  const response = NextResponse.json({
    protected: false,
    slug: share.slug,
    locale: creation.locale,
    occasion: creation.occasionSlug,
    config: creation.config,
    publishedAt: creation.updatedAt,
  });

  response.cookies.set(unlockCookieName(slug), createUnlockToken(slug), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
