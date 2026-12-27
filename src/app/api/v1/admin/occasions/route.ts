import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';

const i18nTextSchema = z.object({
  en: z.string().trim().min(1).max(80),
  uz: z.string().trim().min(1).max(80),
  ru: z.string().trim().min(1).max(80),
});

const createOccasionSchema = z.object({
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, 'Slug must use lowercase letters, numbers, and hyphens only.')
    .min(2)
    .max(48),
  title_i18n: i18nTextSchema,
  description_i18n: z
    .object({
      en: z.string().trim().max(240).optional(),
      uz: z.string().trim().max(240).optional(),
      ru: z.string().trim().max(240).optional(),
    })
    .optional()
    .default({}),
  is_active: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Staff role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = createOccasionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid occasion payload.', {
      issues: parsed.error.flatten(),
    });
  }

  const supabase = createServiceRoleClient();

  const { data: lastRow, error: sortErr } = await supabase
    .from('occasions')
    .select('sort_order')
    .order('sort_order', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (sortErr) {
    return apiError('INTERNAL_ERROR', `Failed to compute sort order: ${sortErr.message}`);
  }

  const nextSortOrder = (lastRow?.sort_order ?? 0) + 1;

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

  for (const loc of ['uz', 'en', 'ru']) {
    revalidatePath(`/${loc}/occasions`);
    revalidatePath(`/${loc}/collections`);
  }

  return NextResponse.json({ occasion: data }, { status: 201 });
}
