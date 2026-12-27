'use client';

import React, { Suspense } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import '@/styles/birthday-tokens.css';

const BirthdayCreatorStudio = dynamic(
  () =>
    import('@/components/birthday/BirthdayCreatorStudio').then(
      (m) => m.BirthdayCreatorStudio,
    ),
  { ssr: false },
);

export default function CreateBirthdayPage() {
  const tStatus = useTranslations('status');
  return (
    <Suspense
      fallback={
        <div className="bday-theme flex min-h-screen items-center justify-center bg-[#25060F] text-[#F6ECD9]">
          <p className="bday-serif text-lg">{tStatus('loading')}</p>
        </div>
      }
    >
      <BirthdayCreatorStudio />
    </Suspense>
  );
}
