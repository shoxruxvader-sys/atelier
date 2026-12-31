import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  getPublishedBirthdayLetterByToken,
  listLetterPhotos,
  signLetterPhotos,
} from '@/lib/birthday/repository';
import {
  getPublicShareBySlug,
  isRevealLocked,
  logCreationEvent,
} from '@/lib/creations/share-repository';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const serverNow = new Date().toISOString();
  const noStoreHeaders = { 'Cache-Control': 'private, no-store' };

  // Dedicated Birthday photo-story letter lookup (token >= 128 bits, private signed photo URLs)
  const birthdayLetter = await getPublishedBirthdayLetterByToken(slug);
  if (birthdayLetter) {
    const birthdayRevealAt = (birthdayLetter as { revealAt?: string | null }).revealAt ?? null;
    if (isRevealLocked(birthdayRevealAt)) {
      return NextResponse.json(
        {
          protected: false,
          scheduled: true,
          revealAt: birthdayRevealAt,
          serverNow,
          kind: 'birthday',
          slug,
          locale: birthdayLetter.locale,
          occasion: 'birthday',
          envelopeColor: '#4A0F1F',
          sealId: 'seal1',
        },
        { headers: noStoreHeaders },
      );
    }

    const unlocked =
      !birthdayLetter.hasPassword ||
      (Boolean(birthdayLetter.passwordHash) &&
        isRequestUnlockedForSlug(req, slug, birthdayLetter.passwordHash!));

    if (!unlocked) {
      return NextResponse.json(
        {
          protected: true,
          kind: 'birthday',
          slug,
          locale: birthdayLetter.locale,
          occasion: 'birthday',
          recipientName: birthdayLetter.recipientName,
          envelopeColor: '#4A0F1F',
          sealId: 'seal1',
          serverNow,
        },
        { headers: noStoreHeaders },
      );
    }

    const rawPhotos = await listLetterPhotos(birthdayLetter.id);
    const photos = await signLetterPhotos(rawPhotos);

    if (birthdayLetter.creationId) {
      await logCreationEvent(birthdayLetter.creationId, 'opened').catch(() => {});
    }

    return NextResponse.json(
      {
        protected: false,
        scheduled: false,
        revealAt: birthdayRevealAt,
        serverNow,
        kind: 'birthday',
        slug,
        locale: birthdayLetter.locale,
        occasion: 'birthday',
        birthdayLetter: {
          recipientName: birthdayLetter.recipientName,
          senderName: birthdayLetter.senderName,
          birthdayDate: birthdayLetter.birthdayDate,
          wishText: birthdayLetter.wishText,
          musicTrackId: birthdayLetter.musicTrackId,
          musicTrackIds: birthdayLetter.musicTrackIds,
          playerStyle: birthdayLetter.playerStyle,
          locale: birthdayLetter.locale,
          publishedAt: birthdayLetter.updatedAt,
        },
        photos,
      },
      { headers: noStoreHeaders },
    );
  }

  const found = await getPublicShareBySlug(slug);
  if (!found) {
    return apiError('NOT_FOUND', 'Letter not found or unavailable');
  }

  const { creation, share } = found;

  // Enforce Time Capsule lock strictly server-side: never return letter body or config before revealAt
  if (isRevealLocked(share.revealAt)) {
    return NextResponse.json(
      {
        protected: false,
        scheduled: true,
        revealAt: share.revealAt,
        serverNow,
        slug: share.slug,
        locale: creation.locale,
        occasion: creation.occasionSlug,
        envelopeColor: creation.config.stationery.envelopeColor ?? '#1B2438',
        sealId: creation.config.stationery.sealId ?? 'seal0',
      },
      { headers: noStoreHeaders },
    );
  }

  const unlocked =
    !share.hasPassword ||
    (Boolean(share.passwordHash) &&
      isRequestUnlockedForSlug(req, slug, share.passwordHash!));

  if (!unlocked) {
    return NextResponse.json(
      {
        protected: true,
        slug: share.slug,
        locale: creation.locale,
        occasion: creation.occasionSlug,
        envelopeColor: creation.config.stationery.envelopeColor ?? '#1B2438',
        sealId: creation.config.stationery.sealId ?? 'seal0',
        serverNow,
      },
      { headers: noStoreHeaders },
    );
  }

  await logCreationEvent(creation.id, 'opened').catch(() => {});

  return NextResponse.json(
    {
      protected: false,
      scheduled: false,
      revealAt: share.revealAt,
      serverNow,
      slug: share.slug,
      locale: creation.locale,
      occasion: creation.occasionSlug,
      config: creation.config,
      publishedAt: creation.updatedAt,
    },
    { headers: noStoreHeaders },
  );
}
