import type { Metadata } from 'next';
import { VintageCassetteRoom } from '@/components/birthday/VintageCassetteRoom';

export const metadata: Metadata = {
  title: 'Vintage Cassette — Atelier',
  description: 'Dark Persian vintage analog cassette room by Atelier.',
};

export default function VintageCassettePage() {
  return <VintageCassetteRoom />;
}
