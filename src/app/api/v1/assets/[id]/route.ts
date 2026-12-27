import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { isSafeCatalogAssetUrl } from '@/lib/catalog/assets';
import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  if (!UUID_REGEX.test(id) || !isSupabaseConfigured()) {
    return apiError('NOT_FOUND', 'Asset not found');
  }

  const supabase = createServiceRoleClient();
  // Serve both active and archived (is_active = false) assets on direct UUID lookup so
  // existing published letters using an archived asset never break; the catalog picker
  // (/api/v1/assets) still filters to is_active = true.
  const { data: row, error } = await supabase
    .from('assets')
    .select('id, storage_path, mime_type, metadata, is_active')
    .eq('id', id)
    .maybeSingle();

  if (error || !row) {
    return apiError('NOT_FOUND', 'Asset not found');
  }

  const meta = (row.metadata && typeof row.metadata === 'object' ? row.metadata : {}) as {
    storageBucket?: string;
    storageObjectPath?: string;
  };

  if (typeof meta.storageBucket === 'string' && typeof meta.storageObjectPath === 'string') {
    const { data: blob, error: dlError } = await supabase.storage
      .from(meta.storageBucket)
      .download(meta.storageObjectPath);

    if (dlError || !blob) {
      return apiError('NOT_FOUND', 'Asset file not found');
    }

    const arrayBuffer = await blob.arrayBuffer();
    const contentType =
      typeof row.mime_type === 'string' && row.mime_type.startsWith('image/')
        ? row.mime_type
        : 'application/octet-stream';

    return new NextResponse(new Uint8Array(arrayBuffer), {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': String(arrayBuffer.byteLength),
        'Cache-Control': 'public, max-age=86400, immutable',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  if (
    typeof row.storage_path === 'string' &&
    isSafeCatalogAssetUrl(row.storage_path) &&
    !row.storage_path.startsWith(`/api/v1/assets/${id}`)
  ) {
    const target = row.storage_path.startsWith('/')
      ? new URL(row.storage_path, req.url)
      : row.storage_path;
    return NextResponse.redirect(target, 302);
  }

  return apiError('NOT_FOUND', 'Asset not found');
}
