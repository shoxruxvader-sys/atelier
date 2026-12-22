'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';

export default function CreateIndexPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tStatus = useTranslations('status');

  useEffect(() => {
    const qs = searchParams.toString();
    router.replace(qs ? `/create/occasion?${qs}` : '/create/occasion');
  }, [router, searchParams]);

  return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
}
