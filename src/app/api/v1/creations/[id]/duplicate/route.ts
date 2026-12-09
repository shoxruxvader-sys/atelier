import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { duplicateCreationForActor } from '@/lib/creations/repository';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import { getGuestTokenHashFromRequest } from '@/lib/security/guest-session';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const guestTokenHash = getGuestTokenHashFromRequest(req);
  const user = await getAuthenticatedUser();

  if (!guestTokenHash && !user) {
    return apiError('UNAUTHORIZED', 'Session required to duplicate a creation');
  }

  const result = await duplicateCreationForActor({
    creationId: id,
    guestTokenHash,
    ownerId: user?.id ?? null,
  });

  if (!result.ok) {
    return result.reason === 'NOT_FOUND'
      ? apiError('NOT_FOUND', 'Creation not found')
      : apiError('FORBIDDEN', 'You do not own this creation');
  }

  return NextResponse.json(
    {
      id: result.creation.id,
      status: result.creation.status,
      version: result.creation.version,
    },
    { status: 201 },
  );
}
