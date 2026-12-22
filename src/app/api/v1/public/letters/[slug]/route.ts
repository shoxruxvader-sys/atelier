import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  getPublicShareBySlug,
  logCreationEvent,
} from '@/lib/creations/share-repository';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Letter not found or unavailable');
  }

  const { creation, share } = found;
  const unlocked =
    !share.hasPassword ||
    (Boolean(share.passwordHash) &&
      isRequestUnlockedForSlug(req, slug, share.passwordHash!));

  if (!unlocked) {
    return NextResponse.json({
      protected: true,
      slug: share.slug,
      locale: creation.locale,
      occasion: creation.occasionSlug,
      envelopeColor: creation.config.stationery.envelopeColor ?? '#1B2438',
      sealId: creation.config.stationery.sealId ?? 'seal0',
    });
  }

  await logCreationEvent(creation.id, 'opened');

  return NextResponse.json({
    protected: false,
    slug: share.slug,
    locale: creation.locale,
    occasion: creation.occasionSlug,
    config: creation.config,
    publishedAt: creation.updatedAt,
  });
}
