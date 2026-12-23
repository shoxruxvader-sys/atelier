'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { LanguageSwitcher } from './LanguageSwitcher';
import { useSession } from '@/features/auth/SessionProvider';
import { useAtelierTheme } from '@/components/layout/ThemeProvider';

type NavKey = 'occasions' | 'collections' | 'myCreations' | 'create';

interface NavItemDef {
  key: NavKey;
  href: string;
  labelKey: 'occasions' | 'collections' | 'myCreations' | 'create';
  homeSectionId?: string;
}

const NAV_ITEMS: readonly NavItemDef[] = [
  { key: 'occasions', href: '/occasions', labelKey: 'occasions', homeSectionId: 'section-occasions' },
  { key: 'collections', href: '/collections', labelKey: 'collections', homeSectionId: 'section-collections' },
  { key: 'myCreations', href: '/my-creations', labelKey: 'myCreations' },
  { key: 'create', href: '/create', labelKey: 'create', homeSectionId: 'section-create' },
] as const;

const HOME_OBSERVED_SECTIONS: ReadonlyArray<{ id: string; navKey: NavKey }> = [
  { id: 'home-top', navKey: 'occasions' },
  { id: 'section-collections', navKey: 'collections' },
  { id: 'section-occasions', navKey: 'occasions' },
  { id: 'section-create', navKey: 'create' },
];

function getRouteActiveKey(pathname: string): NavKey | null {
  if (pathname === '/occasions' || pathname.startsWith('/occasions/')) return 'occasions';
  if (pathname === '/collections' || pathname.startsWith('/collections/')) return 'collections';
  if (pathname === '/my-creations' || pathname.startsWith('/my-creations/')) return 'myCreations';
  if (pathname === '/create' || pathname.startsWith('/create/')) return 'create';
  return null;
}

export function AppHeader() {
  const t = useTranslations();
  const pathname = usePathname();
  const { user, isLoading, signOut } = useSession();
  const { theme, toggleTheme } = useAtelierTheme();

  const isHome = pathname === '/';
  const [activeKey, setActiveKey] = useState<NavKey | null>(() =>
    isHome ? 'occasions' : getRouteActiveKey(pathname),
  );
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const headerRef = useRef<HTMLElement | null>(null);
  const mobileNavRef = useRef<HTMLElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const mobileNavItemRefs = useRef<Record<NavKey, HTMLAnchorElement | null>>({
    occasions: null,
    collections: null,
    myCreations: null,
    create: null,
  });

  // Sync active item with route changes & close dropdowns
  useEffect(() => {
    setAccountOpen(false);
    setMobileOpen(false);
    setActiveKey(isHome ? 'occasions' : getRouteActiveKey(pathname));
  }, [isHome, pathname]);

  // Keep html scroll-padding-top matched to sticky header height
  useEffect(() => {
    const syncOffset = () => {
      const h = headerRef.current?.offsetHeight ?? 72;
      document.documentElement.style.scrollPaddingTop = `${h + 8}px`;
    };
    syncOffset();
    window.addEventListener('resize', syncOffset);
    return () => window.removeEventListener('resize', syncOffset);
  }, []);

  // Scroll-spy on Home page using IntersectionObserver + top/bottom edge guards
  useEffect(() => {
    if (!isHome) return;

    const observed = HOME_OBSERVED_SECTIONS.map((s) => ({
      ...s,
      el: document.getElementById(s.id),
    })).filter((s): s is { id: string; navKey: NavKey; el: HTMLElement } => Boolean(s.el));

    if (observed.length === 0) return;

    const navHeight = headerRef.current?.offsetHeight ?? 72;
    const visibleMap = new Map<string, IntersectionObserverEntry>();

    const pickActive = () => {
      // Top of page -> first item active
      if (window.scrollY <= 24) {
        setActiveKey('occasions');
        return;
      }
      // Bottom of page -> last section active even if short
      const atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24;
      if (atBottom) {
        setActiveKey('create');
        return;
      }

      // Among currently intersecting sections, pick the one closest to the top below nav
      let best: { navKey: NavKey; dist: number } | null = null;
      for (const item of observed) {
        const entry = visibleMap.get(item.id);
        if (entry?.isIntersecting) {
          const dist = Math.abs(entry.boundingClientRect.top - navHeight);
          if (!best || dist < best.dist) {
            best = { navKey: item.navKey, dist };
          }
        }
      }
      if (best) {
        setActiveKey(best.navKey);
      }
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          visibleMap.set(entry.target.id, entry);
        }
        pickActive();
      },
      {
        rootMargin: `-${navHeight}px 0px -55% 0px`,
        threshold: 0,
      },
    );

    for (const item of observed) {
      observer.observe(item.el);
    }

    const onScroll = () => {
      if (
        window.scrollY <= 24 ||
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 24
      ) {
        pickActive();
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    pickActive();

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
    };
  }, [isHome]);

  // Auto-scroll active item horizontally inside mobile nav (never hijacking window scroll)
  useEffect(() => {
    if (!activeKey) return;
    const nav = mobileNavRef.current;
    const el = mobileNavItemRefs.current[activeKey];
    if (nav && el && nav.scrollWidth > nav.clientWidth) {
      const targetLeft = el.offsetLeft - (nav.clientWidth - el.clientWidth) / 2;
      nav.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
    }
  }, [activeKey]);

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

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, item: NavItemDef) => {
      if (!isHome || !item.homeSectionId) return;
      const target = document.getElementById(item.homeSectionId);
      if (!target) return;
      e.preventDefault();
      setActiveKey(item.key);
      const navHeight = headerRef.current?.offsetHeight ?? 72;
      const top = Math.max(
        0,
        target.getBoundingClientRect().top + window.scrollY - navHeight - 8,
      );
      window.scrollTo({ top, behavior: 'smooth' });
    },
    [isHome],
  );

  const handleSignOut = async () => {
    setAccountOpen(false);
    setMobileOpen(false);
    await signOut();
  };

  const navItemClass = (active: boolean) =>
    active
      ? 'atelier-nav-item font-label-sans shrink-0 rounded-[var(--radius-pill)] bg-[var(--color-accent)] px-3.5 py-2 text-xs uppercase tracking-wider text-[var(--color-accent-contrast)] shadow-sm'
      : 'atelier-nav-item font-label-sans shrink-0 rounded-[var(--radius-pill)] px-3 py-2 text-xs uppercase tracking-wider text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]';

  return (
    <header
      ref={headerRef}
      className="sticky top-0 z-50 border-b border-[var(--color-border)] bg-[var(--color-surface)]/95 backdrop-blur-sm"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link href="/" className="flex items-baseline gap-3 shrink-0">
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
          className="hidden md:flex items-center gap-3 text-sm"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeKey === item.key;
            return (
              <Link
                key={item.key}
                href={item.href}
                aria-current={active ? 'true' : undefined}
                onClick={(e) => handleNavClick(e, item)}
                className={navItemClass(active)}
              >
                {t(`navigation.${item.labelKey}`)}
              </Link>
            );
          })}

          {/* Role-aware account control */}
          {!isLoading && !user && (
            <Link
              href="/auth/sign-in"
              className="shrink-0 whitespace-nowrap rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs uppercase tracking-wider text-[var(--color-text-primary)] hover:bg-[var(--color-surface-muted)] transition-colors"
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

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'ivory'
                ? t('navigation.switchToVelvet')
                : t('navigation.switchToIvory')
            }
            title={
              theme === 'ivory' ? t('navigation.themeVelvet') : t('navigation.themeIvory')
            }
            className="font-label-sans inline-flex min-h-[44px] shrink-0 whitespace-nowrap items-center justify-center gap-1.5 rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 px-3 text-[11px] uppercase tracking-wider text-[var(--color-text-primary)] hover:border-[var(--color-accent)] cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="h-3 w-3 shrink-0 rounded-full border border-[var(--color-gold)]"
              style={{ backgroundColor: theme === 'ivory' ? '#6a1628' : '#f1e6d6' }}
            />
            <span>
              {theme === 'ivory' ? t('navigation.themeVelvet') : t('navigation.themeIvory')}
            </span>
          </button>

          <LanguageSwitcher />
        </nav>

        {/* Mobile controls */}
        <div className="flex items-center gap-1.5 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              theme === 'ivory'
                ? t('navigation.switchToVelvet')
                : t('navigation.switchToIvory')
            }
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/60 cursor-pointer"
          >
            <span
              aria-hidden="true"
              className="h-4 w-4 rounded-full border border-[var(--color-gold)]"
              style={{ backgroundColor: theme === 'ivory' ? '#6a1628' : '#f1e6d6' }}
            />
          </button>
          <LanguageSwitcher />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={t('navigation.menu')}
            onClick={() => setMobileOpen((v) => !v)}
            className="min-h-[44px] min-w-[44px] rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs font-medium cursor-pointer"
          >
            {mobileOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile sticky horizontally scrollable nav bar */}
      <nav
        ref={mobileNavRef}
        aria-label="Mobile section navigation"
        className="atelier-nav-scroll flex items-center gap-2 border-t border-[var(--color-border)]/70 px-4 py-2 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const active = activeKey === item.key;
          return (
            <Link
              key={item.key}
              ref={(node) => {
                mobileNavItemRefs.current[item.key] = node;
              }}
              href={item.href}
              aria-current={active ? 'true' : undefined}
              onClick={(e) => handleNavClick(e, item)}
              className={navItemClass(active)}
            >
              {t(`navigation.${item.labelKey}`)}
            </Link>
          );
        })}
      </nav>

      {/* Mobile account drawer */}
      {mobileOpen && (
        <div className="border-t border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-3 md:hidden">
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
      )}
    </header>
  );
}
