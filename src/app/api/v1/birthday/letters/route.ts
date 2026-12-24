import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  createBirthdayLetter,
  listBirthdayLettersForActor,
  listBirthdayReplies,
  listLetterPhotos,
} from '@/lib/birthday/repository';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import {
  GUEST_COOKIE_NAME,
  generateGuestToken,
  getGuestCookieOptions,
  getGuestTokenHashFromRequest,
  hashGuestToken,
} from '@/lib/security/guest-session';
import { createBirthdayLetterSchema } from '@/lib/validation/birthday';

export async function GET(req: NextRequest) {
  const guestTokenHash = getGuestTokenHashFromRequest(req);
  const user = await getAuthenticatedUser();
  const letters = await listBirthdayLettersForActor({
    ownerId: user?.id ?? null,
    guestTokenHash,
  });

  const enriched = await Promise.all(
    letters.map(async (letter) => {
      const [photos, replies] = await Promise.all([
        listLetterPhotos(letter.id),
        listBirthdayReplies(letter.id),
      ]);
      return {
        id: letter.id,
        creationId: letter.creationId,
        recipientName: letter.recipientName,
        senderName: letter.senderName,
        birthdayDate: letter.birthdayDate,
        locale: letter.locale,
        status: letter.status,
        shareToken: letter.shareToken,
        hasPassword: letter.hasPassword,
        photoCount: photos.length,
        replyCount: replies.length,
        updatedAt: letter.updatedAt,
      };
    }),
  );

  return NextResponse.json({ letters: enriched });
}

export async function POST(req: NextRequest) {
  let rawBody: unknown = {};
  try {
    rawBody = await req.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body.');
  }

  const parsed = createBirthdayLetterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid birthday letter parameters.', {
      issues: parsed.error.flatten(),
    });
  }

  const user = await getAuthenticatedUser();
  let rawToken = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  let isNewCookie = false;
  if (!user && (!rawToken || rawToken.length < 32)) {
    rawToken = generateGuestToken();
    isNewCookie = true;
  }

  const guestTokenHash = !user && rawToken ? hashGuestToken(rawToken) : null;
  const letter = await createBirthdayLetter({
    actor: {
      ownerId: user?.id ?? null,
      guestTokenHash,
    },
    locale: parsed.data.locale,
    recipientName: parsed.data.recipientName,
    senderName: parsed.data.senderName,
    birthdayDate: parsed.data.birthdayDate ?? null,
    wishText: parsed.data.wishText,
    musicTrackId: parsed.data.musicTrackId ?? null,
    musicTrackIds: parsed.data.musicTrackIds,
    playerStyle: parsed.data.playerStyle,
  });

  const res = NextResponse.json(
    {
      letter: {
        id: letter.id,
        creationId: letter.creationId,
        recipientName: letter.recipientName,
        senderName: letter.senderName,
        birthdayDate: letter.birthdayDate,
        wishText: letter.wishText,
        musicTrackId: letter.musicTrackId,
        musicTrackIds: letter.musicTrackIds,
        playerStyle: letter.playerStyle,
        locale: letter.locale,
        shareToken: letter.shareToken,
        hasPassword: letter.hasPassword,
        status: letter.status,
        updatedAt: letter.updatedAt,
      },
      photos: [],
      replies: [],
    },
    { status: 201 },
  );

  if (isNewCookie && rawToken) {
    res.cookies.set(GUEST_COOKIE_NAME, rawToken, getGuestCookieOptions());
  }

  return res;
}
