import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import { ALLOWED_AUDIO_MIME, ALLOWED_IMAGE_MIME } from '@/lib/creations/media-repository';
import { getCreationById } from '@/lib/creations/repository';
import {
  canAccessCreation,
  hasCreationActor,
  resolveCreationActor,
} from '@/lib/security/creation-access';
import {
  inferMediaMimeFromFilename,
  validateMediaHeaderAndDeclaredSize,
} from '@/lib/security/media-validation';
import { enforceDualRateLimit, extractClientIp } from '@/lib/security/rate-limit';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

const prepareSchema = z.object({
  fileName: z.string().trim().min(1).max(240),
  mimeType: z.string().trim().max(120).optional().default(''),
  sizeBytes: z.number().int().positive(),
  headerBase64: z.string().trim().min(4).max(512),
});

const MEDIA_UPLOAD_IP_LIMIT = 60;
const MEDIA_UPLOAD_ACTOR_LIMIT = 30;
const MEDIA_UPLOAD_WINDOW_SECONDS = 10 * 60;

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

  const raw = await req.json().catch(() => null);
  const parsed = prepareSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid media upload metadata.');
  }

  const effectiveMime =
    parsed.data.mimeType.trim() || inferMediaMimeFromFilename(parsed.data.fileName);

  let headerBuffer: Buffer;
  try {
    headerBuffer = Buffer.from(parsed.data.headerBase64, 'base64');
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid media header signature.');
  }

  const validation = validateMediaHeaderAndDeclaredSize({
    headerBuffer,
    declaredSizeBytes: parsed.data.sizeBytes,
    mimeType: effectiveMime,
  });

  if (!validation.ok) {
    return apiError('VALIDATION_ERROR', validation.message, {
      reason: validation.reason,
    });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      mode: 'proxy',
      uploadUrl: `/api/v1/creations/${encodeURIComponent(id)}/media`,
      mimeType: validation.mimeType,
      mediaType: validation.mediaType,
    });
  }

  const ext =
    validation.mediaType === 'image'
      ? ALLOWED_IMAGE_MIME[validation.mimeType]
      : ALLOWED_AUDIO_MIME[validation.mimeType];
  if (!ext) {
    return apiError('VALIDATION_ERROR', 'Unsupported media format.');
  }

  const mediaId = crypto.randomUUID();
  const folder = validation.mediaType === 'image' ? 'images' : 'audio';
  const storagePath = `${folder}/${id}/${mediaId}.${ext}`;

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase.storage
    .from('creation-media')
    .createSignedUploadUrl(storagePath);

  if (error || !data?.signedUrl) {
    return apiError(
      'INTERNAL_ERROR',
      error?.message || 'Could not initialize direct media upload.',
    );
  }

  return NextResponse.json({
    mode: 'direct',
    mediaId,
    mediaType: validation.mediaType,
    mimeType: validation.mimeType,
    sizeBytes: validation.sizeBytes,
    storagePath,
    signedUrl: data.signedUrl,
    token: data.token,
  });
}
