import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { getAudioMediaBinary } from '@/lib/creations/media-repository';
import { getCreationById } from '@/lib/creations/repository';
import {
  getPublicShareBySlug,
  getShareMetaForCreation,
  isRevealLocked,
  isShareExpired,
} from '@/lib/creations/share-repository';
import { canAccessCreation, resolveCreationActor } from '@/lib/security/creation-access';
import { isRequestUnlockedForSlug } from '@/lib/security/unlock-cookie';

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

  const actor = await resolveCreationActor(req);
  const isOwner = canAccessCreation(creation, actor);
  let isPublicUnprotected = false;

  if (!isOwner) {
    if (creation.status !== 'published') {
      return apiError('FORBIDDEN', 'You do not have access to this draft media.');
    }

    const shareMeta = await getShareMetaForCreation(creation.id);
    if (
      !shareMeta ||
      shareMeta.revokedAt ||
      isShareExpired(shareMeta.expiresAt) ||
      isRevealLocked(shareMeta.revealAt)
    ) {
      return apiError('FORBIDDEN', 'This letter media is unavailable.');
    }

    if (shareMeta.hasPassword) {
      const publicShare = await getPublicShareBySlug(shareMeta.slug);
      const passwordHash = publicShare?.share.passwordHash ?? '';
      if (!passwordHash || !isRequestUnlockedForSlug(req, shareMeta.slug, passwordHash)) {
        return apiError('FORBIDDEN', 'Unlock this letter to access attached audio.');
      }
    }

    isPublicUnprotected = !shareMeta.hasPassword;
  }

  const total = media.buffer.byteLength;
  const cacheControl = isPublicUnprotected ? 'public, max-age=3600' : 'private, no-store';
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
