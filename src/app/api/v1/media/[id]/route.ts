import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getAudioMediaBinary } from '@/lib/creations/media-repository';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const media = await getAudioMediaBinary(id);
  if (!media) {
    return apiError('NOT_FOUND', 'Media not found');
  }

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      'Content-Type': media.mimeType,
      'Content-Length': String(media.buffer.byteLength),
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
