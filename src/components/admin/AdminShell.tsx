'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { LanguageSwitcher } from '@/components/layout/LanguageSwitcher';
import { useSession } from '@/features/auth/SessionProvider';
import type { AuthenticatedUser } from '@/lib/security/auth-server';

interface AdminShellProps {
  user: AuthenticatedUser;
  children: React.ReactNode;
}

const SECTIONS = [
  { id: 'overview', key: 'navOverview' },
  { id: 'creations', key: 'navCreations' },
  { id: 'occasions', key: 'navOccasions' },
  { id: 'collections', key: 'navCollections' },
  { id: 'assets', key: 'navAssets' },
] as const;

export function AdminShell({ user, children }: AdminShellProps) {
  const t = useTranslations('admin');
  const { signOut } = useSession();

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F3EC] text-[var(--color-text-primary)]">
      {/* Compact Admin Top Bar */}
      <header className="border-b border-[var(--color-border)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/admin"
              className="font-[family-name:var(--font-display)] text-xl font-semibold tracking-wide"
            >
              {t('brandWordmark')}
            </Link>
            {user.staffRole && (
              <span className="rounded-full border border-[#F4ECDD]/30 bg-white/10 px-2.5 py-0.5 text-[11px] uppercase tracking-wider">
                {t(`roles.${user.staffRole}`)}
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {user.email && (
              <span className="hidden opacity-85 sm:inline">{user.email}</span>
            )}
            <Link
              href="/"
              className="rounded-[var(--radius-control)] border border-[#F4ECDD]/30 px-2.5 py-1 hover:bg-white/10 transition-colors"
            >
              {t('backToSite')}
            </Link>
            <button
              type="button"
              onClick={() => void signOut()}
              className="rounded-[var(--radius-control)] border border-[#F4ECDD]/30 px-2.5 py-1 hover:bg-white/10 transition-colors cursor-pointer"
            >
              {t('signOut')}
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Section Nav + Language Switcher */}
      <div className="border-b border-[var(--color-border)] bg-[var(--color-surface)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          <nav aria-label={t('navLabel')} className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-wider">
            {SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className="text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)] transition-colors"
              >
                {t(s.key)}
              </a>
            ))}
          </nav>
          <LanguageSwitcher />
        </div>
      </div>

      {/* Main Back-Office Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
        {children}
      </main>
    </div>
  );
}
