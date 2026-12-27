import {
  isSafeCatalogAssetUrl,
  resolveAssetUrl,
  type CatalogAsset,
} from '@/lib/catalog/assets';

export const DEFAULT_SEAL_ID = 'seal0';
export const DEFAULT_SEAL_URL = '/assets/seals/seal0.webp';

export const SAFE_SEAL_ID_REGEX = /^[a-zA-Z0-9_-]{1,64}$/;

export interface SealOption {
  id: string;
  name: string;
  url: string;
}

export const LEGACY_SEALS: readonly SealOption[] = Array.from({ length: 8 }, (_, i) => ({
  id: `seal${i}`,
  name: `Wax Seal ${i + 1}`,
  url: `/assets/seals/seal${i}.webp`,
}));

const LEGACY_SEAL_IDS = new Set(LEGACY_SEALS.map((seal) => seal.id));

export function isValidSealId(value: unknown): value is string {
  return typeof value === 'string' && SAFE_SEAL_ID_REGEX.test(value.trim());
}

/**
 * Resolves a wax seal identifier (legacy `seal0`–`seal7` or a custom DB UUID)
 * to a safe image URL, falling back to `null` if omitted or unresolvable.
 */
export function resolveOptionalSealImageUrl(
  sealId?: string | null,
  assetUrl?: string | null,
): string | null {
  if (!isValidSealId(sealId)) {
    return null;
  }
  return resolveAssetUrl(sealId.trim(), assetUrl);
}

/**
 * Resolves a wax seal identifier (legacy `seal0`–`seal7` or a custom DB UUID)
 * to a safe image URL, always falling back to `/assets/seals/seal0.webp`.
 */
export function resolveSealImageUrl(
  sealId?: string | null,
  assetUrl?: string | null,
): string {
  return resolveOptionalSealImageUrl(sealId, assetUrl) ?? DEFAULT_SEAL_URL;
}

export type IncomingSealAsset = Partial<Pick<CatalogAsset, 'id' | 'name' | 'category' | 'url'>>;

/**
 * Sanitizes and merges dynamic wax seal assets from `/api/v1/assets?category=seal`
 * with the built-in `seal0`–`seal7` legacy catalog:
 * - Falls back to `LEGACY_SEALS` if the fetched list is empty/unavailable.
 * - Filters out non-seal categories, invalid IDs, unsafe URLs, and duplicates.
 * - Preserves `LEGACY_SEALS` ahead of custom DB seals when legacy seals have not
 *   been seeded into the DB; respects DB active list (including deactivations)
 *   when legacy seals are managed in the DB.
 */
export function mergeSealCatalog(
  fetched?: ReadonlyArray<IncomingSealAsset> | null,
): SealOption[] {
  if (!Array.isArray(fetched) || fetched.length === 0) {
    return [...LEGACY_SEALS];
  }

  const seen = new Set<string>();
  const sanitized: SealOption[] = [];

  for (const item of fetched) {
    if (!item || typeof item !== 'object') continue;
    if (item.category !== undefined && item.category !== 'seal') continue;
    if (!isValidSealId(item.id)) continue;

    const id = item.id.trim();
    if (seen.has(id)) continue;

    const rawUrl = typeof item.url === 'string' ? item.url.trim() : '';
    if (rawUrl && !isSafeCatalogAssetUrl(rawUrl)) continue;

    const resolvedUrl = resolveAssetUrl(id, rawUrl || null);
    if (!resolvedUrl) continue;

    const name =
      typeof item.name === 'string' && item.name.trim().length > 0
        ? item.name.trim()
        : id;

    seen.add(id);
    sanitized.push({ id, name, url: resolvedUrl });
  }

  if (sanitized.length === 0) {
    return [...LEGACY_SEALS];
  }

  const hasAnyLegacyInDb = sanitized.some((seal) => LEGACY_SEAL_IDS.has(seal.id));
  if (hasAnyLegacyInDb) {
    return sanitized;
  }

  return [...LEGACY_SEALS, ...sanitized];
}
