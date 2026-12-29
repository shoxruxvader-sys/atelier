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
import {
  normalizeMediaMimeType,
  validateUploadedMedia,
} from '@/lib/security/media-validation';
import {
  enforceDualRateLimit,
  extractClientIp,
} from '@/lib/security/rate-limit';

const MEDIA_UPLOAD_IP_LIMIT = 60;
const MEDIA_UPLOAD_ACTOR_LIMIT = 30;
const MEDIA_UPLOAD_WINDOW_SECONDS = 10 * 60; // 10 minutes

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required');
  }

  const rateLimit = await enforceDualRateLimit({
    scope: 'creations:media',
    ip: extractClientIp(req),
    actor,
    ipLimit: MEDIA_UPLOAD_IP_LIMIT,
    actorLimit: MEDIA_UPLOAD_ACTOR_LIMIT,
    windowSeconds: MEDIA_UPLOAD_WINDOW_SECONDS,
  });

  if (!rateLimit.allowed) {
    const res = apiError(
      'RATE_LIMITED',
      'Too many media uploads. Please wait a moment and try again.',
      { retryAfterSeconds: rateLimit.retryAfterSeconds },
    );
    res.headers.set('Retry-After', String(rateLimit.retryAfterSeconds));
    return res;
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

  const normalizedMime = normalizeMediaMimeType(file.type);
  const isAudio = Boolean(ALLOWED_AUDIO_MIME[normalizedMime]);
  const isImage = Boolean(ALLOWED_IMAGE_MIME[normalizedMime]);

  if (!isAudio && !isImage) {
    return apiError(
      'VALIDATION_ERROR',
      'Unsupported media format. Allowed audio: MP3, M4A, AAC, OGG, WAV, WebM; images: WebP, JPEG, PNG',
    );
  }

  const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
  if (file.size <= 0 || file.size > maxBytes) {
    return apiError(
      'VALIDATION_ERROR',
      isImage ? 'Image file must be 5 MB or smaller' : 'Audio file must be 20 MB or smaller',
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUploadedMedia({
    buffer,
    mimeType: file.type,
  });

  if (!validation.ok) {
    return apiError('VALIDATION_ERROR', validation.message, {
      reason: validation.reason,
    });
  }

  const media =
    validation.mediaType === 'image'
      ? await saveImageMedia({ creationId: id, buffer, mimeType: validation.mimeType })
      : await saveAudioMedia({ creationId: id, buffer, mimeType: validation.mimeType });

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
