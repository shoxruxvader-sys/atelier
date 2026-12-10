import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  deleteCreationForGuest,
  getCreationById,
  updateCreationWithVersion,
} from '@/lib/creations/repository';
import { getShareMetaForCreation } from '@/lib/creations/share-repository';
import { GUEST_COOKIE_NAME, hashGuestToken } from '@/lib/security/guest-session';
import { updateCreationSchema } from '@/lib/validation/creation';

function getGuestHashFromRequest(req: NextRequest): string | null {
  const rawToken = req.cookies.get(GUEST_COOKIE_NAME)?.value;
  if (!rawToken || rawToken.length < 32) return null;
  return hashGuestToken(rawToken);
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guestHash = getGuestHashFromRequest(req);
  if (!guestHash) {
    return apiError('UNAUTHORIZED', 'A valid guest session is required.');
  }

  const { id } = await params;
  const creation = await getCreationById(id);
  if (!creation) {
    return apiError('NOT_FOUND', 'Creation not found.');
  }
  if (creation.guestTokenHash !== guestHash) {
    return apiError('FORBIDDEN', 'You do not have access to this creation.');
  }

  const shareMeta = await getShareMetaForCreation(id);

  return NextResponse.json({
    id: creation.id,
    status: creation.status,
    version: creation.version,
    config: creation.config,
    shareMeta,
    updatedAt: creation.updatedAt,
  });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guestHash = getGuestHashFromRequest(req);
  if (!guestHash) {
    return apiError('UNAUTHORIZED', 'A valid guest session is required.');
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return apiError('VALIDATION_ERROR', 'Invalid JSON body.');
  }

  const parsed = updateCreationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid update payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const { id } = await params;
  const result = await updateCreationWithVersion({
    id,
    guestTokenHash: guestHash,
    expectedVersion: parsed.data.expectedVersion,
    title: parsed.data.title,
    configPatch: parsed.data.config,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') return apiError('NOT_FOUND', 'Creation not found.');
    if (result.reason === 'FORBIDDEN') {
      return apiError('FORBIDDEN', 'You do not have access to this creation.');
    }
    return apiError('VERSION_CONFLICT', 'This letter has been updated elsewhere.', {
      serverVersion: result.serverCreation?.version,
      serverConfig: result.serverCreation?.config,
    });
  }

  return NextResponse.json({
    id: result.creation.id,
    version: result.creation.version,
    config: result.creation.config,
    updatedAt: result.creation.updatedAt,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const guestHash = getGuestHashFromRequest(req);
  if (!guestHash) {
    return apiError('UNAUTHORIZED', 'A valid guest session is required.');
  }

  const { id } = await params;
  const outcome = await deleteCreationForGuest(id, guestHash);
  if (outcome === 'NOT_FOUND') return apiError('NOT_FOUND', 'Creation not found.');
  if (outcome === 'FORBIDDEN') return apiError('FORBIDDEN', 'You do not have access to this creation.');

  return NextResponse.json({ deleted: true, id });
}
