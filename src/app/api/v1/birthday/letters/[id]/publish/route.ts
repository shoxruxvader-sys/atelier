import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { publishBirthdayLetter, unpublishBirthdayLetter } from '@/lib/birthday/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';
import {
  BIRTHDAY_MAX_PHOTOS,
  BIRTHDAY_MIN_PHOTOS,
  publishBirthdayLetterSchema,
} from '@/lib/validation/birthday';

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const rawBody = await req.json().catch(() => ({}));
  const parsed = publishBirthdayLetterSchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid publish options.');
  }

  const { id } = await params;
  const result = await publishBirthdayLetter({
    letterId: id,
    actor,
    password: parsed.data.password,
    keepExistingPassword: parsed.data.keepExistingPassword,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Birthday letter not found.');
    if (result.reason === 'FORBIDDEN') {
      return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
    }
    if (result.reason === 'MISSING_FIELDS') {
      return apiError(
        'VALIDATION_ERROR',
        'Please complete recipient name, sender name, birthday date, and wish letter.',
      );
    }
    if (result.reason === 'PHOTO_COUNT_OUT_OF_RANGE') {
      return apiError(
        'VALIDATION_ERROR',
        `Please include between ${BIRTHDAY_MIN_PHOTOS} and ${BIRTHDAY_MAX_PHOTOS} photos before publishing.`,
        { photoCount: result.photoCount },
      );
    }
    return apiError('VALIDATION_ERROR', 'Passcode must be at least 4 characters.');
  }

  return NextResponse.json({
    shareToken: result.shareToken,
    slug: result.shareToken,
    hasPassword: result.hasPassword,
    status: 'published',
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
  const outcome = await unpublishBirthdayLetter(id, actor);
  if (outcome === 'NOT_FOUND') return apiError('NOT_FOUND', 'Birthday letter not found.');
  if (outcome === 'FORBIDDEN') {
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  return NextResponse.json({ status: 'unpublished' });
}
