import type { NextRequest } from 'next/server';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import { getGuestTokenHashFromRequest } from '@/lib/security/guest-session';

export interface CreationActor {
  guestTokenHash: string | null;
  ownerId: string | null;
}

export interface CreationOwnership {
  ownerId: string | null;
  guestTokenHash: string | null;
}

/**
 * Resolves both possible actors for a creation request:
 * - Guest session hash from the HttpOnly cookie
 * - Authenticated user ID from Supabase session (when configured)
 */
export async function resolveCreationActor(req: NextRequest): Promise<CreationActor> {
  const guestTokenHash = getGuestTokenHashFromRequest(req);
  const user = await getAuthenticatedUser();
  return {
    guestTokenHash,
    ownerId: user?.id ?? null,
  };
}

export function hasCreationActor(actor: CreationActor): boolean {
  return Boolean(actor.guestTokenHash || actor.ownerId);
}

/**
 * Grants access if the creation is owned by the signed-in user OR matches
 * the caller's guest session hash.
 */
export function canAccessCreation(
  creation: CreationOwnership,
  actor: CreationActor,
): boolean {
  const ownsByOwner = Boolean(actor.ownerId && creation.ownerId && creation.ownerId === actor.ownerId);
  const ownsByGuest = Boolean(
    actor.guestTokenHash &&
      creation.guestTokenHash &&
      creation.guestTokenHash === actor.guestTokenHash,
  );
  return ownsByOwner || ownsByGuest;
}
