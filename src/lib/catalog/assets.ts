import { createServiceRoleClient, isSupabaseConfigured } from '@/lib/supabase/server';

export const ALLOWED_ASSET_CATEGORIES = [
  'flower',
  'decoration',
  'stamp',
  'seal',
  'paper',
  'envelope',
  'background',
  'thumbnail',
] as const;

export type AssetCategory = (typeof ALLOWED_ASSET_CATEGORIES)[number];

export interface CatalogAsset {
  id: string;
  name: string;
  category: AssetCategory;
  url: string;
  licenseSource: string;
  isPremium: boolean;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SAFE_RELATIVE_ASSET_PATH = /^\/(?:assets|api\/v1\/assets)\/[a-zA-Z0-9._/@-]+$/;

export function isSafeCatalogAssetUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.includes('..') || trimmed.includes('\\')) return false;

  if (trimmed.startsWith('/')) {
    return SAFE_RELATIVE_ASSET_PATH.test(trimmed);
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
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

export const FALLBACK_ASSETS: CatalogAsset[] = [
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
    licenseSource: 'Atelier Wax Seal Collection',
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
      .select('id, name, category, storage_path, metadata, license_info, is_premium')
      .eq('is_active', true)
      .order('created_at', { ascending: true });

    if (category) {
      query = query.eq('category', category);
    }

    const { data, error } = await query;
    if (error || !data || data.length === 0) {
      return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
    }

    const mapped = data
      .filter((row) => isSafeCatalogAssetUrl(row.storage_path))
      .map((row) => {
        const meta = row.metadata as { slug?: string } | null;
        const resolvedId =
          typeof meta?.slug === 'string' && meta.slug.trim().length > 0 ? meta.slug.trim() : row.id;
        return {
          id: resolvedId,
          name: row.name,
          category: row.category as AssetCategory,
          url: row.storage_path,
          licenseSource:
            (row.license_info as { source?: string } | null)?.source ?? 'Registered Asset',
          isPremium: row.is_premium,
        };
      })
      .filter((asset) => !REMOVED_ASSET_IDS.has(asset.id));

    if (mapped.length === 0) {
      return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
    }

    return {
      assets: mapped,
      source: 'supabase',
    };
  } catch {
    return { assets: filter(FALLBACK_ASSETS), source: 'seed-fallback' };
  }
}

export function resolveAssetUrl(assetId: string, assetUrl?: string | null): string | null {
  if (assetUrl && isSafeCatalogAssetUrl(assetUrl)) {
    return assetUrl;
  }
  const found = FALLBACK_ASSETS.find((a) => a.id === assetId);
  if (found) return found.url;
  if (LEGACY_ASSET_URLS[assetId]) return LEGACY_ASSET_URLS[assetId];
  if (UUID_REGEX.test(assetId)) {
    return `/api/v1/assets/${assetId}`;
  }
  return null;
}
