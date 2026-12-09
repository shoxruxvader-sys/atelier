import { NextRequest, NextResponse } from 'next/server';
import { getCollections } from '@/lib/catalog/repository';

export async function GET(req: NextRequest) {
  const occasion = req.nextUrl.searchParams.get('occasion') ?? undefined;
  const result = await getCollections(occasion);
  return NextResponse.json({
    collections: result.data,
    source: result.source,
  });
}
