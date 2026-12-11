'use client';

import React, { useEffect } from 'react';
import { usePathname } from '@/i18n/navigation';
import { SessionProvider } from '@/features/auth/SessionProvider';
import { AppHeader } from '@/components/layout/AppHeader';
import { AppFooter } from '@/components/layout/AppFooter';

function ChromeInner({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

  // Global dark-navy click halo tracker on any button / interactive link
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button, [role="button"], a[class*="rounded-"]') as
        | HTMLElement
        | null;
      if (!btn || (btn as HTMLButtonElement).disabled) return;
      btn.removeAttribute('data-navy-pulse');
      // Force reflow so rapid repeat clicks restart the dark-navy halo cleanly
      void btn.offsetWidth;
      btn.setAttribute('data-navy-pulse', 'true');
      window.setTimeout(() => {
        btn.removeAttribute('data-navy-pulse');
      }, 480);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => document.removeEventListener('pointerdown', onPointerDown, true);
  }, []);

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
