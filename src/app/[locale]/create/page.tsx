'use client';

import { useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from '@/i18n/navigation';

export default function CreateIndexPage() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const qs = searchParams.toString();
    router.replace(qs ? `/create/occasion?${qs}` : '/create/occasion');
  }, [router, searchParams]);

  return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
}
