import type { Metadata } from 'next';
import React from 'react';
import '@/styles/fonts-specialty.css';
import '@/styles/birthday-tokens.css';

export const metadata: Metadata = {
  title: 'You have a letter',
  description: 'A sealed parchment letter is waiting for you on Atelier.',
  openGraph: {
    title: 'You have a letter — Atelier',
    description: 'Break the wax seal to read your letter.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'You have a letter — Atelier',
    description: 'Break the wax seal to read your letter.',
  },
};

export default function RecipientLetterLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
