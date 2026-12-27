import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  ADMIN_ASSET_MAX_BYTES,
  ADMIN_UPLOAD_IMAGE_MIME,
  createAdminAssetJsonSchema,
  createAdminAssetUploadFieldsSchema,
  inferImageMimeType,
  patchAdminAssetSchema,
} from '@/lib/validation/admin-catalog';

const CATALOG_ASSETS_BUCKET = 'catalog-assets';

async function ensureCatalogAssetsBucket() {
  const supabase = createServiceRoleClient();
  const { error } = await supabase.storage.createBucket(CATALOG_ASSETS_BUCKET, {
    public: false,
    fileSizeLimit: ADMIN_ASSET_MAX_BYTES,
    allowedMimeTypes: ['image/webp', 'image/png', 'image/jpeg'],
  });
  // Ignore "already exists" errors; fail later on upload if bucket truly cannot be accessed
  if (error && !/exist|duplicate|409/i.test(error.message)) {
    throw new Error(error.message);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const contentType = req.headers.get('content-type') ?? '';
  const supabase = createServiceRoleClient();

  if (contentType.includes('multipart/form-data')) {
    const formData = await req.formData().catch(() => null);
    if (!formData) {
      return apiError('VALIDATION_ERROR', 'Invalid multipart form data.');
    }

    const file = formData.get('file');
    if (!(file instanceof File)) {
      return apiError('VALIDATION_ERROR', 'Image file is required.');
    }

    const mime = file.type.toLowerCase();
    const ext = ADMIN_UPLOAD_IMAGE_MIME[mime];
    if (!ext) {
      return apiError('VALIDATION_ERROR', 'Unsupported image format. Use WebP, PNG, or JPEG.');
    }

    if (file.size <= 0 || file.size > ADMIN_ASSET_MAX_BYTES) {
      return apiError('VALIDATION_ERROR', 'Image must be between 1 byte and 5 MB.');
    }

    const parsedFields = createAdminAssetUploadFieldsSchema.safeParse({
      name: String(formData.get('name') ?? ''),
      category: String(formData.get('category') ?? ''),
      license_source: String(formData.get('license_source') ?? 'Atelier Studio') || 'Atelier Studio',
      is_active: formData.get('is_active') !== 'false',
      is_premium: formData.get('is_premium') === 'true',
    });

    if (!parsedFields.success) {
      return apiError('VALIDATION_ERROR', 'Invalid asset metadata.', {
        issues: parsedFields.error.flatten(),
      });
    }

    const assetId = crypto.randomUUID();
    const normalizedMime = mime === 'image/jpg' ? 'image/jpeg' : mime;
    const storageObjectPath = `${parsedFields.data.category}/${assetId}.${ext}`;
    const buffer = Buffer.from(await file.arrayBuffer());

    try {
      await ensureCatalogAssetsBucket();
    } catch (err) {
      return apiError(
        'INTERNAL_ERROR',
        err instanceof Error ? err.message : 'Failed to initialize asset storage bucket.',
      );
    }

    const { error: uploadError } = await supabase.storage
      .from(CATALOG_ASSETS_BUCKET)
      .upload(storageObjectPath, buffer, {
        contentType: normalizedMime,
        upsert: false,
      });

    if (uploadError) {
      return apiError('INTERNAL_ERROR', `Failed to upload asset file: ${uploadError.message}`);
    }

    const publicRoute = `/api/v1/assets/${assetId}`;
    const { data, error: insertError } = await supabase
      .from('assets')
      .insert({
        id: assetId,
        name: parsedFields.data.name,
        category: parsedFields.data.category,
        storage_path: publicRoute,
        thumbnail_path: publicRoute,
        mime_type: normalizedMime,
        metadata: {
          storageBucket: CATALOG_ASSETS_BUCKET,
          storageObjectPath,
          sizeBytes: buffer.byteLength,
        },
        license_info: {
          source: parsedFields.data.license_source,
        },
        is_active: parsedFields.data.is_active,
        is_premium: parsedFields.data.is_premium,
      })
      .select('id, name, category, storage_path, mime_type, is_active, is_premium')
      .single();

    if (insertError || !data) {
      await supabase.storage.from(CATALOG_ASSETS_BUCKET).remove([storageObjectPath]);
      return apiError('VALIDATION_ERROR', insertError?.message || 'Failed to save asset record.');
    }

    return NextResponse.json({ asset: data }, { status: 201 });
  }

  const raw = await req.json().catch(() => null);
  const parsed = createAdminAssetJsonSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid asset payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const mimeType = parsed.data.mime_type ?? inferImageMimeType(parsed.data.storage_path);
  const { data, error } = await supabase
    .from('assets')
    .insert({
      name: parsed.data.name,
      category: parsed.data.category,
      storage_path: parsed.data.storage_path,
      thumbnail_path: parsed.data.storage_path,
      mime_type: mimeType,
      metadata: {},
      license_info: {
        source: parsed.data.license_source,
      },
      is_active: parsed.data.is_active,
      is_premium: parsed.data.is_premium,
    })
    .select('id, name, category, storage_path, mime_type, is_active, is_premium')
    .single();

  if (error || !data) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to create asset.');
  }

  return NextResponse.json({ asset: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = patchAdminAssetSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid asset update payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const updates: Record<string, boolean> = {};
  if (typeof parsed.data.is_active === 'boolean') {
    updates.is_active = parsed.data.is_active;
  }
  if (typeof parsed.data.is_premium === 'boolean') {
    updates.is_premium = parsed.data.is_premium;
  }
  if (Object.keys(updates).length === 0) {
    return apiError('VALIDATION_ERROR', 'No updatable fields provided.');
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('assets')
    .update(updates)
    .eq('id', parsed.data.id)
    .select('id, name, category, storage_path, mime_type, is_active, is_premium')
    .single();

  if (error || !data) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to update asset.');
  }

  return NextResponse.json({ asset: data });
}
