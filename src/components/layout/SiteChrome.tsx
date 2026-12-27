'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from '@/i18n/navigation';
import { SessionProvider } from '@/features/auth/SessionProvider';
import { ThemeProvider } from '@/components/layout/ThemeProvider';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppFooter } from '@/components/layout/AppFooter';
import { CollageOrnaments } from '@/components/layout/CollageOrnaments';

const EnvelopeIntroOverlay = dynamic(
  () =>
    import('@/components/layout/EnvelopeIntroOverlay').then(
      (m) => m.EnvelopeIntroOverlay,
    ),
  { ssr: false },
);

function ChromeInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isBirthdayStudio =
    pathname === '/create/birthday' || pathname.startsWith('/create/birthday/');
  const isVintageTapeRoom = pathname === '/tape' || pathname.startsWith('/tape/');
  const isInvitationPage =
    pathname === '/invitation' || pathname.startsWith('/invitation/');
  // The intro is a welcome, so it only greets people on the home page.
  const showIntroOverlay = pathname === '/';

  if (isAdminRoute || isBirthdayStudio || isVintageTapeRoom || isInvitationPage) {
    return <>{children}</>;
  }

  return (
    <>
      {showIntroOverlay && <EnvelopeIntroOverlay />}
      <div data-atelier-chrome="true">
        <CollageOrnaments />
        <AppHeader />
      </div>
      <main className="relative z-10 flex-1">{children}</main>
      <div data-atelier-chrome="true">
        <AppFooter />
      </div>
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
