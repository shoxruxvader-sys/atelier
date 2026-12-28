import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import {
  publishCreationForGuest,
  unpublishCreationForGuest,
} from '@/lib/creations/share-repository';
import { hasCreationActor, resolveCreationActor } from '@/lib/security/creation-access';

const publishBodySchema = z.object({
  password: z.string().max(72).optional().nullable(),
  keepExistingPassword: z.boolean().optional(),
  customSlug: z.string().max(40).optional(),
  revealAt: z.string().max(64).optional().nullable(),
});

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required');
  }

  const rawBody = await req.json().catch(() => ({}));
  const parsed = publishBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid publish options');
  }

  const result = await publishCreationForGuest({
    creationId: id,
    guestTokenHash: actor.guestTokenHash,
    ownerId: actor.ownerId,
    password: parsed.data.password,
    keepExistingPassword: parsed.data.keepExistingPassword,
    customSlug: parsed.data.customSlug,
    revealAt: parsed.data.revealAt,
  });

  if (!result.ok) {
    if (result.reason === 'NOT_FOUND') {
      return apiError('NOT_FOUND', 'Creation not found');
    }
    if (result.reason === 'FORBIDDEN') {
      return apiError('FORBIDDEN', 'You do not own this creation');
    }
    if (result.reason === 'EMPTY_BODY') {
      return apiError('VALIDATION_ERROR', 'Add your letter message before publishing');
    }
    if (result.reason === 'INVALID_REVEAL_AT') {
      return apiError(
        'VALIDATION_ERROR',
        'Scheduled reveal time must be a valid future date and time.',
      );
    }
    return apiError('VALIDATION_ERROR', 'Password must be at least 4 characters');
  }

  return NextResponse.json({
    slug: result.slug,
    hasPassword: result.hasPassword,
    revealAt: result.revealAt ?? null,
    status: 'published',
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const actor = await resolveCreationActor(req);
  if (!hasCreationActor(actor)) {
    return apiError('UNAUTHORIZED', 'Session required');
  }

  const res = await unpublishCreationForGuest({
    creationId: id,
    guestTokenHash: actor.guestTokenHash,
    ownerId: actor.ownerId,
  });
  if (res === 'NOT_FOUND') {
    return apiError('NOT_FOUND', 'Creation not found');
  }
  if (res === 'FORBIDDEN') {
    return apiError('FORBIDDEN', 'You do not own this creation');
  }

  return NextResponse.json({ status: 'unpublished' });
}
