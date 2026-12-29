import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { getDevDb } from '@/lib/creations/repository';

export const MAX_AUDIO_BYTES = 20 * 1024 * 1024; // 20 MB
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_AUDIO_MIME: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/webm': 'webm',
};

export const ALLOWED_IMAGE_MIME: Record<string, string> = {
  'image/webp': 'webp',
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
};

export interface MediaRecord {
  id: string;
  creationId: string;
  storagePath: string;
  mediaType: 'audio' | 'image';
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
}

export async function saveAudioMedia(params: {
  creationId: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<MediaRecord> {
  const ext = ALLOWED_AUDIO_MIME[params.mimeType];
  if (!ext) {
    throw new Error('Unsupported audio MIME type');
  }
  if (params.buffer.byteLength <= 0 || params.buffer.byteLength > MAX_AUDIO_BYTES) {
    throw new Error('Audio file size out of range (max 20 MB)');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const fileName = `${id}.${ext}`;
  const storagePath = `audio/${params.creationId}/${fileName}`;

  if (!isSupabaseConfigured()) {
    const mediaDir = path.join(process.cwd(), 'data', 'media');
    fs.mkdirSync(mediaDir, { recursive: true });
    fs.writeFileSync(path.join(mediaDir, fileName), params.buffer);

    const db = getDevDb();
    db.prepare(
      `INSERT INTO creation_media (id, creation_id, storage_path, media_type, mime_type, size_bytes, created_at)
       VALUES (?, ?, ?, 'audio', ?, ?, ?)`,
    ).run(id, params.creationId, fileName, params.mimeType, params.buffer.byteLength, now);

    return {
      id,
      creationId: params.creationId,
      storagePath: fileName,
      mediaType: 'audio',
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      createdAt: now,
    };
  }

  const supabase = createServiceRoleClient();
  const { error: uploadError } = await supabase.storage
    .from('creation-media')
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data, error } = await supabase
    .from('creation_media')
    .insert({
      id,
      creation_id: params.creationId,
      storage_path: storagePath,
      media_type: 'audio',
      mime_type: params.mimeType,
      size_bytes: params.buffer.byteLength,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to register media record');
  }

  return {
    id: data.id,
    creationId: data.creation_id,
    storagePath: data.storage_path,
    mediaType: data.media_type,
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    createdAt: data.created_at,
  };
}

export async function saveImageMedia(params: {
  creationId: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<MediaRecord> {
  const ext = ALLOWED_IMAGE_MIME[params.mimeType];
  if (!ext) {
    throw new Error('Unsupported image MIME type');
  }
  if (params.buffer.byteLength <= 0 || params.buffer.byteLength > MAX_IMAGE_BYTES) {
    throw new Error('Image file size out of range (max 5 MB)');
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const fileName = `${id}.${ext}`;
  const storagePath = `images/${params.creationId}/${fileName}`;

  if (!isSupabaseConfigured()) {
    const mediaDir = path.join(process.cwd(), 'data', 'media');
    fs.mkdirSync(mediaDir, { recursive: true });
    fs.writeFileSync(path.join(mediaDir, fileName), params.buffer);

    const db = getDevDb();
    db.prepare(
      `INSERT INTO creation_media (id, creation_id, storage_path, media_type, mime_type, size_bytes, created_at)
       VALUES (?, ?, ?, 'image', ?, ?, ?)`,
    ).run(id, params.creationId, fileName, params.mimeType, params.buffer.byteLength, now);

    return {
      id,
      creationId: params.creationId,
      storagePath: fileName,
      mediaType: 'image',
      mimeType: params.mimeType,
      sizeBytes: params.buffer.byteLength,
      createdAt: now,
    };
  }

  const supabase = createServiceRoleClient();
  const { error: uploadError } = await supabase.storage
    .from('creation-media')
    .upload(storagePath, params.buffer, {
      contentType: params.mimeType,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data, error } = await supabase
    .from('creation_media')
    .insert({
      id,
      creation_id: params.creationId,
      storage_path: storagePath,
      media_type: 'image',
      mime_type: params.mimeType,
      size_bytes: params.buffer.byteLength,
    })
    .select('*')
    .single();

  if (error || !data) {
    throw new Error(error?.message || 'Failed to register image media record');
  }

  return {
    id: data.id,
    creationId: data.creation_id,
    storagePath: data.storage_path,
    mediaType: data.media_type,
    mimeType: data.mime_type,
    sizeBytes: data.size_bytes,
    createdAt: data.created_at,
  };
}

export async function getAudioMediaBinary(
  mediaId: string,
): Promise<{ creationId: string; buffer: Buffer; mimeType: string } | null> {
  if (!isSupabaseConfigured()) {
    const db = getDevDb();
    const row = db
      .prepare('SELECT creation_id, storage_path, mime_type FROM creation_media WHERE id = ?')
      .get(mediaId) as { creation_id: string; storage_path: string; mime_type: string } | undefined;
    if (!row) return null;

    const filePath = path.join(process.cwd(), 'data', 'media', row.storage_path);
    if (!fs.existsSync(filePath)) return null;
    return {
      creationId: row.creation_id,
      buffer: fs.readFileSync(filePath),
      mimeType: row.mime_type,
    };
  }

  const supabase = createServiceRoleClient();
  const { data: row, error } = await supabase
    .from('creation_media')
    .select('creation_id, storage_path, mime_type')
    .eq('id', mediaId)
    .maybeSingle();

  if (error || !row) return null;

  const { data: blob, error: dlError } = await supabase.storage
    .from('creation-media')
    .download(row.storage_path);

  if (dlError || !blob) return null;
  const arrayBuffer = await blob.arrayBuffer();
  return {
    creationId: row.creation_id,
    buffer: Buffer.from(arrayBuffer),
    mimeType: row.mime_type,
  };
}
