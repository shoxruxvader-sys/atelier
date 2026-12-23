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

/**
 * Uploads an audio file using XMLHttpRequest so we receive real byte-level
 * upload progress, detect the post-transfer server processing phase, and
 * support immediate cancellation via AbortSignal.
 */
export function uploadAudioWithProgress(
  options: UploadAudioOptions,
): Promise<UploadAudioResult> {
  const { url, file, signal, onProgress, onTransferComplete } = options;

  return new Promise<UploadAudioResult>((resolve, reject) => {
    if (signal?.aborted) {
      const abortErr = new Error('Upload cancelled');
      abortErr.name = 'AbortError';
      reject(abortErr);
      return;
    }

    const xhr = new XMLHttpRequest();
    const formData = new FormData();
    formData.append('file', file);

    let lastReported = 0;

    const handleAbortSignal = () => {
      xhr.abort();
    };

    const cleanup = () => {
      signal?.removeEventListener('abort', handleAbortSignal);
    };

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
          json?.error?.message ||
            json?.message ||
            `Upload failed (${xhr.status || 'network error'})`,
        ),
      );
    });

    xhr.addEventListener('error', () => {
      cleanup();
      reject(new Error('Network error while uploading audio'));
    });

    xhr.addEventListener('abort', () => {
      cleanup();
      const abortErr = new Error('Upload cancelled');
      abortErr.name = 'AbortError';
      reject(abortErr);
    });

    xhr.open('POST', url, true);
    xhr.send(formData);
  });
}
