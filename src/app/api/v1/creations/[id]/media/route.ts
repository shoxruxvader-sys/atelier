import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getCreationById } from '@/lib/creations/repository';
import {
  ALLOWED_AUDIO_MIME,
  ALLOWED_IMAGE_MIME,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
  saveAudioMedia,
  saveImageMedia,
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
    return apiError('VALIDATION_ERROR', 'Media file is required');
  }

  const isAudio = Boolean(ALLOWED_AUDIO_MIME[file.type]);
  const isImage = Boolean(ALLOWED_IMAGE_MIME[file.type]);

  if (!isAudio && !isImage) {
    return apiError(
      'VALIDATION_ERROR',
      'Unsupported media format. Allowed audio: MP3, M4A, AAC, OGG, WAV; images: WebP, JPEG, PNG',
    );
  }

  const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
  if (file.size <= 0 || file.size > maxBytes) {
    return apiError(
      'VALIDATION_ERROR',
      isImage ? 'Image file must be 5 MB or smaller' : 'Audio file must be 10 MB or smaller',
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const media = isImage
    ? await saveImageMedia({ creationId: id, buffer, mimeType: file.type })
    : await saveAudioMedia({ creationId: id, buffer, mimeType: file.type });

  return NextResponse.json(
    {
      mediaId: media.id,
      mediaType: media.mediaType,
      url: `/api/v1/media/${media.id}`,
      mimeType: media.mimeType,
      sizeBytes: media.sizeBytes,
    },
    { status: 201 },
  );
}
