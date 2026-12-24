import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  canAccessBirthdayLetter,
  deleteBirthdayLetterWithStorage,
  getBirthdayLetterByCreationId,
  getBirthdayLetterById,
  listBirthdayReplies,
  listLetterPhotos,
  signLetterPhotos,
  updateBirthdayLetter,
} from '@/lib/birthday/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';
import { updateBirthdayLetterSchema } from '@/lib/validation/birthday';

async function resolveLetterByIdOrCreationId(id: string) {
  const byId = await getBirthdayLetterById(id);
  if (byId) return byId;
  return getBirthdayLetterByCreationId(id);
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const { id } = await params;
  const letter = await resolveLetterByIdOrCreationId(id);
  if (!letter) {
    return apiError('NOT_FOUND', 'Birthday letter not found.');
  }
  if (!canAccessBirthdayLetter(letter, actor)) {
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  const [rawPhotos, replies] = await Promise.all([
    listLetterPhotos(letter.id),
    listBirthdayReplies(letter.id),
  ]);
  const photos = await signLetterPhotos(rawPhotos);

  return NextResponse.json({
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
    photos,
    replies,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body.');
  }

  const parsed = updateBirthdayLetterSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid birthday letter update.', {
      issues: parsed.error.flatten(),
    });
  }

  const { id } = await params;
  const target = await resolveLetterByIdOrCreationId(id);
  if (!target) {
    return apiError('NOT_FOUND', 'Birthday letter not found.');
  }

  const result = await updateBirthdayLetter({
    id: target.id,
    actor,
    patch: {
      locale: parsed.data.locale,
      recipientName: parsed.data.recipientName,
      senderName: parsed.data.senderName,
      birthdayDate:
        parsed.data.birthdayDate === '' ? null : parsed.data.birthdayDate,
      wishText: parsed.data.wishText,
      musicTrackId: parsed.data.musicTrackId,
      musicTrackIds: parsed.data.musicTrackIds,
      playerStyle: parsed.data.playerStyle,
    },
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Birthday letter not found.');
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  return NextResponse.json({
    letter: {
      id: result.letter.id,
      creationId: result.letter.creationId,
      recipientName: result.letter.recipientName,
      senderName: result.letter.senderName,
      birthdayDate: result.letter.birthdayDate,
      wishText: result.letter.wishText,
      musicTrackId: result.letter.musicTrackId,
      musicTrackIds: result.letter.musicTrackIds,
      playerStyle: result.letter.playerStyle,
      locale: result.letter.locale,
      shareToken: result.letter.shareToken,
      hasPassword: result.letter.hasPassword,
      status: result.letter.status,
      updatedAt: result.letter.updatedAt,
    },
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const { id } = await params;
  const target = await resolveLetterByIdOrCreationId(id);
  if (!target) {
    return apiError('NOT_FOUND', 'Birthday letter not found.');
  }

  const result = await deleteBirthdayLetterWithStorage(target.id, actor);
  if (result.status !== 'OK') {
    if (result.status === 'NOT_FOUND') {
      return apiError('NOT_FOUND', 'Birthday letter not found.');
    }
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  return NextResponse.json({
    deleted: true,
    id: target.id,
    removedStorageCount: result.removedStoragePaths.length,
  });
}
