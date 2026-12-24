'use client';

import React from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { InvitationExperience } from '@/components/invitation/InvitationExperience';
import { demoContent, type InvitationLocale } from '@/components/invitation/demoContent';

/**
 * Full-viewport host wrapper for /[locale]/invitation.
 * Matches the dark burgundy-black radial surround and centered 9:16 portrait stage
 * from the Digital Invitation spec while providing an accessible return link to Atelier.
 */
export function InvitationPageShell() {
  const locale = useLocale() as InvitationLocale;
  const t = useTranslations('invitation');

  return (
    <main
      data-testid="invitation-page-shell"
      className="relative grid min-h-[100dvh] w-full place-items-center overflow-x-hidden px-3 py-12 sm:p-4"
      style={{
        background: 'radial-gradient(circle at center, #2d0c13 0%, #160508 65%, #0c0204 100%)',
      }}
    >
      <Link
        href="/occasions"
        data-testid="invitation-back-link"
        className="fixed top-3 left-3 z-50 inline-flex min-h-[36px] items-center rounded-full border border-[#c5a36b]/40 bg-[#160508]/80 px-3.5 py-1.5 font-[family-name:var(--font-cormorant)] text-xs uppercase tracking-[0.18em] text-[#f3efe6]/90 backdrop-blur-sm transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c5a36b]"
      >
        ← {t('backToAtelier')}
      </Link>

      <div
        className="w-full overflow-hidden rounded-[4px]"
        style={{
          maxWidth: 'min(460px, calc(100dvh * 9 / 16 - 18px))',
          minWidth: '280px',
          boxShadow: '0 24px 80px rgba(0, 0, 0, 0.55)',
        }}
      >
        <InvitationExperience content={demoContent} initialLanguage={locale} />
      </div>
    </main>
  );
}
