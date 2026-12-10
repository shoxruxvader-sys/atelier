'use client';

import React, { Suspense, useState } from 'react';
import { useTranslations } from 'next-intl';
import { usePathname } from '@/i18n/navigation';
import { CreationProvider, useCreation } from '@/features/creation/CreationProvider';
import {
  AutosaveIndicator,
  ConflictBanner,
  WizardProgress,
} from '@/components/creation/WizardChrome';
import { StationeryPreview } from '@/components/stationery/StationeryPreview';

function StudioBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations('wizard');
  const { config } = useCreation();
  const [showMobilePreview, setShowMobilePreview] = useState(false);

  const isWideStep =
    pathname.endsWith('/create/stationery') ||
    pathname.endsWith('/create/editor') ||
    pathname.endsWith('/create/preview');

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <WizardProgress />
        <div className="flex items-center gap-3">
          {!isWideStep && config && (
            <button
              type="button"
              onClick={() => setShowMobilePreview((v) => !v)}
              aria-expanded={showMobilePreview}
              className="lg:hidden rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs font-medium cursor-pointer"
            >
              {showMobilePreview ? '✕' : t('livePreviewLabel')}
            </button>
          )}
          <AutosaveIndicator />
        </div>
      </div>
      <ConflictBanner />

      {!isWideStep && config && showMobilePreview && (
        <div className="mb-6 lg:hidden rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 p-4">
          <StationeryPreview
            config={config}
            sampleGreeting={t('sampleGreeting')}
            sampleBody={t('sampleBody')}
            sampleSignature={t('sampleSignature')}
          />
        </div>
      )}

      {isWideStep || !config ? (
        <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)] sm:p-10">
          {children}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr] lg:items-start">
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)] sm:p-8">
            {children}
          </div>
          <aside className="hidden lg:block lg:sticky lg:top-6 rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-5">
            <p className="mb-3 text-xs uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
              {t('livePreviewLabel')}
            </p>
            <StationeryPreview
              config={config}
              sampleGreeting={t('sampleGreeting')}
              sampleBody={t('sampleBody')}
              sampleSignature={t('sampleSignature')}
            />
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
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl px-4 py-12 text-sm">Loading…</div>}>
      <CreationProvider>
        <StudioBody>{children}</StudioBody>
      </CreationProvider>
    </Suspense>
  );
}
