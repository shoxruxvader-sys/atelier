import { isSupabaseConfigured, createServiceRoleClient } from '@/lib/supabase/server';
import { isSafeCatalogAssetUrl } from '@/lib/catalog/assets';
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

function normalizeLocalizedText(
  raw: unknown,
  fallbackText: string,
): LocalizedText {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<LocalizedText>;
  const en = typeof obj.en === 'string' && obj.en.trim() ? obj.en.trim() : '';
  const uz = typeof obj.uz === 'string' && obj.uz.trim() ? obj.uz.trim() : '';
  const ru = typeof obj.ru === 'string' && obj.ru.trim() ? obj.ru.trim() : '';
  const base = en || uz || ru || fallbackText;
  return {
    en: en || base,
    uz: uz || base,
    ru: ru || base,
  };
}

function normalizeHex(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9A-Fa-f]{6}$/.test(value) ? value : fallback;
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
      title: normalizeLocalizedText(row.title_i18n, row.slug),
      description: normalizeLocalizedText(row.description_i18n, ''),
      sortOrder: row.sort_order,
    }));

    const weddingFallback = FALLBACK_OCCASIONS.find((o) => o.slug === 'wedding');
    if (weddingFallback && !mapped.some((o) => o.slug === 'wedding')) {
      mapped.push(weddingFallback);
    }

    const newyearFallback = FALLBACK_OCCASIONS.find((o) => o.slug === 'newyear');
    if (newyearFallback && !mapped.some((o) => o.slug === 'newyear')) {
      mapped.push(newyearFallback);
    }

    return {
      data: mapped,
      source: 'supabase',
    };
  } catch {
    return { data: FALLBACK_OCCASIONS, source: 'seed-fallback' };
  }
}

interface RawCollectionRow {
  id: string;
  slug: string;
  title_i18n: unknown;
  description_i18n: unknown;
  is_premium: boolean;
  occasions: { slug?: string } | Array<{ slug?: string }> | null;
  assets: { storage_path?: string } | Array<{ storage_path?: string }> | null;
  design_templates: Array<{
    id: string;
    slug: string;
    title_i18n: unknown;
    config: unknown;
    is_published: boolean;
  }> | null;
}

function unwrapSingle<T>(val: T | T[] | null | undefined): T | null {
  if (!val) return null;
  return Array.isArray(val) ? (val[0] ?? null) : val;
}

export async function getCollections(occasionSlug?: string): Promise<CatalogResult<CollectionItem[]>> {
  const filterList = (list: CollectionItem[]) =>
    occasionSlug
      ? list.filter((c) => c.occasionSlugs.length === 0 || c.occasionSlugs.includes(occasionSlug))
      : list;

  if (!isSupabaseConfigured()) {
    return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    const { data, error } = await supabase
      .from('design_collections')
      .select(
        'id, slug, title_i18n, description_i18n, is_premium, occasions(slug), assets(storage_path), design_templates(id, slug, title_i18n, config, is_published)',
      )
      .eq('is_published', true)
      .order('created_at', { ascending: true });

    if (error || !data || data.length === 0) {
      return { data: filterList(FALLBACK_COLLECTIONS), source: 'seed-fallback' };
    }

    const mapped: CollectionItem[] = (data as unknown as RawCollectionRow[]).map((row) => {
      const fallback = FALLBACK_COLLECTIONS.find((f) => f.slug === row.slug);
      const occ = unwrapSingle(row.occasions);
      const coverAsset = unwrapSingle(row.assets);

      const title = normalizeLocalizedText(row.title_i18n, row.slug);
      const description = normalizeLocalizedText(
        row.description_i18n,
        fallback?.description.en ?? '',
      );

      const slugSet = new Set<string>();
      if (occ?.slug) slugSet.add(occ.slug);
      if (fallback) {
        for (const s of fallback.occasionSlugs) slugSet.add(s);
      }

      const rawCover = coverAsset?.storage_path;
      const coverImageUrl =
        rawCover && isSafeCatalogAssetUrl(rawCover)
          ? rawCover
          : (fallback?.coverImageUrl ?? null);

      const publishedTemplates: TemplatePreview[] = (row.design_templates ?? [])
        .filter((tpl) => tpl.is_published)
        .map((tpl) => {
          const cfg = (tpl.config && typeof tpl.config === 'object' ? tpl.config : {}) as {
            paperColor?: unknown;
            envelopeColor?: unknown;
            accentColor?: unknown;
            previewImageUrl?: unknown;
          };
          const previewCandidate =
            typeof cfg.previewImageUrl === 'string' && isSafeCatalogAssetUrl(cfg.previewImageUrl)
              ? cfg.previewImageUrl
              : null;
          return {
            id: tpl.id,
            slug: tpl.slug,
            title: normalizeLocalizedText(tpl.title_i18n, tpl.slug),
            previewImageUrl: previewCandidate,
            paperColor: normalizeHex(cfg.paperColor, '#F4ECDD'),
            envelopeColor: normalizeHex(cfg.envelopeColor, '#6A2230'),
            accentColor: normalizeHex(cfg.accentColor, '#B08D57'),
          };
        });

      const templates: TemplatePreview[] =
        publishedTemplates.length > 0
          ? publishedTemplates
          : (fallback?.templates ?? [
              {
                id: `tpl-${row.id}`,
                slug: `${row.slug}-classic`,
                title,
                previewImageUrl: null,
                paperColor: '#F4ECDD',
                envelopeColor: '#6A2230',
                accentColor: '#B08D57',
              },
            ]);

      return {
        id: row.id,
        slug: row.slug,
        title,
        description,
        occasionSlugs: Array.from(slugSet),
        coverImageUrl,
        isPremium: row.is_premium,
        templates,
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
