'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { useRouter } from '@/i18n/navigation';
import type { AppRole, StaffRole } from '@/lib/security/roles';

export interface SessionUser {
  id: string;
  email: string | null;
  role: AppRole;
  staffRole: StaffRole | null;
}

interface SessionContextValue {
  user: SessionUser | null;
  authConfigured: boolean;
  isLoading: boolean;
  refreshSession: () => Promise<SessionUser | null>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [authConfigured, setAuthConfigured] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async (): Promise<SessionUser | null> => {
    try {
      const res = await fetch('/api/v1/auth/session', { cache: 'no-store' });
      if (!res.ok) {
        setUser(null);
        return null;
      }
      const json = (await res.json()) as {
        authConfigured?: boolean;
        user?: SessionUser | null;
      };
      setAuthConfigured(Boolean(json.authConfigured));
      const nextUser = json.user ?? null;
      setUser(nextUser);
      return nextUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const signOut = useCallback(async () => {
    try {
      if (authConfigured) {
        const { createBrowserSupabaseClient } = await import('@/lib/supabase/client');
        const supabase = createBrowserSupabaseClient();
        await supabase.auth.signOut();
      }
    } finally {
      setUser(null);
      router.push('/');
      router.refresh();
    }
  }, [authConfigured, router]);

  return (
    <SessionContext.Provider
      value={{ user, authConfigured, isLoading, refreshSession, signOut }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error('useSession must be used within SessionProvider');
  }
  return ctx;
}
