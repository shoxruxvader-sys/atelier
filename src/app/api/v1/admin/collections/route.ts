import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  createAdminCollectionSchema,
  patchAdminCollectionSchema,
} from '@/lib/validation/admin-catalog';

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = createAdminCollectionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid collection payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const supabase = createServiceRoleClient();
  const {
    slug,
    title_i18n,
    description_i18n,
    occasion_id,
    cover_asset_id,
    is_published,
    is_premium,
    envelope_color,
    paper_color,
    accent_color,
  } = parsed.data;

  const { data: collection, error } = await supabase
    .from('design_collections')
    .insert({
      slug,
      title_i18n,
      description_i18n,
      occasion_id,
      cover_asset_id,
      is_published,
      is_premium,
    })
    .select(
      'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
    )
    .single();

  if (error || !collection) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to create collection.');
  }

  // Create a companion starter template so the collection works immediately on /collections/[slug] and /create/design
  const templateSlug = `${slug}-classic`;
  await supabase.from('design_templates').upsert(
    {
      collection_id: collection.id,
      slug: templateSlug,
      title_i18n,
      config: {
        paperColor: paper_color,
        envelopeColor: envelope_color,
        accentColor: accent_color,
      },
      is_published,
    },
    { onConflict: 'slug' },
  );

  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}/collections`);
    revalidatePath(`/${loc}/collections/${slug}`);
  }

  return NextResponse.json({ collection }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = patchAdminCollectionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid collection update payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const updates: Record<string, boolean> = {};
  if (typeof parsed.data.is_published === 'boolean') {
    updates.is_published = parsed.data.is_published;
  }
  if (typeof parsed.data.is_premium === 'boolean') {
    updates.is_premium = parsed.data.is_premium;
  }
  if (Object.keys(updates).length === 0) {
    return apiError('VALIDATION_ERROR', 'No updatable fields provided.');
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('design_collections')
    .update(updates)
    .eq('id', parsed.data.id)
    .select(
      'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
    )
    .single();

  if (error || !data) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to update collection.');
  }

  if (typeof updates.is_published === 'boolean') {
    await supabase
      .from('design_templates')
      .update({ is_published: updates.is_published })
      .eq('collection_id', parsed.data.id);
  }

  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}/collections`);
    revalidatePath(`/${loc}/collections/${data.slug}`);
  }

  return NextResponse.json({ collection: data });
}
