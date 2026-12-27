import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  createAdminCollectionSchema,
  decideCatalogRemoval,
  parseAdminDeleteId,
  patchAdminCollectionSchema,
} from '@/lib/validation/admin-catalog';

function revalidateCollectionPaths(slug?: string) {
  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}`);
    revalidatePath(`/${loc}/collections`);
    if (slug) {
      revalidatePath(`/${loc}/collections/${slug}`);
    }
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

  revalidateCollectionPaths(slug);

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

  const {
    id,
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

  const updates: Record<string, unknown> = {};
  if (title_i18n !== undefined) updates.title_i18n = title_i18n;
  if (description_i18n !== undefined) updates.description_i18n = description_i18n;
  if (occasion_id !== undefined) updates.occasion_id = occasion_id;
  if (cover_asset_id !== undefined) updates.cover_asset_id = cover_asset_id;
  if (typeof is_published === 'boolean') updates.is_published = is_published;
  if (typeof is_premium === 'boolean') updates.is_premium = is_premium;

  const hasColorUpdate =
    envelope_color !== undefined || paper_color !== undefined || accent_color !== undefined;

  const supabase = createServiceRoleClient();

  let collection: {
    id: string;
    slug: string;
    title_i18n: unknown;
    description_i18n: unknown;
    occasion_id: string | null;
    cover_asset_id: string | null;
    is_published: boolean;
    is_premium: boolean;
  } | null = null;

  if (Object.keys(updates).length > 0) {
    const { data, error } = await supabase
      .from('design_collections')
      .update(updates)
      .eq('id', id)
      .select(
        'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
      )
      .maybeSingle();

    if (error) {
      return apiError('VALIDATION_ERROR', error.message || 'Failed to update collection.');
    }
    collection = data;
  } else {
    const { data, error } = await supabase
      .from('design_collections')
      .select(
        'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
      )
      .eq('id', id)
      .maybeSingle();

    if (error) {
      return apiError('INTERNAL_ERROR', error.message || 'Failed to load collection.');
    }
    collection = data;
  }

  if (!collection) {
    return apiError('NOT_FOUND', 'Collection not found.');
  }

  if (typeof is_published === 'boolean') {
    await supabase
      .from('design_templates')
      .update({ is_published })
      .eq('collection_id', id);
  }

  if (hasColorUpdate || title_i18n !== undefined) {
    const { data: templates } = await supabase
      .from('design_templates')
      .select('id, slug, title_i18n, config')
      .eq('collection_id', id);

    const starterSlug = `${collection.slug}-classic`;
    const starter =
      templates?.find((tpl) => tpl.slug === starterSlug) ?? templates?.[0] ?? null;

    if (starter) {
      const existingConfig =
        starter.config && typeof starter.config === 'object'
          ? (starter.config as Record<string, unknown>)
          : {};
      const nextConfig: Record<string, unknown> = {
        ...existingConfig,
        ...(paper_color !== undefined ? { paperColor: paper_color } : {}),
        ...(envelope_color !== undefined ? { envelopeColor: envelope_color } : {}),
        ...(accent_color !== undefined ? { accentColor: accent_color } : {}),
      };

      const tplUpdates: Record<string, unknown> = {};
      if (hasColorUpdate) {
        tplUpdates.config = nextConfig;
      }
      if (title_i18n !== undefined && starter.slug === starterSlug) {
        tplUpdates.title_i18n = title_i18n;
      }

      if (Object.keys(tplUpdates).length > 0) {
        await supabase.from('design_templates').update(tplUpdates).eq('id', starter.id);
      }
    } else if (hasColorUpdate) {
      await supabase.from('design_templates').upsert(
        {
          collection_id: collection.id,
          slug: starterSlug,
          title_i18n: collection.title_i18n,
          config: {
            paperColor: paper_color ?? '#F4ECDD',
            envelopeColor: envelope_color ?? '#6A2230',
            accentColor: accent_color ?? '#B08D57',
          },
          is_published: collection.is_published,
        },
        { onConflict: 'slug' },
      );
    }
  }

  revalidateCollectionPaths(collection.slug);

  return NextResponse.json({ collection });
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
    return apiError('VALIDATION_ERROR', 'Valid collection UUID id is required.');
  }

  const supabase = createServiceRoleClient();
  const { data: existing, error: findErr } = await supabase
    .from('design_collections')
    .select(
      'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
    )
    .eq('id', id)
    .maybeSingle();

  if (findErr) {
    return apiError('INTERNAL_ERROR', `Failed to look up collection: ${findErr.message}`);
  }
  if (!existing) {
    return apiError('NOT_FOUND', 'Collection not found.');
  }

  const { data: templates, error: tplErr } = await supabase
    .from('design_templates')
    .select('id, slug')
    .eq('collection_id', id);

  if (tplErr) {
    return apiError('INTERNAL_ERROR', `Failed to look up collection templates: ${tplErr.message}`);
  }

  const templateIds = (templates ?? []).map((t) => t.id);
  const templateSlugs = (templates ?? []).map((t) => t.slug);

  const checks: Array<PromiseLike<{ count: number | null; error: { message: string } | null }>> = [
    supabase
      .from('creations')
      .select('id', { count: 'exact', head: true })
      .eq('config->design->>collectionId', existing.slug),
  ];

  if (templateIds.length > 0) {
    checks.push(
      supabase
        .from('creations')
        .select('id', { count: 'exact', head: true })
        .in('template_id', templateIds),
    );
  }
  if (templateSlugs.length > 0) {
    checks.push(
      supabase
        .from('creations')
        .select('id', { count: 'exact', head: true })
        .in('config->design->>templateId', templateSlugs),
    );
  }

  const checkResults = await Promise.all(checks);
  if (checkResults.some((r) => Boolean(r.error))) {
    return apiError('INTERNAL_ERROR', 'Failed to verify collection usage references.');
  }

  const totalCreationRefs = checkResults.reduce((acc, r) => acc + (r.count ?? 0), 0);
  const decision = decideCatalogRemoval({ creations: totalCreationRefs });

  if (decision.action === 'archive') {
    const [colArchiveRes, tplArchiveRes] = await Promise.all([
      supabase
        .from('design_collections')
        .update({ is_published: false })
        .eq('id', id)
        .select(
          'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium',
        )
        .single(),
      supabase.from('design_templates').update({ is_published: false }).eq('collection_id', id),
    ]);

    if (colArchiveRes.error || tplArchiveRes.error) {
      return apiError(
        'INTERNAL_ERROR',
        colArchiveRes.error?.message || tplArchiveRes.error?.message || 'Failed to archive collection.',
      );
    }

    revalidateCollectionPaths(existing.slug);

    return NextResponse.json({
      archived: true,
      reason: 'in_use',
      collection: colArchiveRes.data,
    });
  }

  if (templateIds.length > 0) {
    const { error: delTplErr } = await supabase
      .from('design_templates')
      .delete()
      .eq('collection_id', id);
    if (delTplErr) {
      return apiError('INTERNAL_ERROR', `Failed to delete collection templates: ${delTplErr.message}`);
    }
  }

  const { error: delColErr } = await supabase.from('design_collections').delete().eq('id', id);
  if (delColErr) {
    return apiError('INTERNAL_ERROR', `Failed to delete collection: ${delColErr.message}`);
  }

  revalidateCollectionPaths(existing.slug);

  return NextResponse.json({ deleted: true, id });
}
