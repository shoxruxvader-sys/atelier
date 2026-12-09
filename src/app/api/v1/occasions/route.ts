import { NextResponse } from 'next/server';
import { getOccasions } from '@/lib/catalog/repository';

export async function GET() {
  const result = await getOccasions();
  return NextResponse.json({
    occasions: result.data,
    source: result.source,
  });
}
