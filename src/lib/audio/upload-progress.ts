export type AudioUploadStatus =
  | 'idle'
  | 'uploading'
  | 'processing'
  | 'success'
  | 'error'
  | 'cancelled';

export const MIN_UPLOAD_ANIMATION_MS = 1500;
export const SUCCESS_HOLD_MS = 1350;
export const FOLD_OUT_MS = 420;
export const MAX_AUDIO_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export const ALLOWED_AUDIO_ACCEPT =
  'audio/mpeg,audio/mp4,audio/x-m4a,audio/aac,audio/wav,audio/ogg,audio/webm,.mp3,.m4a,.aac,.wav,.ogg,.webm';

const ALLOWED_AUDIO_MIME_SET = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/webm',
]);

const ALLOWED_AUDIO_EXT_RE = /\.(mp3|m4a|aac|wav|ogg|webm)$/i;

/**
 * Validates file type and 20 MB size limit on the client before requesting
 * a signed upload URL or starting the upload animation.
 */
export function validateAudioFileBeforeUpload(file: Pick<File, 'name' | 'type' | 'size'>): string | null {
  if (!file || file.size <= 0) {
    return 'Selected audio file is empty.';
  }

  if (file.size > MAX_AUDIO_UPLOAD_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `Audio file is too large (${sizeMb} MB). Maximum allowed size is 20 MB.`;
  }

  const normalizedMime = file.type.split(';')[0]?.trim().toLowerCase() ?? '';
  const hasAllowedMime = normalizedMime ? ALLOWED_AUDIO_MIME_SET.has(normalizedMime) : false;
  const hasAllowedExt = ALLOWED_AUDIO_EXT_RE.test(file.name.trim());

  if (!hasAllowedMime && !hasAllowedExt) {
    return 'Unsupported audio format. Allowed types: MP3, M4A, AAC, WAV, OGG, WebM.';
  }

  return null;
}

/**
 * Ensures upload progress never moves backwards and never shows 100%
 * before the server explicitly confirms success.
 */
export function clampMonotonicProgress(
  current: number,
  incoming: number,
  serverConfirmed = false,
): number {
  const cap = serverConfirmed ? 100 : 99;
  const bounded = Math.max(0, Math.min(cap, incoming));
  return Math.max(current, bounded);
}

export interface UploadAudioResult {
  mediaId: string;
}

export interface UploadAudioOptions {
  url: string;
  file: File;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  onTransferComplete?: () => void;
}

function createAbortError(): Error {
  const abortErr = new Error('Upload cancelled');
  abortErr.name = 'AbortError';
  return abortErr;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function extractStorageErrorMessage(responseText: string): string | null {
  if (!responseText) return null;
  try {
    const parsed = JSON.parse(responseText) as {
      message?: string;
      error?: string | { message?: string };
    };
    if (typeof parsed.message === 'string' && parsed.message.trim()) {
      return parsed.message.trim();
    }
    if (typeof parsed.error === 'string' && parsed.error.trim()) {
      return parsed.error.trim();
    }
    if (parsed.error && typeof parsed.error === 'object' && parsed.error.message) {
      return parsed.error.message.trim();
    }
  } catch {
    const xmlMatch = responseText.match(/<Message>([^<]+)<\/Message>/i);
    if (xmlMatch?.[1]) return xmlMatch[1].trim();
  }
  return responseText.slice(0, 200).trim() || null;
}

function formatUploadHttpError(status: number, fallbackMessage?: string | null): string {
  if (fallbackMessage && fallbackMessage.trim()) {
    return status ? `${fallbackMessage.trim()} (${status})` : fallbackMessage.trim();
  }
  if (status === 413) {
    return 'Audio file exceeds the 20 MB storage limit (413).';
  }
  return `Upload failed (${status || 'network error'})`;
}

function putFileToSignedUrl(params: {
  signedUrl: string;
  file: File;
  mimeType: string;
  signal?: AbortSignal;
  onProgress?: (percent: number) => void;
  onTransferComplete?: () => void;
}): Promise<void> {
  const { signedUrl, file, mimeType, signal, onProgress, onTransferComplete } = params;

  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    let lastReported = 0;
    const handleAbortSignal = () => xhr.abort();
    const cleanup = () => signal?.removeEventListener('abort', handleAbortSignal);

    signal?.addEventListener('abort', handleAbortSignal, { once: true });

    xhr.upload.addEventListener('progress', (event) => {
      if (!event.lengthComputable || event.total <= 0) return;
      const rawPct = (event.loaded / event.total) * 99;
      lastReported = clampMonotonicProgress(lastReported, rawPct, false);
      onProgress?.(lastReported);
    });

    xhr.upload.addEventListener('load', () => {
      lastReported = clampMonotonicProgress(lastReported, 99, false);
      onProgress?.(lastReported);
      onTransferComplete?.();
    });

    xhr.addEventListener('load', () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve();
        return;
      }
      const detail = extractStorageErrorMessage(xhr.responseText);
      const formatted = formatUploadHttpError(xhr.status, detail);
      console.error('[audio-upload] Supabase Storage PUT failed', {
        status: xhr.status,
        message: detail,
        responseText: xhr.responseText?.slice(0, 500),
      });
      reject(new Error(formatted));
    });

    xhr.addEventListener('error', () => {
      cleanup();
      console.error('[audio-upload] Network error during Supabase Storage PUT', {
        status: xhr.status,
      });
      reject(new Error('Network error while uploading audio directly to storage'));
    });

    xhr.addEventListener('abort', () => {
      cleanup();
      reject(createAbortError());
    });

    xhr.open('PUT', signedUrl, true);
    xhr.setRequestHeader('Content-Type', mimeType);
    xhr.send(file);
  });
}

/**
 * Uploads an audio file directly from the browser to Supabase Storage using a
 * signed upload URL (never sending the file through a Next.js API route or
 * Server Action), then registers the uploaded object via `/complete`.
 */
export async function uploadAudioWithProgress(
  options: UploadAudioOptions,
): Promise<UploadAudioResult> {
  const { url, file, signal, onProgress, onTransferComplete } = options;
  if (signal?.aborted) {
    throw createAbortError();
  }

  const preValidationError = validateAudioFileBeforeUpload(file);
  if (preValidationError) {
    console.error('[audio-upload] Client pre-validation failed', {
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      message: preValidationError,
    });
    throw new Error(preValidationError);
  }

  const headerSlice = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  const headerBase64 = toBase64(headerSlice);

  const prepareRes = await fetch(`${url}/prepare`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      headerBase64,
    }),
  });

  const prepareJson = (await prepareRes.json().catch(() => ({}))) as {
    mode?: 'direct' | 'proxy';
    mediaId?: string;
    mediaType?: 'audio' | 'image';
    mimeType?: string;
    sizeBytes?: number;
    storagePath?: string;
    signedUrl?: string;
    error?: { message?: string };
  };

  if (!prepareRes.ok) {
    const message = formatUploadHttpError(prepareRes.status, prepareJson.error?.message);
    console.error('[audio-upload] Prepare signed URL failed', {
      status: prepareRes.status,
      message,
    });
    throw new Error(message);
  }

  if (prepareJson.mode !== 'direct' || !prepareJson.signedUrl) {
    const message = 'Direct Supabase Storage signed upload URL is not available.';
    console.error('[audio-upload] Signed upload URL missing', { prepareJson });
    throw new Error(message);
  }

  const mimeType = prepareJson.mimeType || file.type || 'audio/mpeg';

  await putFileToSignedUrl({
    signedUrl: prepareJson.signedUrl,
    file,
    mimeType,
    signal,
    onProgress,
    onTransferComplete,
  });

  const completeRes = await fetch(`${url}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      mediaId: prepareJson.mediaId,
      mediaType: prepareJson.mediaType ?? 'audio',
      mimeType,
      sizeBytes: prepareJson.sizeBytes ?? file.size,
      storagePath: prepareJson.storagePath,
    }),
  });

  const completeJson = (await completeRes.json().catch(() => ({}))) as {
    mediaId?: string;
    error?: { message?: string };
  };

  if (!completeRes.ok || !completeJson.mediaId) {
    const message = formatUploadHttpError(completeRes.status, completeJson.error?.message);
    console.error('[audio-upload] Complete registration failed', {
      status: completeRes.status,
      message,
    });
    throw new Error(message);
  }

  return { mediaId: completeJson.mediaId };
}
