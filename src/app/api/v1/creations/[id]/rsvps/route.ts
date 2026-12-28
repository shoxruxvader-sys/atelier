import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import {
  listWeddingRsvps,
  summarizeWeddingRsvps,
} from '@/lib/creations/engagement-repository';
import { getCreationById } from '@/lib/creations/repository';
import {
  canAccessCreation,
  hasCreationActor,
  resolveCreationActor,
} from '@/lib/security/creation-access';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'A valid session is required.');
  }

  const { id } = await context.params;
  const creation = await getCreationById(id);
  if (!creation) {
    return apiError('NOT_FOUND', 'Creation not found.');
  }

  if (!canAccessCreation(creation, actor)) {
    return apiError('FORBIDDEN', 'You do not have access to this creation.');
  }

  const rsvps = await listWeddingRsvps(creation.id);
  const summary = summarizeWeddingRsvps(rsvps);

  return NextResponse.json(
    { rsvps, summary },
    { headers: { 'Cache-Control': 'private, no-store' } },
  );
}
