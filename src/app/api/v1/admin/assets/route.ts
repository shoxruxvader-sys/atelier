import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  ADMIN_ASSET_MAX_BYTES,
  ADMIN_UPLOAD_IMAGE_MIME,
  createAdminAssetJsonSchema,
  createAdminAssetUploadFieldsSchema,
  decideCatalogRemoval,
  inferImageMimeType,
  parseAdminDeleteId,
  patchAdminAssetSchema,
} from '@/lib/validation/admin-catalog';

const CATALOG_ASSETS_BUCKET = 'catalog-assets';

function revalidateAssetPaths() {
  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}/collections`);
  }
}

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
      .select('id, name, category, storage_path, mime_type, license_info, is_active, is_premium')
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
    .select('id, name, category, storage_path, mime_type, license_info, is_active, is_premium')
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

  const { id, name, category, license_source, is_active, is_premium } = parsed.data;
  const supabase = createServiceRoleClient();

  const updates: Record<string, unknown> = {};
  if (name !== undefined) updates.name = name;
  if (category !== undefined) updates.category = category;
  if (typeof is_active === 'boolean') updates.is_active = is_active;
  if (typeof is_premium === 'boolean') updates.is_premium = is_premium;

  if (license_source !== undefined) {
    const { data: currentRow, error: lookupErr } = await supabase
      .from('assets')
      .select('license_info')
      .eq('id', id)
      .maybeSingle();

    if (lookupErr) {
      return apiError('INTERNAL_ERROR', `Failed to load asset: ${lookupErr.message}`);
    }
    if (!currentRow) {
      return apiError('NOT_FOUND', 'Asset not found.');
    }

    const existingLicense =
      currentRow.license_info && typeof currentRow.license_info === 'object'
        ? (currentRow.license_info as Record<string, unknown>)
        : {};
    updates.license_info = {
      ...existingLicense,
      source: license_source,
    };
  }

  const { data, error } = await supabase
    .from('assets')
    .update(updates)
    .eq('id', id)
    .select('id, name, category, storage_path, mime_type, license_info, is_active, is_premium')
    .maybeSingle();

  if (error) {
    return apiError('VALIDATION_ERROR', error.message || 'Failed to update asset.');
  }
  if (!data) {
    return apiError('NOT_FOUND', 'Asset not found.');
  }

  revalidateAssetPaths();

  return NextResponse.json({ asset: data });
}

function extractBuiltInSlug(storagePath: string, metadata: Record<string, unknown>): string | null {
  if (typeof metadata.slug === 'string' && metadata.slug.trim().length > 0) {
    return metadata.slug.trim();
  }
  if (storagePath.startsWith('/assets/')) {
    const file = storagePath.split('/').pop() ?? '';
    const stem = file.replace(/\.[^.]+$/, '').trim();
    if (stem.length > 0) return stem;
  }
  return null;
}

export async function DELETE(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const rawBody = await req.json().catch(() => null);
  const id = parseAdminDeleteId(req.nextUrl.searchParams.get('id'), rawBody);
  if (!id) {
    return apiError('VALIDATION_ERROR', 'Valid asset UUID id is required.');
  }

  const supabase = createServiceRoleClient();
  const { data: existing, error: findErr } = await supabase
    .from('assets')
    .select('id, name, category, storage_path, mime_type, metadata, license_info, is_active, is_premium')
    .eq('id', id)
    .maybeSingle();

  if (findErr) {
    return apiError('INTERNAL_ERROR', `Failed to look up asset: ${findErr.message}`);
  }
  if (!existing) {
    return apiError('NOT_FOUND', 'Asset not found.');
  }

  const meta =
    existing.metadata && typeof existing.metadata === 'object'
      ? (existing.metadata as Record<string, unknown>)
      : {};
  const metaSlug = extractBuiltInSlug(existing.storage_path ?? '', meta);

  const [
    colCoverRes,
    tplPreviewRes,
    tplConfigPreviewRes,
    creationsSealByIdRes,
    creationsDecorByIdRes,
    creationsDecorByUrlRes,
    creationsSealBySlugRes,
    creationsDecorBySlugRes,
  ] = await Promise.all([
    supabase
      .from('design_collections')
      .select('id', { count: 'exact', head: true })
      .eq('cover_asset_id', id),
    supabase
      .from('design_templates')
      .select('id', { count: 'exact', head: true })
      .eq('preview_asset_id', id),
    supabase
      .from('design_templates')
      .select('id', { count: 'exact', head: true })
      .eq('config->>previewImageUrl', existing.storage_path),
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .eq('config->stationery->>sealId', id),
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .contains('config', { decorations: [{ assetId: id }] }),
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .contains('config', { decorations: [{ assetUrl: existing.storage_path }] }),
    metaSlug
      ? supabase
          .from('creations')
          .select('id', { count: 'exact', head: true })
          .eq('config->stationery->>sealId', metaSlug)
      : Promise.resolve({ count: 0, error: null }),
    metaSlug
      ? supabase
          .from('creations')
          .select('id', { count: 'exact', head: true })
          .contains('config', { decorations: [{ assetId: metaSlug }] })
      : Promise.resolve({ count: 0, error: null }),
  ]);

  if (
    colCoverRes.error ||
    tplPreviewRes.error ||
    tplConfigPreviewRes.error ||
    creationsSealByIdRes.error ||
    creationsDecorByIdRes.error ||
    creationsDecorByUrlRes.error ||
    creationsSealBySlugRes.error ||
    creationsDecorBySlugRes.error
  ) {
    return apiError('INTERNAL_ERROR', 'Failed to verify asset usage references.');
  }

  const creationRefs =
    (creationsSealByIdRes.count ?? 0) +
    (creationsDecorByIdRes.count ?? 0) +
    (creationsDecorByUrlRes.count ?? 0) +
    (creationsSealBySlugRes.count ?? 0) +
    (creationsDecorBySlugRes.count ?? 0);

  const decision = decideCatalogRemoval({
    collections: colCoverRes.count ?? 0,
    templates: (tplPreviewRes.count ?? 0) + (tplConfigPreviewRes.count ?? 0),
    creations: creationRefs,
  });

  if (decision.action === 'archive') {
    const { data: archived, error: archiveErr } = await supabase
      .from('assets')
      .update({ is_active: false })
      .eq('id', id)
      .select('id, name, category, storage_path, mime_type, license_info, is_active, is_premium')
      .single();

    if (archiveErr) {
      return apiError('INTERNAL_ERROR', `Failed to archive asset: ${archiveErr.message}`);
    }

    revalidateAssetPaths();

    return NextResponse.json({
      archived: true,
      reason: 'in_use',
      asset: archived,
    });
  }

  const { error: deleteErr } = await supabase.from('assets').delete().eq('id', id);
  if (deleteErr) {
    return apiError('INTERNAL_ERROR', `Failed to delete asset: ${deleteErr.message}`);
  }

  let storageRemoved = false;
  if (
    meta.storageBucket === CATALOG_ASSETS_BUCKET &&
    typeof meta.storageObjectPath === 'string' &&
    meta.storageObjectPath.trim().length > 0
  ) {
    const { error: storageErr } = await supabase.storage
      .from(CATALOG_ASSETS_BUCKET)
      .remove([meta.storageObjectPath]);
    storageRemoved = !storageErr;
  }

  revalidateAssetPaths();

  return NextResponse.json({ deleted: true, id, storageRemoved });
}
