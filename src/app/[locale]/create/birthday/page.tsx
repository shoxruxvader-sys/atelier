'use client';

import React, { Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { BirthdayCreatorStudio } from '@/components/birthday/BirthdayCreatorStudio';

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
