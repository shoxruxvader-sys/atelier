import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import { MAX_AUDIO_BYTES, MAX_IMAGE_BYTES } from '@/lib/creations/media-repository';
import { getCreationById } from '@/lib/creations/repository';
import {
  canAccessCreation,
  hasCreationActor,
  resolveCreationActor,
} from '@/lib/security/creation-access';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

const completeSchema = z.object({
  mediaId: z.string().uuid(),
  mediaType: z.enum(['audio', 'image']),
  mimeType: z.string().trim().min(3).max(120),
  sizeBytes: z.number().int().positive(),
  storagePath: z.string().trim().min(8).max(320),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required');
  }

  if (!isSupabaseConfigured()) {
    return apiError('VALIDATION_ERROR', 'Direct upload completion is only used with Supabase.');
  }

  const creation = await getCreationById(id);
  if (!creation) {
    return apiError('NOT_FOUND', 'Creation not found');
  }
  if (!canAccessCreation(creation, actor)) {
    return apiError('FORBIDDEN', 'You do not own this creation');
  }

  const raw = await req.json().catch(() => null);
  const parsed = completeSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid upload completion payload.');
  }

  const { mediaId, mediaType, mimeType, sizeBytes, storagePath } = parsed.data;
  const maxBytes = mediaType === 'image' ? MAX_IMAGE_BYTES : MAX_AUDIO_BYTES;
  if (sizeBytes > maxBytes) {
    return apiError(
      'VALIDATION_ERROR',
      mediaType === 'image' ? 'Image file must be 5 MB or smaller' : 'Audio file must be 20 MB or smaller',
    );
  }

  const expectedPrefix = `${mediaType === 'image' ? 'images' : 'audio'}/${id}/${mediaId}.`;
  if (!storagePath.startsWith(expectedPrefix) || storagePath.includes('..')) {
    return apiError('FORBIDDEN', 'Invalid storage path for this creation.');
  }

  const folder = `${mediaType === 'image' ? 'images' : 'audio'}/${id}`;
  const fileName = storagePath.slice(folder.length + 1);
  const supabase = createServiceRoleClient();

  // Confirm the object was actually uploaded to Supabase Storage
  const { data: listed, error: listErr } = await supabase.storage
    .from('creation-media')
    .list(folder, { search: fileName, limit: 5 });

  const uploadedObj = listed?.find((item) => item.name === fileName);
  if (listErr || !uploadedObj) {
    return apiError('VALIDATION_ERROR', 'Uploaded audio file was not found in storage.');
  }

  const storedSize = Number(
    (uploadedObj.metadata as { size?: number } | null)?.size ?? sizeBytes,
  );
  if (storedSize <= 0 || storedSize > maxBytes) {
    await supabase.storage.from('creation-media').remove([storagePath]).catch(() => {});
    return apiError('VALIDATION_ERROR', 'Uploaded file size exceeds the allowed limit.');
  }

  const { data, error } = await supabase
    .from('creation_media')
    .insert({
      id: mediaId,
      creation_id: id,
      storage_path: storagePath,
      media_type: mediaType,
      mime_type: mimeType,
      size_bytes: storedSize,
    })
    .select('id, media_type, mime_type, size_bytes')
    .single();

  if (error || !data) {
    return apiError('INTERNAL_ERROR', error?.message || 'Failed to register uploaded media.');
  }

  return NextResponse.json(
    {
      mediaId: data.id,
      mediaType: data.media_type,
      url: `/api/v1/media/${data.id}`,
      mimeType: data.mime_type,
      sizeBytes: data.size_bytes,
    },
    { status: 201 },
  );
}
