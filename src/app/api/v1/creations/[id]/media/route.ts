import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getCreationById } from '@/lib/creations/repository';
import {
  ALLOWED_AUDIO_MIME,
  MAX_AUDIO_BYTES,
  saveAudioMedia,
} from '@/lib/creations/media-repository';
import {
  canAccessCreation,
  hasCreationActor,
  resolveCreationActor,
} from '@/lib/security/creation-access';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required');
  }

  const creation = await getCreationById(id);
  if (!creation) {
    return apiError('NOT_FOUND', 'Creation not found');
  }
  if (!canAccessCreation(creation, actor)) {
    return apiError('FORBIDDEN', 'You do not own this creation');
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) {
    return apiError('VALIDATION_ERROR', 'Audio file is required');
  }

  if (!ALLOWED_AUDIO_MIME[file.type]) {
    return apiError(
      'VALIDATION_ERROR',
      'Unsupported audio format. Allowed: MP3, M4A, AAC, OGG, WAV',
    );
  }

  if (file.size <= 0 || file.size > MAX_AUDIO_BYTES) {
    return apiError('VALIDATION_ERROR', 'Audio file must be 10 MB or smaller');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const media = await saveAudioMedia({
    creationId: id,
    buffer,
    mimeType: file.type,
  });

  return NextResponse.json(
    {
      mediaId: media.id,
      url: `/api/v1/media/${media.id}`,
      mimeType: media.mimeType,
      sizeBytes: media.sizeBytes,
    },
    { status: 201 },
  );
}
