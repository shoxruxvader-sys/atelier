import type { Metadata } from 'next';
import { setRequestLocale } from 'next-intl/server';
import { InvitationPageShell } from '@/components/invitation/InvitationPageShell';
import '@/styles/fonts-specialty.css';

export const metadata: Metadata = {
  title: 'Wedding Invitation — Atelier',
  description: 'Animated 9:16 embossed burgundy digital wedding invitation by Atelier.',
};

export default async function DigitalInvitationPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <InvitationPageShell />;
}
