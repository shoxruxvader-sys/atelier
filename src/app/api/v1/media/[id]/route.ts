import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getAudioMediaBinary } from '@/lib/creations/media-repository';
import { getCreationById } from '@/lib/creations/repository';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import { getGuestTokenHashFromRequest } from '@/lib/security/guest-session';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const media = await getAudioMediaBinary(id);
  if (!media) {
    return apiError('NOT_FOUND', 'Media not found');
  }

  const creation = await getCreationById(media.creationId);
  if (!creation) {
    return apiError('NOT_FOUND', 'Media not found');
  }

  const isPublished = creation.status === 'published';
  if (!isPublished) {
    const guestHash = getGuestTokenHashFromRequest(req);
    const user = await getAuthenticatedUser();
    const ownsByGuest = Boolean(guestHash && creation.guestTokenHash === guestHash);
    const ownsByUser = Boolean(user && creation.ownerId === user.id);
    if (!ownsByGuest && !ownsByUser) {
      return apiError('FORBIDDEN', 'You do not have access to this draft media.');
    }
  }

  const total = media.buffer.byteLength;
  const cacheControl = isPublished ? 'public, max-age=3600' : 'private, no-store';
  const rangeHeader = req.headers.get('range');

  if (rangeHeader) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Math.min(total - 1, Number(match[2])) : total - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start >= 0 && start <= end && end < total) {
        const chunk = media.buffer.subarray(start, end + 1);
        return new NextResponse(new Uint8Array(chunk), {
          status: 206,
          headers: {
            'Content-Type': media.mimeType,
            'Content-Length': String(chunk.byteLength),
            'Content-Range': `bytes ${start}-${end}/${total}`,
            'Accept-Ranges': 'bytes',
            'Cache-Control': cacheControl,
          },
        });
      }
    }
  }

  return new NextResponse(new Uint8Array(media.buffer), {
    status: 200,
    headers: {
      'Content-Type': media.mimeType,
      'Content-Length': String(total),
      'Accept-Ranges': 'bytes',
      'Cache-Control': cacheControl,
    },
  });
}
