import { isSupabaseConfigured, createServiceRoleClient } from '@/lib/supabase/server';
import {
  FALLBACK_COLLECTIONS,
  FALLBACK_OCCASIONS,
  pickLocaleText,
  type CollectionItem,
  type LocalizedText,
  type OccasionItem,
  type TemplatePreview,
} from '@/lib/catalog/fallback-data';

export {
  FALLBACK_COLLECTIONS,
  FALLBACK_OCCASIONS,
  pickLocaleText,
  type CollectionItem,
  type LocalizedText,
  type OccasionItem,
  type TemplatePreview,
};

export interface CatalogResult<T> {
  data: T;
  source: 'supabase' | 'seed-fallback';
}

export async function getOccasions(): Promise<CatalogResult<OccasionItem[]>> {
  if (!isSupabaseConfigured()) {
    return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('occasions')
      .select('id, slug, title_i18n, description_i18n, sort_order')
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error || !data) {
      return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
    }

    const mapped: OccasionItem[] = data.map((row) => ({
      id: row.id,
      slug: row.slug,
      title: row.title_i18n as LocalizedText,
      description: row.description_i18n as LocalizedText,
      sortOrder: row.sort_order,
    }));

    const weddingFallback = FALLBACK_OCCASIONS.find((o) => o.slug === 'wedding');
    if (weddingFallback && !mapped.some((o) => o.slug === 'wedding')) {
      mapped.push(weddingFallback);
    }

    return {
      data: mapped,
      source: 'supabase',
    };
  } catch {
    return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
  }
}

export async function getCollections(occasionSlug?: string): Promise<CatalogResult<CollectionItem[]>> {
  const filterList = (list: CollectionItem[]) =>
    occasionSlug ? list.filter((c) => c.occasionSlugs.includes(occasionSlug)) : list;

  if (!isSupabaseConfigured()) {
    return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('design_collections')
      .select('id, slug, title_i18n, description_i18n, is_premium, occasions(slug)')
      .eq('is_published', true);

    if (error || !data || data.length === 0) {
      return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
    }

    const mapped: CollectionItem[] = data.map((row) => {
      const occ = row.occasions as unknown as { slug?: string } | null;
      return {
        id: row.id,
        slug: row.slug,
        title: row.title_i18n as LocalizedText,
        description: row.description_i18n as LocalizedText,
        occasionSlugs: occ?.slug ? [occ.slug] : [],
        coverImageUrl: null,
        isPremium: row.is_premium,
        templates: [],
      };
    });

    return { data: filterList(mapped), source: 'supabase' };
  } catch {
    return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
  }
}

export async function getCollectionBySlug(slug: string): Promise<CatalogResult<CollectionItem | null>> {
  const result = await getCollections();
  const found = result.data.find((c) => c.slug === slug) ?? null;
  return { data: found, source: result.source };
}
