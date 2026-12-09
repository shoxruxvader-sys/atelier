import { NextResponse } from 'next/server';
import { getCollectionBySlug } from '@/lib/catalog/repository';
import { apiError } from '@/lib/api/errors';

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const result = await getCollectionBySlug(slug);
  if (!result.data) {
    return apiError('NOT_FOUND', 'Collection not found.');
  }
  return NextResponse.json({
    collection: result.data,
    source: result.source,
  });
}
