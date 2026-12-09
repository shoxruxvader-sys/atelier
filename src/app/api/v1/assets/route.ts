import { NextRequest, NextResponse } from 'next/server';
import { getCatalogAssets } from '@/lib/catalog/assets';

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') ?? undefined;
  const result = await getCatalogAssets(category);
  return NextResponse.json({
    assets: result.assets,
    source: result.source,
  });
}
