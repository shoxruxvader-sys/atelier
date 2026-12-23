import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { deleteBirthdayPhoto, updateBirthdayPhotoMeta } from '@/lib/birthday/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';
import { updateBirthdayPhotoMetaSchema } from '@/lib/validation/birthday';

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; photoId: string }> },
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

  const parsed = updateBirthdayPhotoMetaSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid photo caption or date.', {
      issues: parsed.error.flatten(),
    });
  }

  const { id, photoId } = await params;
  const result = await updateBirthdayPhotoMeta({
    letterId: id,
    photoId,
    actor,
    caption: parsed.data.caption,
    photoDate: parsed.data.photoDate,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Photo not found.');
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  return NextResponse.json({ photo: result.photo });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; photoId: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const { id, photoId } = await params;
  const outcome = await deleteBirthdayPhoto({ letterId: id, photoId, actor });
  if (outcome === 'NOT_FOUND') return apiError('NOT_FOUND', 'Photo not found.');
  if (outcome === 'FORBIDDEN') {
    return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
  }

  return NextResponse.json({ deleted: true, photoId });
}
