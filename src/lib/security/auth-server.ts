import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

export interface AuthenticatedUser {
  id: string;
  email: string | null;
  role: 'customer' | 'admin';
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

  let role: 'customer' | 'admin' = 'customer';
  try {
    const adminClient = createServiceRoleClient();
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', user.id)
      .maybeSingle();
    if (profile?.role === 'admin') {
      role = 'admin';
    }
  } catch {
    role = 'customer';
  }

  return {
    id: user.id,
    email: user.email ?? null,
    role,
  };
}

export async function requireAdminUser(): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; reason: 'SUPABASE_UNCONFIGURED' | 'UNAUTHORIZED' | 'FORBIDDEN' }
> {
  if (!isSupabaseConfigured()) {
    return { ok: false, reason: 'SUPABASE_UNCONFIGURED' };
  }
  const user = await getAuthenticatedUser();
  if (!user) {
    return { ok: false, reason: 'UNAUTHORIZED' };
  }
  if (user.role !== 'admin') {
    return { ok: false, reason: 'FORBIDDEN' };
  }
  return { ok: true, user };
}
