'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { InvitationExperience } from '@/components/invitation/InvitationExperience';
import { demoContent, type InvitationLocale } from '@/components/invitation/demoContent';

/**
 * Full-viewport host wrapper for /[locale]/invitation.
 * Non-overlapping top bar sits above the 736x1308 scaled artboard, and
 * scrolling down reveals the RSVP / details second section cleanly.
 */
export function InvitationPageShell() {
  const locale = useLocale() as InvitationLocale;
  const t = useTranslations('invitation');

  return (
    <main
      data-testid="invitation-page-shell"
      className="flex min-h-[100dvh] w-full flex-col items-center overflow-x-hidden px-3 py-5 sm:px-4 sm:py-8"
      style={{
        background: 'radial-gradient(circle at 50% 20%, #2e060c 0%, #160306 62%, #0c0204 100%)',
      }}
    >
      <div className="w-full max-w-[440px]">
        <InvitationExperience
          content={demoContent}
          initialLanguage={locale}
          backLink={
            <Link
              href="/occasions"
              data-testid="invitation-back-link"
              className="inline-flex min-h-[32px] items-center whitespace-nowrap rounded-full border border-[#cfc5bc]/35 bg-[#2e060c]/85 px-3 py-1 font-[family-name:var(--font-cormorant-sc)] text-[11px] uppercase tracking-[0.1em] text-[#efe6dc] transition-opacity hover:opacity-85"
            >
              ← {t('backToAtelier')}
            </Link>
          }
        />
      </div>
    </main>
  );
}
