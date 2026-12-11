import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

export type AssetCategory = 'flower' | 'decoration' | 'stamp' | 'seal' | 'paper' | 'envelope';

export interface CatalogAsset {
  id: string;
  name: string;
  category: AssetCategory;
  url: string;
  licenseSource: string;
  isPremium: boolean;
}

const REMOVED_ASSET_IDS = new Set([
  'botanical-rose',
  'olive-sprig',
  'lavender-stem',
  'peony-cluster',
  'gold-filigree',
  'postage-stamp',
]);

const LEGACY_ASSET_URLS: Record<string, string> = {
  'botanical-rose': '/assets/flowers/botanical-rose.svg',
  'olive-sprig': '/assets/flowers/olive-sprig.svg',
  'lavender-stem': '/assets/flowers/lavender-stem.svg',
  'peony-cluster': '/assets/flowers/peony-cluster.svg',
  'gold-filigree': '/assets/flowers/gold-filigree.svg',
  'postage-stamp': '/assets/flowers/postage-stamp.svg',
};

const FALLBACK_ASSETS: CatalogAsset[] = [
  {
    id: 'watercolor-peony-bouquet',
    name: 'Heirloom Peony Bouquet',
    category: 'flower',
    url: '/assets/flowers/watercolor-peony-bouquet.webp',
    licenseSource: 'Atelier Original Illustration',
    isPremium: false,
  },
  {
    id: 'watercolor-tulip-bouquet',
    name: 'Crimson Tulip Ribbon Bouquet',
    category: 'flower',
    url: '/assets/flowers/watercolor-tulip-bouquet.webp',
    licenseSource: 'Atelier Original Illustration',
    isPremium: false,
  },
  {
    id: 'watercolor-pink-lily',
    name: 'Blush Oriental Lily',
    category: 'flower',
    url: '/assets/flowers/watercolor-pink-lily.webp',
    licenseSource: 'Atelier Original Illustration',
    isPremium: false,
  },
  {
    id: 'watercolor-crimson-lily',
    name: 'Vintage Crimson Lilies',
    category: 'flower',
    url: '/assets/flowers/watercolor-crimson-lily.webp',
    licenseSource: 'Atelier Original Illustration',
    isPremium: false,
  },
  {
    id: 'watercolor-white-calla',
    name: 'White Calla & Amaranthus',
    category: 'flower',
    url: '/assets/flowers/watercolor-white-calla.webp',
    licenseSource: 'Atelier Original Illustration',
    isPremium: false,
  },
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `seal${i}`,
    name: `Wax Seal ${i + 1}`,
    category: 'seal' as const,
    url: `/assets/seals/seal${i}.webp`,
    licenseSource: 'User Prototype Asset',
    isPremium: false,
  })),
];

export async function getCatalogAssets(category?: string): Promise<{
  assets: CatalogAsset[];
  source: 'supabase' | 'seed-fallback';
}> {
  const filter = (list: CatalogAsset[]) =>
    category ? list.filter((a) => a.category === category) : list;

  if (!isSupabaseConfigured()) {
    return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
  }

  try {
    const supabase = createServiceRoleClient();
    let query = supabase
      .from('assets')
      .select('id, name, category, storage_path, license_info, is_premium')
      .eq('is_active', true);

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
    }

    return {
      assets: data
        .filter((row) => !REMOVED_ASSET_IDS.has(row.id))
        .map((row) => ({
          id: row.id,
          name: row.name,
          category: row.category as AssetCategory,
          url: row.storage_path,
          licenseSource:
            (row.license_info as { source?: string })?.source ?? 'Registered Asset',
          isPremium: row.is_premium,
        })),
      source: 'supabase',
    };
  } catch {
    return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
  }
}

export function resolveAssetUrl(assetId: string): string | null {
  const found = FALLBACK_ASSETS.find((a) => a.id === assetId);
  if (found) return found.url;
  return LEGACY_ASSET_URLS[assetId] ?? null;
}
