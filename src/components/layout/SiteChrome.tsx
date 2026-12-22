'use client';

import React from 'react';
import { usePathname } from '@/i18n/navigation';
import { SessionProvider } from '@/features/auth/SessionProvider';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppFooter } from '@/components/layout/AppFooter';
import { CollageOrnaments } from '@/components/layout/CollageOrnaments';
import { EnvelopeIntroOverlay } from '@/components/layout/EnvelopeIntroOverlay';

function ChromeInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const skipIntroOverlay =
    pathname.startsWith('/l/') || pathname === '/auth' || pathname.startsWith('/auth/');

  if (isAdminRoute) {
    return <>{children}</>;
  }

  return (
    <>
      {!skipIntroOverlay && <EnvelopeIntroOverlay />}
      <CollageOrnaments />
      <AppHeader />
      <main className="relative z-10 flex-1">{children}</main>
      <AppFooter />
    </>
  );
}

export function SiteChrome({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <SessionProvider>
        <ChromeInner>{children}</ChromeInner>
      </SessionProvider>
    </ThemeProvider>
  );
}
