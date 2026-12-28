import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  getPublishedBirthdayLetterByToken,
  listLetterPhotos,
  signLetterPhotos,
} from '@/lib/birthday/repository';
import { logCreationEvent } from '@/lib/creations/share-repository';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const { token } = await params;
  const letter = await getPublishedBirthdayLetterByToken(token);
  if (!letter) {
    return apiError('NOT_FOUND', 'Birthday letter not found or unavailable.');
  }

  const unlocked =
    !letter.hasPassword ||
    (Boolean(letter.passwordHash) &&
      isRequestUnlockedForSlug(req, token, letter.passwordHash!));

  if (!unlocked) {
    return NextResponse.json(
      {
        protected: true,
        kind: 'birthday',
        token,
        locale: letter.locale,
        recipientName: letter.recipientName,
      },
      { headers: { 'Cache-Control': 'private, no-store' } },
    );
  }

  const rawPhotos = await listLetterPhotos(letter.id);
  const photos = await signLetterPhotos(rawPhotos);

  if (letter.creationId) {
    await logCreationEvent(letter.creationId, 'opened').catch(() => {});
  }

  return NextResponse.json(
    {
      protected: false,
      kind: 'birthday',
      token,
      locale: letter.locale,
      letter: {
        recipientName: letter.recipientName,
        senderName: letter.senderName,
        birthdayDate: letter.birthdayDate,
        wishText: letter.wishText,
        musicTrackId: letter.musicTrackId,
        musicTrackIds: letter.musicTrackIds,
        playerStyle: letter.playerStyle,
        locale: letter.locale,
        publishedAt: letter.updatedAt,
      },
      photos,
    },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
