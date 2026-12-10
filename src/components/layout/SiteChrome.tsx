'use client';

import React from 'react';
import { usePathname } from '@/i18n/navigation';
import { SessionProvider } from '@/features/auth/SessionProvider';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppFooter } from '@/components/layout/AppFooter';

function ChromeInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      <AppHeader />
      <main className="flex-1">{children}</main>
      <AppFooter />
    </>
  );
}

export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <ChromeInner>{children}</ChromeInner>
    </SessionProvider>
  );
}
