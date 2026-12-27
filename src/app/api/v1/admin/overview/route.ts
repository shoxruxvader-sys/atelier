import { NextResponse } from 'next/server';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';

export async function GET() {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    if (auth.reason === 'SUPABASE_UNCONFIGURED') {
      return apiError(
        'UNAUTHORIZED',
        'Supabase Auth & service role credentials are required for admin access.',
        { reason: 'SUPABASE_UNCONFIGURED' },
      );
    }
    if (auth.reason === 'UNAUTHORIZED') {
      return apiError('UNAUTHORIZED', 'Admin sign-in required.');
    }
    return apiError('FORBIDDEN', 'Staff role required.');
  }

  const supabase = createServiceRoleClient();
  const [occasionsRes, collectionsRes, assetsRes, creationsCountRes, sharesCountRes] =
    await Promise.all([
      supabase
        .from('occasions')
        .select('id, slug, title_i18n, description_i18n, is_active, sort_order')
        .order('sort_order', { ascending: true }),
      supabase
        .from('design_collections')
        .select(
          'id, slug, title_i18n, description_i18n, occasion_id, cover_asset_id, is_published, is_premium, design_templates(id, slug, config)',
        )
        .order('created_at', { ascending: false }),
      supabase
        .from('assets')
        .select('id, name, category, storage_path, mime_type, license_info, is_active, is_premium')
        .order('created_at', { ascending: false }),
      supabase.from('creations').select('id', { count: 'exact', head: true }),
      supabase
        .from('share_links')
        .select('id', { count: 'exact', head: true })
        .is('revoked_at', null),
    ]);

  const queryErrors = [
    occasionsRes.error && `occasions: ${occasionsRes.error.message}`,
    collectionsRes.error && `design_collections: ${collectionsRes.error.message}`,
    assetsRes.error && `assets: ${assetsRes.error.message}`,
    creationsCountRes.error && `creations: ${creationsCountRes.error.message}`,
    sharesCountRes.error && `share_links: ${sharesCountRes.error.message}`,
  ].filter(Boolean);

  if (queryErrors.length > 0) {
    return apiError('INTERNAL_ERROR', 'Failed to load admin catalog data.', {
      errors: queryErrors,
    });
  }

  return NextResponse.json({
    adminEmail: auth.user.email,
    staffRole: auth.user.staffRole,
    stats: {
      occasions: occasionsRes.data?.length ?? 0,
      collections: collectionsRes.data?.length ?? 0,
      assets: assetsRes.data?.length ?? 0,
      creations: creationsCountRes.count ?? 0,
      activeShares: sharesCountRes.count ?? 0,
    },
    occasions: occasionsRes.data ?? [],
    collections: collectionsRes.data ?? [],
    assets: assetsRes.data ?? [],
  });
}
