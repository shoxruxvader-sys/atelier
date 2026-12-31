'use client';

import React, { Suspense, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { CreationProvider, useCreation } from '@/features/creation/CreationProvider';
import {
  AutosaveIndicator,
  ConflictBanner,
  WizardProgress,
} from '@/components/creation/WizardChrome';
import { StationeryPreview } from '@/components/stationery/StationeryPreview';
import '@/styles/fonts-specialty.css';

const WeddingInvitationLivePreview = dynamic(
  () =>
    import('@/components/invitation/WeddingInvitationLivePreview').then(
      (m) => m.WeddingInvitationLivePreview,
    ),
  { ssr: false },
);

const NewYearLivePreview = dynamic(
  () =>
    import('@/components/newyear/NewYearLivePreview').then(
      (m) => m.NewYearLivePreview,
    ),
  { ssr: false },
);

function StudioBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations('wizard');
  const { config } = useCreation();
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  const isWideStep =
    pathname.endsWith('/create/stationery') ||
    pathname.endsWith('/create/editor') ||
    pathname.endsWith('/create/preview');

  const isWedding = config?.occasion === 'wedding';
  const isNewYear = config?.occasion === 'newyear';
  const defaultWeddingScene = pathname.endsWith('/create/content') ? 'collage' : 'envelope';

  return (
    <div className="mx-auto max-w-6xl px-3.5 py-6 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-col gap-3">
        <WizardProgress />
        <div className="flex flex-wrap items-center justify-end gap-3">
          {!isWideStep && config && (
            <button
              type="button"
              onClick={() => setShowMobilePreview((v) => !v)}
              aria-expanded={showMobilePreview}
              className="font-label-sans lg:hidden min-h-[44px] rounded-[var(--radius-pill)] border border-[var(--color-border)] bg-[var(--color-surface)] px-4 py-2 text-xs uppercase tracking-wider font-medium cursor-pointer"
            >
              {showMobilePreview ? '✕' : t('livePreviewLabel')}
            </button>
          )}
          <AutosaveIndicator />
        </div>
      </div>
      <ConflictBanner />

      {!isWideStep && config && showMobilePreview && (
        <div className="collage-board mb-6 lg:hidden p-5">
          {isWedding ? (
            <WeddingInvitationLivePreview
              config={config}
              defaultScene={defaultWeddingScene}
              variant="sidebar"
            />
          ) : isNewYear ? (
            <NewYearLivePreview config={config} variant="sidebar" />
          ) : (
            <StationeryPreview
              config={config}
              sampleGreeting={t('sampleGreeting')}
              sampleBody={t('sampleBody')}
              sampleSignature={t('sampleSignature')}
            />
          )}
        </div>
      )}

      {isWideStep || !config ? (
        <div key={pathname} className="collage-board step-board-enter p-5 sm:p-9">
          {children}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.22fr_0.78fr] lg:items-start">
          <div key={pathname} className="collage-board step-board-enter min-w-0 p-5 sm:p-8">
            {children}
          </div>
          <aside className="collage-board hidden min-w-0 lg:block lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto p-5">
            <p className="font-label-sans mb-3 text-center text-[11px] uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
              {t('livePreviewLabel')}
            </p>
            {isWedding ? (
              <WeddingInvitationLivePreview
                config={config}
                defaultScene={defaultWeddingScene}
                variant="sidebar"
              />
            ) : isNewYear ? (
              <NewYearLivePreview config={config} variant="sidebar" />
            ) : (
              <StationeryPreview
                config={config}
                sampleGreeting={t('sampleGreeting')}
                sampleBody={t('sampleBody')}
                sampleSignature={t('sampleSignature')}
              />
            )}
          </aside>
        </div>
      )}
    </div>
  );
}

export default function CreateWizardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const tStatus = useTranslations('status');

  // Dedicated Birthday Photo-Story Studio uses its own Figma studio chrome
  if (pathname === '/create/birthday' || pathname.startsWith('/create/birthday/')) {
    return <>{children}</>;
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-[var(--color-text-secondary)]">
          {tStatus('loading')}
        </div>
      }
    >
      <CreationProvider>
        <StudioBody>{children}</StudioBody>
      </CreationProvider>
    </Suspense>
  );
}
