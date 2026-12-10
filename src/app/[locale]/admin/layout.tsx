import React from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { getAdminGateDecision, requireAdminUser } from '@/lib/security/auth-server';
import { AdminShell } from '@/components/admin/AdminShell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  await cookies();
  const { locale } = await params;
  const authResult = await requireAdminUser();
  const decision = getAdminGateDecision(authResult);

  if (decision.action === 'redirect') {
    redirect(`/${locale}${decision.destination}`);
  }

  return <AdminShell user={decision.user}>{children}</AdminShell>;
}
