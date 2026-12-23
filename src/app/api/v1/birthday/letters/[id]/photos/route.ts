import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { addBirthdayPhoto } from '@/lib/birthday/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';
import {
  BIRTHDAY_ALLOWED_MIME,
  BIRTHDAY_MAX_DIMENSION,
  BIRTHDAY_MAX_PHOTOS,
  BIRTHDAY_MAX_STORED_PHOTO_BYTES,
  type BirthdayAllowedMime,
} from '@/lib/validation/birthday';

function sniffAllowedImageMime(buf: Buffer): BirthdayAllowedMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buf.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  return null;
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const formData = await req.formData().catch(() => null);
  const file = formData?.get('file');
  if (!(file instanceof File)) {
    return apiError('VALIDATION_ERROR', 'Photo file is required.');
  }

  if (file.size <= 0 || file.size > BIRTHDAY_MAX_STORED_PHOTO_BYTES) {
    return apiError('VALIDATION_ERROR', 'Processed photo must be 1.5 MB or smaller.');
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detectedMime = sniffAllowedImageMime(buffer);
  const declaredMime = file.type as BirthdayAllowedMime;
  if (!detectedMime || !(declaredMime in BIRTHDAY_ALLOWED_MIME) || detectedMime !== declaredMime) {
    return apiError('VALIDATION_ERROR', 'Only WebP and JPEG images are accepted.');
  }

  const widthRaw = Number(formData?.get('width') ?? 0);
  const heightRaw = Number(formData?.get('height') ?? 0);
  const width = Number.isFinite(widthRaw) && widthRaw > 0 ? Math.round(widthRaw) : 1200;
  const height = Number.isFinite(heightRaw) && heightRaw > 0 ? Math.round(heightRaw) : 1200;

  if (width > BIRTHDAY_MAX_DIMENSION || height > BIRTHDAY_MAX_DIMENSION) {
    return apiError(
      'VALIDATION_ERROR',
      `Photo dimensions must not exceed ${BIRTHDAY_MAX_DIMENSION}px.`,
    );
  }

  const caption = typeof formData?.get('caption') === 'string' ? String(formData.get('caption')) : '';
  const photoDate =
    typeof formData?.get('photoDate') === 'string' && String(formData.get('photoDate')).trim()
      ? String(formData.get('photoDate')).trim()
      : null;

  const { id } = await params;
  const result = await addBirthdayPhoto({
    letterId: id,
    actor,
    buffer,
    mimeType: detectedMime,
    width,
    height,
    caption,
    photoDate,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Birthday letter not found.');
    if (result.reason === 'FORBIDDEN') {
      return apiError('FORBIDDEN', 'You do not have access to this birthday letter.');
    }
    if (result.reason === 'MAX_PHOTOS_EXCEEDED') {
      return apiError(
        'VALIDATION_ERROR',
        `You can upload at most ${BIRTHDAY_MAX_PHOTOS} photos.`,
      );
    }
    return apiError('VALIDATION_ERROR', 'Invalid photo file or dimensions.');
  }

  return NextResponse.json({ photo: result.photo }, { status: 201 });
}
