import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  createAdminOccasionSchema,
  decideCatalogRemoval,
  parseAdminDeleteId,
  patchAdminOccasionSchema,
} from '@/lib/validation/admin-catalog';

function revalidateOccasionPaths() {
  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/occasions`);
    revalidatePath(`/${loc}/collections`);
  }
}

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = createAdminOccasionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid occasion payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const supabase = createServiceRoleClient();

  let nextSortOrder = parsed.data.sort_order;
  if (typeof nextSortOrder !== 'number') {
    const { data: lastRow, error: sortErr } = await supabase
      .from('occasions')
      .select('sort_order')
      .order('sort_order', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (sortErr) {
      return apiError('INTERNAL_ERROR', `Failed to compute sort order: ${sortErr.message}`);
    }
    nextSortOrder = (lastRow?.sort_order ?? 0) + 1;
  }

  const { data, error } = await supabase
    .from('occasions')
    .insert({
      slug: parsed.data.slug,
      title_i18n: parsed.data.title_i18n,
      description_i18n: parsed.data.description_i18n ?? {},
      is_active: parsed.data.is_active,
      sort_order: nextSortOrder,
    })
    .select('id, slug, title_i18n, description_i18n, is_active, sort_order')
    .single();

  if (error || !data) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to create occasion.');
  }

  revalidateOccasionPaths();

  return NextResponse.json({ occasion: data }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = patchAdminOccasionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid occasion update payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.title_i18n !== undefined) {
    updates.title_i18n = parsed.data.title_i18n;
  }
  if (parsed.data.description_i18n !== undefined) {
    updates.description_i18n = parsed.data.description_i18n;
  }
  if (typeof parsed.data.is_active === 'boolean') {
    updates.is_active = parsed.data.is_active;
  }
  if (typeof parsed.data.sort_order === 'number') {
    updates.sort_order = parsed.data.sort_order;
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('occasions')
    .update(updates)
    .eq('id', parsed.data.id)
    .select('id, slug, title_i18n, description_i18n, is_active, sort_order')
    .maybeSingle();

  if (error) {
    return apiError('VALIDATION_ERROR', error.message || 'Failed to update occasion.');
  }
  if (!data) {
    return apiError('NOT_FOUND', 'Occasion not found.');
  }

  revalidateOccasionPaths();

  return NextResponse.json({ occasion: data });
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
    return apiError('VALIDATION_ERROR', 'Valid occasion UUID id is required.');
  }

  const supabase = createServiceRoleClient();
  const { data: existing, error: findErr } = await supabase
    .from('occasions')
    .select('id, slug, title_i18n, description_i18n, is_active, sort_order')
    .eq('id', id)
    .maybeSingle();

  if (findErr) {
    return apiError('INTERNAL_ERROR', `Failed to look up occasion: ${findErr.message}`);
  }
  if (!existing) {
    return apiError('NOT_FOUND', 'Occasion not found.');
  }

  const [creationsByIdRes, creationsBySlugRes, collectionsRes] = await Promise.all([
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .eq('occasion_id', id),
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .eq('config->>occasion', existing.slug),
    supabase
      .from('design_collections')
      .select('id', { count: 'exact', head: true })
      .eq('occasion_id', id),
  ]);

  if (creationsByIdRes.error || creationsBySlugRes.error || collectionsRes.error) {
    return apiError('INTERNAL_ERROR', 'Failed to verify occasion usage references.');
  }

  const decision = decideCatalogRemoval({
    creations: (creationsByIdRes.count ?? 0) + (creationsBySlugRes.count ?? 0),
    collections: collectionsRes.count ?? 0,
  });

  if (decision.action === 'archive') {
    const { data: archived, error: archiveErr } = await supabase
      .from('occasions')
      .update({ is_active: false })
      .eq('id', id)
      .select('id, slug, title_i18n, description_i18n, is_active, sort_order')
      .single();

    if (archiveErr) {
      return apiError('INTERNAL_ERROR', `Failed to archive occasion: ${archiveErr.message}`);
    }

    revalidateOccasionPaths();

    return NextResponse.json({
      archived: true,
      reason: 'in_use',
      occasion: archived,
    });
  }

  const { error: deleteErr } = await supabase.from('occasions').delete().eq('id', id);
  if (deleteErr) {
    return apiError('INTERNAL_ERROR', `Failed to delete occasion: ${deleteErr.message}`);
  }

  revalidateOccasionPaths();

  return NextResponse.json({ deleted: true, id });
}
