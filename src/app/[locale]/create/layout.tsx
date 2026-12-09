'use client';

import React, { Suspense } from 'react';
import { CreationProvider } from '@/features/creation/CreationProvider';
import {
  AutosaveIndicator,
  ConflictBanner,
  WizardProgress,
} from '@/components/creation/WizardChrome';

export default function CreateWizardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-12 text-sm">Loading…</div>}>
      <CreationProvider>
        <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <WizardProgress />
            <AutosaveIndicator />
          </div>
          <ConflictBanner />
          <div className="rounded-[var(--radius-card)] border border-[var(--color-border)] bg-[var(--color-surface)] p-6 shadow-[var(--shadow-soft)] sm:p-10">
            {children}
          </div>
        </div>
      </CreationProvider>
    </Suspense>
  );
}
