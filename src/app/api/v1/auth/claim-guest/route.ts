import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { claimGuestBirthdayLettersForUser } from '@/lib/birthday/repository';
import { claimGuestCreationsForUser } from '@/lib/creations/repository';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import { getGuestTokenHashFromRequest } from '@/lib/security/guest-session';
import { isSupabaseConfigured } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  if (!isSupabaseConfigured()) {
    return apiError('VALIDATION_ERROR', 'Supabase Auth is not configured in this environment.');
  }

  const user = await getAuthenticatedUser();
  if (!user) {
    return apiError('UNAUTHORIZED', 'Sign in required before claiming guest drafts.');
  }

  const guestTokenHash = getGuestTokenHashFromRequest(req);
  if (!guestTokenHash) {
    return NextResponse.json({ claimed: 0 });
  }

  const claimed = await claimGuestCreationsForUser({
    guestTokenHash,
    userId: user.id,
  });
  await claimGuestBirthdayLettersForUser({
    guestTokenHash,
    userId: user.id,
  });

  return NextResponse.json({ claimed });
}
