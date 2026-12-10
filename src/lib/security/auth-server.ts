import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';
import { resolveUserRole, type AppRole, type StaffRole } from '@/lib/security/roles';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  role: AppRole;
  staffRole: StaffRole | null;
}

export type AdminAuthResult =
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: 'SUPABASE_UNCONFIGURED' | 'UNAUTHORIZED' | 'FORBIDDEN' };

export type AdminGateDecision =
  | { action: 'allow'; user: AuthenticatedUser }
  | { action: 'redirect'; destination: '/auth/sign-in?next=/admin' | '/my-creations' };

export function getAdminGateDecision(auth: AdminAuthResult): AdminGateDecision {
  if (auth.ok) {
    return { action: 'allow', user: auth.user };
  }
  if (auth.reason === 'FORBIDDEN') {
    return { action: 'redirect', destination: '/my-creations' };
  }
  return { action: 'redirect', destination: '/auth/sign-in?next=/admin' };
}

export async function getAuthenticatedUser(): Promise<AuthenticatedUser | null> {
  if (!isSupabaseConfigured()) return null;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const cookieStore = await cookies();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll() {
        // Server Components / read-only checks do not mutate auth cookies here.
      },
    },
  });

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  let resolved = resolveUserRole(null);
  try {
    const adminClient = createServiceRoleClient();
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    resolved = resolveUserRole(profile?.role);
  } catch {
    resolved = resolveUserRole(null);
  }

  return {
    id: user.id,
    email: user.email ?? null,
    role: resolved.role,
    staffRole: resolved.staffRole,
  };
}

export async function requireAdminUser(): Promise<AdminAuthResult> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'SUPABASE_UNCONFIGURED' };
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, reason: 'UNAUTHORIZED' };
  }
  if (user.role !== 'admin' || !user.staffRole) {
    return { ok: false, reason: 'FORBIDDEN' };
  }
  return { ok: true, user };
}
