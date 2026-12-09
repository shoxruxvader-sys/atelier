import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { apiError } from '@/lib/api/errors';
import { requireAdminUser } from '@/lib/security/auth-server';
import { createServiceRoleClient } from '@/lib/supabase/server';

const createOccasionSchema = z.object({
  slug: z.string().regex(/^[a-z0-9-]+$/).min(2).max(48),
  name_en: z.string().min(1).max(80),
  name_uz: z.string().min(1).max(80),
  name_ru: z.string().min(1).max(80),
  is_active: z.boolean().default(true),
});

export async function POST(req: NextRequest) {
  const auth = await requireAdminUser();
  if (!auth.ok) {
    return auth.reason === 'FORBIDDEN'
      ? apiError('FORBIDDEN', 'Admin role required.')
      : apiError('UNAUTHORIZED', 'Admin sign-in required.');
  }

  const raw = await req.json().catch(() => null);
  const parsed = createOccasionSchema.safeParse(raw);
  if (!parsed.success) {
    return apiError('VALIDATION_ERROR', 'Invalid occasion payload.');
  }

  const supabase = createServiceRoleClient();
  const { data, error } = await supabase
    .from('occasions')
    .insert({
      slug: parsed.data.slug,
      name_en: parsed.data.name_en,
      name_uz: parsed.data.name_uz,
      name_ru: parsed.data.name_ru,
      is_active: parsed.data.is_active,
    })
    .select('*')
    .single();

  if (error || !data) {
    return apiError('VALIDATION_ERROR', error?.message || 'Failed to create occasion.');
  }

  return NextResponse.json({ occasion: data }, { status: 201 });
}
