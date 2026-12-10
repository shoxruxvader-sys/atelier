'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useSession } from '@/features/auth/SessionProvider';

export function AppHeader() {
  const t = useTranslations();
  const pathname = usePathname();
  const { user, isLoading, signOut } = useSession();

  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  // Close menus on route change
  useEffect(() => {
    setAccountOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  // Close menus on Escape or outside click
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAccountOpen(false);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  const handleSignOut = async () => {
    setAccountOpen(false);
    setMobileOpen(false);
    await signOut();
  };

  return (
    <header className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-baseline gap-3">
          <span className="font-[family-name:var(--font-display)] text-2xl font-semibold tracking-tight text-[var(--color-text-primary)]">
            {t('brand.name')}
          </span>
          <span className="hidden text-xs italic text-[var(--color-accent-gold)] lg:inline">
            {t('brand.tagline')}
          </span>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Main navigation"
          className="hidden md:flex items-center gap-5 text-sm"
        >
          <Link
            href="/occasions"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.occasions')}
          </Link>
          <Link
            href="/collections"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.collections')}
          </Link>
          <Link
            href="/my-creations"
            className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
          >
            {t('navigation.myCreations')}
          </Link>
          <Link
            href="/create"
            className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1.5 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] hover:opacity-90 transition-opacity"
          >
            {t('navigation.create')}
          </Link>

          {/* Role-aware account control */}
          {!isLoading && !user && (
            <Link
              href="/auth/sign-in"
              className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition-colors"
            >
              {t('navigation.signIn')}
            </Link>
          )}

          {!isLoading && user && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                onClick={() => setAccountOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
              >
                <span className="max-w-[140px] truncate">
                  {user.email || t('navigation.account')}
                </span>
                <span aria-hidden="true" className="text-[10px]">
                  ▾
                </span>
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-50 mt-2 w-56 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-2 shadow-[var(--shadow-card)]"
                >
                  {user.email && (
                    <div className="border-b border-[var(--color-border)] px-3 py-2 text-xs text-[var(--color-text-secondary)] truncate">
                      {user.email}
                    </div>
                  )}
                  <Link
                    role="menuitem"
                    href="/my-creations"
                    className="mt-1 block rounded-[var(--radius-control)] px-3 py-2 text-xs text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
                  >
                    {t('navigation.myCreations')}
                  </Link>
                  {user.role === 'admin' && (
                    <Link
                      role="menuitem"
                      href="/admin"
                      className="block rounded-[var(--radius-control)] px-3 py-2 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-surface-muted)]"
                    >
                      {t('navigation.admin')}
                    </Link>
                  )}
                  <button
                    role="menuitem"
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="mt-1 w-full rounded-[var(--radius-control)] px-3 py-2 text-left text-xs text-[var(--color-danger)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
                  >
                    {t('navigation.signOut')}
                  </button>
                </div>
              )}
            </div>
          )}

          <LanguageSwitcher />
        </nav>

        {/* Mobile controls */}
        <div className="flex items-center gap-2 md:hidden">
          <LanguageSwitcher />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={t('navigation.menu')}
            onClick={() => setMobileOpen((v) => !v)}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-4 md:hidden"
        >
          <div className="flex flex-col gap-2 text-sm">
            <Link
              href="/occasions"
              className="rounded-[var(--radius-control)] px-3 py-2 text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
            >
              {t('navigation.occasions')}
            </Link>
            <Link
              href="/collections"
              className="rounded-[var(--radius-control)] px-3 py-2 text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
            >
              {t('navigation.collections')}
            </Link>
            <Link
              href="/my-creations"
              className="rounded-[var(--radius-control)] px-3 py-2 text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)]"
            >
              {t('navigation.myCreations')}
            </Link>
            <Link
              href="/create"
              className="mt-1 rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3 py-2 text-center text-xs uppercase tracking-wider text-[var(--color-accent-contrast)]"
            >
              {t('navigation.create')}
            </Link>

            <div className="mt-2 border-t border-[var(--color-border)] pt-3">
              {!isLoading && !user && (
                <Link
                  href="/auth/sign-in"
                  className="block rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-2 text-center text-xs uppercase tracking-wider"
                >
                  {t('navigation.signIn')}
                </Link>
              )}

              {!isLoading && user && (
                <div className="space-y-1.5">
                  {user.email && (
                    <p className="px-3 text-xs text-[var(--color-text-secondary)] truncate">
                      {user.email}
                    </p>
                  )}
                  {user.role === 'admin' && (
                    <Link
                      href="/admin"
                      className="block rounded-[var(--radius-control)] px-3 py-2 text-xs font-medium text-[var(--color-accent)] hover:bg-[var(--color-surface-muted)]"
                    >
                      {t('navigation.admin')}
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full rounded-[var(--radius-control)] px-3 py-2 text-left text-xs text-[var(--color-danger)] hover:bg-[var(--color-surface-muted)] cursor-pointer"
                  >
                    {t('navigation.signOut')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </nav>
      )}
    </header>
  );
}
