import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getDevBirthdayPhotoBinary } from '@/lib/birthday/repository';
import { verifySignedDevPhotoParams } from '@/lib/birthday/signed-photo-url';

/**
 * Local SQLite dev-mode private photo endpoint.
 * Strictly requires a valid, unexpired HMAC signature (?exp=...&sig=...).
 * Direct unsigned requests fail with HTTP 403.
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ photoId: string }> },
) {
  const { photoId } = await params;
  const exp = req.nextUrl.searchParams.get('exp');
  const sig = req.nextUrl.searchParams.get('sig');

  if (!verifySignedDevPhotoParams(photoId, exp, sig)) {
    return apiError('FORBIDDEN', 'A valid, unexpired signed URL is required.');
  }

  const binary = await getDevBirthdayPhotoBinary(photoId);
  if (!binary) {
    return apiError('NOT_FOUND', 'Photo not found.');
  }

  return new NextResponse(new Uint8Array(binary.buffer), {
    status: 200,
    headers: {
      'Content-Type': binary.mimeType,
      'Content-Length': String(binary.buffer.byteLength),
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
