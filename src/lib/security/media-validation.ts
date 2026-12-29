import {
  ALLOWED_AUDIO_MIME,
  ALLOWED_IMAGE_MIME,
  MAX_AUDIO_BYTES,
  MAX_IMAGE_BYTES,
} from '@/lib/creations/media-repository';

export type DetectedMediaFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'mp3'
  | 'm4a'
  | 'aac'
  | 'ogg'
  | 'wav'
  | 'webm';

export type MediaValidationFailureReason =
  | 'UNSUPPORTED_MIME'
  | 'EMPTY_FILE'
  | 'FILE_TOO_LARGE'
  | 'INVALID_MAGIC_BYTES'
  | 'MIME_SIGNATURE_MISMATCH';

export type MediaValidationResult =
  | {
      ok: true;
      mediaType: 'image' | 'audio';
      mimeType: string;
      detectedFormat: DetectedMediaFormat;
      sizeBytes: number;
    }
  | {
      ok: false;
      reason: MediaValidationFailureReason;
      message: string;
    };

const MIME_EXPECTED_FORMATS: Record<string, readonly DetectedMediaFormat[]> = {
  'image/png': ['png'],
  'image/jpeg': ['jpeg'],
  'image/jpg': ['jpeg'],
  'image/webp': ['webp'],
  'audio/mpeg': ['mp3'],
  'audio/mp3': ['mp3'],
  'audio/mp4': ['m4a'],
  'audio/x-m4a': ['m4a'],
  'audio/aac': ['aac', 'm4a'],
  'audio/ogg': ['ogg'],
  'audio/wav': ['wav'],
  'audio/x-wav': ['wav'],
  'audio/webm': ['webm'],
};

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] as const;

function matchesBytes(buf: Uint8Array, offset: number, expected: readonly number[]): boolean {
  if (buf.byteLength < offset + expected.length) return false;
  for (let i = 0; i < expected.length; i += 1) {
    if (buf[offset + i] !== expected[i]) return false;
  }
  return true;
}

function matchesAscii(buf: Uint8Array, offset: number, text: string): boolean {
  if (buf.byteLength < offset + text.length) return false;
  for (let i = 0; i < text.length; i += 1) {
    if (buf[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function isPrintableAscii(byte: number): boolean {
  return byte >= 0x20 && byte <= 0x7e;
}

/**
 * Inspects file header magic bytes to determine the actual media format.
 * Returns null if the buffer does not match any supported image or audio signature.
 */
export function detectMediaFormatFromBytes(buffer: Uint8Array): DetectedMediaFormat | null {
  if (buffer.byteLength < 3) {
    return null;
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (matchesBytes(buffer, 0, PNG_MAGIC)) {
    return 'png';
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpeg';
  }

  // RIFF containers: WebP ("RIFF....WEBP") and WAV ("RIFF....WAVE")
  if (buffer.byteLength >= 12 && matchesAscii(buffer, 0, 'RIFF')) {
    if (matchesAscii(buffer, 8, 'WEBP')) {
      return 'webp';
    }
    if (matchesAscii(buffer, 8, 'WAVE')) {
      return 'wav';
    }
    return null;
  }

  // OGG: "OggS"
  if (buffer.byteLength >= 4 && matchesAscii(buffer, 0, 'OggS')) {
    return 'ogg';
  }

  // WebM / Matroska EBML header: 1A 45 DF A3
  if (buffer.byteLength >= 4 && matchesBytes(buffer, 0, [0x1a, 0x45, 0xdf, 0xa3])) {
    return 'webm';
  }

  // ISO BMFF (M4A / MP4): box size >= 12, bytes 4..7 = "ftyp", printable 4-byte major brand
  if (buffer.byteLength >= 12 && matchesAscii(buffer, 4, 'ftyp')) {
    const boxSize =
      ((buffer[0] << 24) | (buffer[1] << 16) | (buffer[2] << 8) | buffer[3]) >>> 0;
    const brandPrintable =
      isPrintableAscii(buffer[8]) &&
      isPrintableAscii(buffer[9]) &&
      isPrintableAscii(buffer[10]) &&
      isPrintableAscii(buffer[11]);
    if (boxSize >= 12 && brandPrintable) {
      return 'm4a';
    }
  }

  // MP3 with ID3v2 header: "ID3"
  if (matchesAscii(buffer, 0, 'ID3')) {
    return 'mp3';
  }

  // Raw ADTS AAC frame sync: 12 sync bits (0xFFF) with layer bits == 00 (0xFF 0xF1 or 0xFF 0xF9)
  if (buffer[0] === 0xff && (buffer[1] & 0xf6) === 0xf0) {
    return 'aac';
  }

  // Raw MPEG Audio (MP3) frame sync without ID3 header:
  // 11 sync bits (0xFFE), valid MPEG version (bits != 01), valid layer (bits != 00)
  if (
    buffer[0] === 0xff &&
    (buffer[1] & 0xe0) === 0xe0 &&
    (buffer[1] & 0x18) !== 0x08 &&
    (buffer[1] & 0x06) !== 0x00
  ) {
    return 'mp3';
  }

  return null;
}

export function normalizeMediaMimeType(mimeType: string): string {
  return mimeType.split(';')[0]?.trim().toLowerCase() ?? '';
}

/**
 * Validates an uploaded media file on the server by checking:
 * 1) Allowed MIME type (image or audio)
 * 2) Non-empty size within type-specific byte limits
 * 3) Actual magic-byte signature matching the declared MIME type
 */
export function validateUploadedMedia(params: {
  buffer: Uint8Array;
  mimeType: string;
  maxImageBytes?: number;
  maxAudioBytes?: number;
}): MediaValidationResult {
  const normalizedMime = normalizeMediaMimeType(params.mimeType);
  const isImage = Boolean(ALLOWED_IMAGE_MIME[normalizedMime]);
  const isAudio = Boolean(ALLOWED_AUDIO_MIME[normalizedMime]);

  if (!isImage && !isAudio) {
    return {
      ok: false,
      reason: 'UNSUPPORTED_MIME',
      message:
        'Unsupported media format. Allowed audio: MP3, M4A, AAC, OGG, WAV, WebM; images: WebP, JPEG, PNG',
    };
  }

  const sizeBytes = params.buffer.byteLength;
  if (sizeBytes <= 0) {
    return {
      ok: false,
      reason: 'EMPTY_FILE',
      message: 'Uploaded media file is empty',
    };
  }

  const maxBytes = isImage
    ? (params.maxImageBytes ?? MAX_IMAGE_BYTES)
    : (params.maxAudioBytes ?? MAX_AUDIO_BYTES);

  if (sizeBytes > maxBytes) {
    return {
      ok: false,
      reason: 'FILE_TOO_LARGE',
      message: isImage
        ? 'Image file must be 5 MB or smaller'
        : 'Audio file must be 20 MB or smaller',
    };
  }

  const detectedFormat = detectMediaFormatFromBytes(params.buffer);
  if (!detectedFormat) {
    return {
      ok: false,
      reason: 'INVALID_MAGIC_BYTES',
      message: 'File content does not match any supported image or audio format',
    };
  }

  const expectedFormats = MIME_EXPECTED_FORMATS[normalizedMime] ?? [];
  if (!expectedFormats.includes(detectedFormat)) {
    return {
      ok: false,
      reason: 'MIME_SIGNATURE_MISMATCH',
      message: `Uploaded file signature (${detectedFormat}) does not match declared type (${normalizedMime})`,
    };
  }

  return {
    ok: true,
    mediaType: isImage ? 'image' : 'audio',
    mimeType: normalizedMime,
    detectedFormat,
    sizeBytes,
  };
}

export function inferMediaMimeFromFilename(fileName: string): string {
  const lower = fileName.trim().toLowerCase();
  if (lower.endsWith('.mp3')) return 'audio/mpeg';
  if (lower.endsWith('.m4a')) return 'audio/mp4';
  if (lower.endsWith('.aac')) return 'audio/aac';
  if (lower.endsWith('.ogg')) return 'audio/ogg';
  if (lower.endsWith('.wav')) return 'audio/wav';
  if (lower.endsWith('.webm')) return 'audio/webm';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return '';
}

/**
 * Validates declared file size + MIME + leading 64-byte magic-byte signature
 * before issuing a direct-to-storage signed upload URL (used to bypass
 * serverless 4.5 MB request body limits for 5–10 MB audio files).
 */
export function validateMediaHeaderAndDeclaredSize(params: {
  headerBuffer: Uint8Array;
  declaredSizeBytes: number;
  mimeType: string;
  maxImageBytes?: number;
  maxAudioBytes?: number;
}): MediaValidationResult {
  const normalizedMime = normalizeMediaMimeType(params.mimeType);
  const isImage = Boolean(ALLOWED_IMAGE_MIME[normalizedMime]);
  const isAudio = Boolean(ALLOWED_AUDIO_MIME[normalizedMime]);

  if (!isImage && !isAudio) {
    return {
      ok: false,
      reason: 'UNSUPPORTED_MIME',
      message:
        'Unsupported media format. Allowed audio: MP3, M4A, AAC, OGG, WAV, WebM; images: WebP, JPEG, PNG',
    };
  }

  if (!Number.isFinite(params.declaredSizeBytes) || params.declaredSizeBytes <= 0) {
    return {
      ok: false,
      reason: 'EMPTY_FILE',
      message: 'Uploaded media file is empty',
    };
  }

  const maxBytes = isImage
    ? (params.maxImageBytes ?? MAX_IMAGE_BYTES)
    : (params.maxAudioBytes ?? MAX_AUDIO_BYTES);

  if (params.declaredSizeBytes > maxBytes) {
    return {
      ok: false,
      reason: 'FILE_TOO_LARGE',
      message: isImage
        ? 'Image file must be 5 MB or smaller'
        : 'Audio file must be 20 MB or smaller',
    };
  }

  const detectedFormat = detectMediaFormatFromBytes(params.headerBuffer);
  if (!detectedFormat) {
    return {
      ok: false,
      reason: 'INVALID_MAGIC_BYTES',
      message: 'File content does not match any supported image or audio format',
    };
  }

  const expectedFormats = MIME_EXPECTED_FORMATS[normalizedMime] ?? [];
  if (!expectedFormats.includes(detectedFormat)) {
    return {
      ok: false,
      reason: 'MIME_SIGNATURE_MISMATCH',
      message: `Uploaded file signature (${detectedFormat}) does not match declared type (${normalizedMime})`,
    };
  }

  return {
    ok: true,
    mediaType: isImage ? 'image' : 'audio',
    mimeType: normalizedMime,
    detectedFormat,
    sizeBytes: params.declaredSizeBytes,
  };
}
