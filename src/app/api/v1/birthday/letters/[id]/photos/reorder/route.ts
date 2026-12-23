import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { reorderBirthdayPhotos } from '@/lib/birthday/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';
import { reorderBirthdayPhotosSchema } from '@/lib/validation/birthday';

export async function PUT(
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

  const parsed = reorderBirthdayPhotosSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid photo order.', {
      issues: parsed.error.flatten(),
    });
  }

  const { id } = await params;
  const result = await reorderBirthdayPhotos({
    letterId: id,
    actor,
    photoIds: parsed.data.photoIds,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Birthday letter not found.');
    if (result.reason === 'FORBIDDEN') {
      return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
    }
    return apiError('VALIDATION_ERROR', 'Photo order does not match current uploaded photos.');
  }

  return NextResponse.json({ photos: result.photos });
}
