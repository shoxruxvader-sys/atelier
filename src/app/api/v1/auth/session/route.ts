import { NextResponse } from 'next/server';
import { getAuthenticatedUser } from '@/lib/security/auth-server';
import { isSupabaseConfigured } from '@/lib/supabase/server';

export async function GET() {
  const user = await getAuthenticatedUser();
  return NextResponse.json({
    authConfigured: isSupabaseConfigured(),
    user,
  });
}
