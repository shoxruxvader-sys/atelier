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

function formatUploadHttpError(status: number, fallbackMessage?: string | null): string {
  if (fallbackMessage && fallbackMessage.trim()) return fallbackMessage;
  if (status === 413) {
    return 'Audio file is too large for the server proxy (max 10 MB).';
  }
  return `Upload failed (${status || 'network error'})`;
}

function uploadMultipartFallback(options: UploadAudioOptions): Promise<UploadAudioResult> {
  const { url, file, signal, onProgress, onTransferComplete } = options;

  return new Promise<UploadAudioResult>((resolve, reject) => {
    if (signal?.aborted) {
      reject(createAbortError());
      return;
    }

    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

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
      let json: { mediaId?: string; error?: { message?: string }; message?: string } | null = null;
      try {
        json = JSON.parse(xhr.responseText) as {
          mediaId?: string;
          error?: { message?: string };
          message?: string;
        };
      } catch {
        json = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && json?.mediaId) {
        resolve({ mediaId: json.mediaId });
        return;
      }

      reject(
        new Error(
          formatUploadHttpError(xhr.status, json?.error?.message || json?.message),
        ),
      );
    });

    xhr.addEventListener('error', () => {
      cleanup();
      reject(new Error('Network error while uploading audio'));
    });

    xhr.addEventListener('abort', () => {
      cleanup();
      reject(createAbortError());
    });

    xhr.open('POST', url, true);
    xhr.send(formData);
  });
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
      reject(new Error(formatUploadHttpError(xhr.status)));
    });

    xhr.addEventListener('error', () => {
      cleanup();
      reject(new Error('Network error while uploading audio'));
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
 * Uploads an audio file using direct-to-Supabase signed upload when available
 * (bypassing Vercel's 4.5 MB serverless body limit for 5–10 MB songs), with
 * automatic fallback to multipart proxy upload in SQLite dev mode.
 */
export async function uploadAudioWithProgress(
  options: UploadAudioOptions,
): Promise<UploadAudioResult> {
  const { url, file, signal, onProgress, onTransferComplete } = options;
  if (signal?.aborted) {
    throw createAbortError();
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

  if (prepareRes.status === 404 || prepareRes.status === 405) {
    return uploadMultipartFallback(options);
  }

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
    throw new Error(
      formatUploadHttpError(prepareRes.status, prepareJson.error?.message),
    );
  }

  if (prepareJson.mode === 'proxy' || !prepareJson.signedUrl) {
    return uploadMultipartFallback(options);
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
    throw new Error(
      formatUploadHttpError(completeRes.status, completeJson.error?.message),
    );
  }

  return { mediaId: completeJson.mediaId };
}
