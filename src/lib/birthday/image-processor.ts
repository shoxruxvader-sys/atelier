import {
  BIRTHDAY_MAX_DIMENSION,
  BIRTHDAY_MAX_RAW_PHOTO_BYTES,
  BIRTHDAY_MAX_STORED_PHOTO_BYTES,
  type BirthdayAllowedMime,
} from '@/lib/validation/birthday';

export type PhotoProcessErrorCode =
  | 'FILE_TOO_LARGE'
  | 'UNSUPPORTED_TYPE'
  | 'HEIC_UNSUPPORTED'
  | 'DECODE_FAILED'
  | 'TOO_LARGE_AFTER_COMPRESS';

export class PhotoProcessError extends Error {
  readonly code: PhotoProcessErrorCode;
  constructor(code: PhotoProcessErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

export interface ProcessedBirthdayPhoto {
  blob: Blob;
  mimeType: BirthdayAllowedMime;
  width: number;
  height: number;
  fileName: string;
}

/**
 * Pure helper: computes target dimensions keeping aspect ratio with max(w, h) <= maxSide.
 */
export function computeResizedDimensions(
  srcWidth: number,
  srcHeight: number,
  maxSide = BIRTHDAY_MAX_DIMENSION,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Invalid source image dimensions');
  }
  const longest = Math.max(srcWidth, srcHeight);
  if (longest <= maxSide) {
    return { width: Math.round(srcWidth), height: Math.round(srcHeight) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

/**
 * Pure helper: parses EXIF Orientation tag (1..8) from raw JPEG bytes.
 * Returns 1 when no orientation tag is found or the buffer is not a JPEG.
 */
export function readJpegExifOrientation(buffer: ArrayBuffer): number {
  const view = new DataView(buffer);
  if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
    return 1;
  }

  let offset = 2;
  const maxLen = view.byteLength;
  while (offset + 4 <= maxLen) {
    const marker = view.getUint16(offset, false);
    offset += 2;
    if (marker === 0xffe1) {
      // APP1 EXIF segment
      if (offset + 8 > maxLen) return 1;
      const segLen = view.getUint16(offset, false);
      const exifHeaderOffset = offset + 2;
      if (
        exifHeaderOffset + 6 <= maxLen &&
        view.getUint32(exifHeaderOffset, false) === 0x45786966 && // "Exif"
        view.getUint16(exifHeaderOffset + 4, false) === 0x0000
      ) {
        const tiffStart = exifHeaderOffset + 6;
        if (tiffStart + 8 > maxLen) return 1;
        const littleEndian = view.getUint16(tiffStart, false) === 0x4949;
        const firstIfdOffset = view.getUint32(tiffStart + 4, littleEndian);
        const ifdStart = tiffStart + firstIfdOffset;
        if (ifdStart + 2 > maxLen) return 1;
        const entries = view.getUint16(ifdStart, littleEndian);
        for (let i = 0; i < entries; i += 1) {
          const entryOffset = ifdStart + 2 + i * 12;
          if (entryOffset + 12 > maxLen) break;
          if (view.getUint16(entryOffset, littleEndian) === 0x0112) {
            const val = view.getUint16(entryOffset + 8, littleEndian);
            if (val >= 1 && val <= 8) return val;
          }
        }
      }
      offset += segLen;
    } else if ((marker & 0xff00) !== 0xff00) {
      break;
    } else {
      if (offset + 2 > maxLen) break;
      const len = view.getUint16(offset, false);
      if (len < 2) break;
      offset += len;
    }
  }

  return 1;
}

export function isHeicFile(file: Pick<File, 'name' | 'type'>): boolean {
  const type = (file.type || '').toLowerCase();
  const name = (file.name || '').toLowerCase();
  return (
    type === 'image/heic' ||
    type === 'image/heif' ||
    type === 'image/heic-sequence' ||
    type === 'image/heif-sequence' ||
    name.endsWith('.heic') ||
    name.endsWith('.heif')
  );
}

function applyExifCanvasTransform(
  ctx: CanvasRenderingContext2D,
  orientation: number,
  width: number,
  height: number,
) {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, width, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, width, height);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, height);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, height, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, height, width);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, width);
      break;
    default:
      break;
  }
}

async function encodeCanvasToBlob(
  canvas: HTMLCanvasElement,
  mime: BirthdayAllowedMime,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mime, quality);
  });
}

async function decodeViaImgElement(file: File): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(file);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Image decode failed'));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Browser-side preprocessing before upload:
 * 1. Rejects files > 10 MB.
 * 2. Detects HEIC/HEIF: decodes natively where supported (iOS/macOS Safari) or throws HEIC_UNSUPPORTED.
 * 3. Corrects phone EXIF rotation (via createImageBitmap imageOrientation: 'from-image' + EXIF fallback).
 * 4. Resizes longest edge to <= 1600 px preserving aspect ratio.
 * 5. Encodes to WebP (or JPEG fallback) at ~0.8 quality, stepping down if needed to stay <= 1.5 MB.
 */
export async function processBirthdayPhotoFile(file: File): Promise<ProcessedBirthdayPhoto> {
  if (file.size <= 0 || file.size > BIRTHDAY_MAX_RAW_PHOTO_BYTES) {
    throw new PhotoProcessError(
      'FILE_TOO_LARGE',
      'Image exceeds the 10 MB upload limit.',
    );
  }

  const heic = isHeicFile(file);
  if (
    !heic &&
    file.type &&
    !file.type.startsWith('image/')
  ) {
    throw new PhotoProcessError(
      'UNSUPPORTED_TYPE',
      'Only image files (JPEG, PNG, WebP, HEIC) are supported.',
    );
  }

  const rawBuffer = await file.arrayBuffer();
  const exifOrientation = readJpegExifOrientation(rawBuffer);

  let source: ImageBitmap | HTMLImageElement;
  let browserAlreadyOriented = false;

  if (typeof createImageBitmap === 'function') {
    try {
      source = await createImageBitmap(file, { imageOrientation: 'from-image' });
      // Modern browsers honor EXIF with imageOrientation: 'from-image'.
      browserAlreadyOriented = true;
    } catch {
      if (heic) {
        throw new PhotoProcessError(
          'HEIC_UNSUPPORTED',
          'HEIC images are not supported by this browser. Please export as JPEG or PNG.',
        );
      }
      try {
        source = await decodeViaImgElement(file);
        // Modern browsers also auto-orient <img> elements with CSS image-orientation: from-image,
        // unless EXIF orientation was stripped/ignored.
        browserAlreadyOriented = true;
      } catch {
        throw new PhotoProcessError('DECODE_FAILED', 'Could not read this image file.');
      }
    }
  } else {
    try {
      source = await decodeViaImgElement(file);
      browserAlreadyOriented = false;
    } catch {
      if (heic) {
        throw new PhotoProcessError(
          'HEIC_UNSUPPORTED',
          'HEIC images are not supported by this browser. Please export as JPEG or PNG.',
        );
      }
      throw new PhotoProcessError('DECODE_FAILED', 'Could not read this image file.');
    }
  }

  try {
    const rawW = 'naturalWidth' in source ? source.naturalWidth : source.width;
    const rawH = 'naturalHeight' in source ? source.naturalHeight : source.height;
    const needsManualRotation = !browserAlreadyOriented && exifOrientation > 1;
    const swapped = needsManualRotation && exifOrientation >= 5 && exifOrientation <= 8;

    const orientedW = swapped ? rawH : rawW;
    const orientedH = swapped ? rawW : rawH;
    const target = computeResizedDimensions(orientedW, orientedH, BIRTHDAY_MAX_DIMENSION);

    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new PhotoProcessError('DECODE_FAILED', 'Canvas rendering unavailable.');
    }

    // Warm cream backdrop in case of PNG transparency
    ctx.fillStyle = '#F6ECD9';
    ctx.fillRect(0, 0, target.width, target.height);

    if (needsManualRotation) {
      ctx.save();
      const drawW = swapped ? target.height : target.width;
      const drawH = swapped ? target.width : target.height;
      applyExifCanvasTransform(ctx, exifOrientation, drawW, drawH);
      ctx.drawImage(source, 0, 0, drawW, drawH);
      ctx.restore();
    } else {
      ctx.drawImage(source, 0, 0, target.width, target.height);
    }

    // Prefer WebP (~0.8 quality), fall back to JPEG if WebP encoding unsupported
    const qualities = [0.8, 0.72, 0.62, 0.5, 0.4];
    let preferredMime: BirthdayAllowedMime = 'image/webp';
    const probe = await encodeCanvasToBlob(canvas, 'image/webp', 0.8);
    if (!probe || probe.type !== 'image/webp') {
      preferredMime = 'image/jpeg';
    }

    let finalBlob: Blob | null =
      probe && probe.type === 'image/webp' && probe.size <= BIRTHDAY_MAX_STORED_PHOTO_BYTES
        ? probe
        : null;

    if (!finalBlob) {
      for (const q of qualities) {
        const candidate = await encodeCanvasToBlob(canvas, preferredMime, q);
        if (candidate && candidate.size <= BIRTHDAY_MAX_STORED_PHOTO_BYTES) {
          finalBlob = candidate;
          break;
        }
      }
    }

    if (!finalBlob || finalBlob.size > BIRTHDAY_MAX_STORED_PHOTO_BYTES) {
      throw new PhotoProcessError(
        'TOO_LARGE_AFTER_COMPRESS',
        'Image could not be compressed below 1.5 MB.',
      );
    }

    const baseName = (file.name || 'memory').replace(/\.[^.]+$/, '');
    const ext = preferredMime === 'image/webp' ? 'webp' : 'jpg';
    return {
      blob: finalBlob,
      mimeType: preferredMime,
      width: target.width,
      height: target.height,
      fileName: `${baseName}.${ext}`,
    };
  } finally {
    if ('close' in source && typeof source.close === 'function') {
      source.close();
    }
  }
}
