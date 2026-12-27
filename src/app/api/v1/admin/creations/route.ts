import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';
import {
  adminCreationsQuerySchema,
  filterModerationCreations,
  moderateAdminCreationSchema,
  sanitizeModerationCreationRow,
  type RawModerationCreationRow,
} from '@/lib/validation/admin-catalog';

const SAFE_CREATION_SELECT =
  'id, title, occasion_id, locale, status, owner_id, created_at, updated_at, share_links(slug, password_hash, revoked_at)';

function escapeIlikePattern(input: string): string {
  return input.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

export async function GET(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const parsedQuery = adminCreationsQuerySchema.safeParse({
    status: req.nextUrl.searchParams.get('status') ?? 'all',
    q: req.nextUrl.searchParams.get('q') ?? '',
    limit: req.nextUrl.searchParams.get('limit') ?? 100,
  });

  if (!parsedQuery.success) {
    return apiError('VALIDATION_ERROR', 'Invalid moderation query parameters.', {
      issues: parsedQuery.error.flatten(),
    });
  }

  const { status, q, limit } = parsedQuery.data;
  const supabase = createServiceRoleClient();

  const recentRes = await supabase
    .from('creations')
    .select(SAFE_CREATION_SELECT)
    .order('updated_at', { ascending: false })
    .limit(250);

  if (recentRes.error) {
    return apiError(
      'INTERNAL_ERROR',
      `Failed to load creations for moderation: ${recentRes.error.message}`,
    );
  }

  const rowMap = new Map<string, RawModerationCreationRow>();
  for (const row of (recentRes.data ?? []) as unknown as RawModerationCreationRow[]) {
    rowMap.set(row.id, row);
  }

  // If searching by slug or title, also look up matches beyond the most recent 250 creations.
  if (q.length > 0) {
    const pattern = `%${escapeIlikePattern(q)}%`;
    const [slugMatchRes, titleMatchRes] = await Promise.all([
      supabase.from('share_links').select('creation_id').ilike('slug', pattern).limit(50),
      supabase
        .from('creations')
        .select(SAFE_CREATION_SELECT)
        .ilike('title', pattern)
        .order('updated_at', { ascending: false })
        .limit(50),
    ]);

    if (!titleMatchRes.error && titleMatchRes.data) {
      for (const row of titleMatchRes.data as unknown as RawModerationCreationRow[]) {
        rowMap.set(row.id, row);
      }
    }

    if (!slugMatchRes.error && slugMatchRes.data) {
      const missingIds = slugMatchRes.data
        .map((r) => r.creation_id)
        .filter((id): id is string => typeof id === 'string' && !rowMap.has(id));

      if (missingIds.length > 0) {
        const extraRes = await supabase
          .from('creations')
          .select(SAFE_CREATION_SELECT)
          .in('id', missingIds);

        if (!extraRes.error && extraRes.data) {
          for (const row of extraRes.data as unknown as RawModerationCreationRow[]) {
            rowMap.set(row.id, row);
          }
        }
      }
    }
  }

  const sanitized = Array.from(rowMap.values())
    .map(sanitizeModerationCreationRow)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at));

  const filtered = filterModerationCreations(sanitized, { status, q });

  return NextResponse.json(
    {
      creations: filtered.slice(0, limit),
      total: filtered.length,
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    },
  );
}

export async function PATCH(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = moderateAdminCreationSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid moderation payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const { creation_id, slug, action } = parsed.data;
  const supabase = createServiceRoleClient();

  let targetCreationId = creation_id ?? null;
  let shareLinkRow: {
    id: string;
    creation_id: string;
    slug: string;
    password_hash: string | null;
    revoked_at: string | null;
  } | null = null;

  if (slug) {
    const { data: linkBySlug, error: linkErr } = await supabase
      .from('share_links')
      .select('id, creation_id, slug, password_hash, revoked_at')
      .eq('slug', slug)
      .maybeSingle();

    if (linkErr) {
      return apiError('INTERNAL_ERROR', `Failed to look up share link: ${linkErr.message}`);
    }
    if (linkBySlug) {
      shareLinkRow = linkBySlug;
      if (targetCreationId && targetCreationId !== linkBySlug.creation_id) {
        return apiError('VALIDATION_ERROR', 'creation_id does not match the provided slug.');
      }
      targetCreationId = linkBySlug.creation_id;
    }
  }

  if (!targetCreationId) {
    return apiError('NOT_FOUND', 'Share link or creation not found.');
  }

  const { data: existingCreation, error: creationErr } = await supabase
    .from('creations')
    .select('id, title, occasion_id, locale, status, owner_id, created_at, updated_at')
    .eq('id', targetCreationId)
    .maybeSingle();

  if (creationErr) {
    return apiError('INTERNAL_ERROR', `Failed to load creation: ${creationErr.message}`);
  }
  if (!existingCreation) {
    return apiError('NOT_FOUND', 'Creation not found.');
  }

  if (!shareLinkRow) {
    const { data: linkByCreation, error: linkErr } = await supabase
      .from('share_links')
      .select('id, creation_id, slug, password_hash, revoked_at')
      .eq('creation_id', targetCreationId)
      .maybeSingle();

    if (linkErr) {
      return apiError('INTERNAL_ERROR', `Failed to look up share link: ${linkErr.message}`);
    }
    shareLinkRow = linkByCreation ?? null;
  }

  const now = new Date().toISOString();

  if (action === 'restore' && !shareLinkRow) {
    return apiError(
      'VALIDATION_ERROR',
      'Cannot restore a letter that has never been published with a share link.',
    );
  }

  const nextRevokedAt = action === 'revoke' ? now : null;
  const nextStatus = action === 'revoke' ? 'unpublished' : 'published';

  // Revoke link first on revoke; restore link first on restore before exposing creation status.
  if (shareLinkRow) {
    const { error: shareUpdateErr } = await supabase
      .from('share_links')
      .update({ revoked_at: nextRevokedAt })
      .eq('id', shareLinkRow.id);

    if (shareUpdateErr) {
      return apiError(
        'INTERNAL_ERROR',
        `Failed to update share link status: ${shareUpdateErr.message}`,
      );
    }
  }

  const { data: updatedCreation, error: creationUpdateErr } = await supabase
    .from('creations')
    .update({ status: nextStatus })
    .eq('id', targetCreationId)
    .select('id, title, occasion_id, locale, status, owner_id, created_at, updated_at')
    .single();

  if (creationUpdateErr || !updatedCreation) {
    return apiError(
      'INTERNAL_ERROR',
      `Failed to update creation status: ${creationUpdateErr?.message ?? 'Unknown error'}`,
    );
  }

  // Keep linked birthday photo-story letters in sync so /l/[slug] blocks/restores consistently.
  await supabase
    .from('birthday_letters')
    .update({ status: nextStatus })
    .eq('creation_id', targetCreationId);

  if (shareLinkRow?.slug) {
    for (const loc of ['uz', 'en', 'ru']) {
      revalidatePath(`/${loc}/l/${shareLinkRow.slug}`);
    }
  }

  const summary = sanitizeModerationCreationRow({
    ...updatedCreation,
    share_links: shareLinkRow
      ? {
          slug: shareLinkRow.slug,
          password_hash: shareLinkRow.password_hash,
          revoked_at: nextRevokedAt,
        }
      : null,
  });

  return NextResponse.json(
    {
      creation: summary,
      action,
    },
    {
      headers: {
        'Cache-Control': 'private, no-store',
      },
    },
  );
}
