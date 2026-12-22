import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { duplicateCreationForActor } from '@/lib/creations/repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);

  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required to duplicate a creation');
  }

  const result = await duplicateCreationForActor({
    creationId: id,
    guestTokenHash: actor.guestTokenHash,
    ownerId: actor.ownerId,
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
