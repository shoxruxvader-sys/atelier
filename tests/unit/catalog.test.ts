import { describe, expect, it } from 'vitest';
import { getCollectionBySlug, getCollections, getOccasions, pickLocaleText } from '@/lib/catalog/repository';

describe('Catalog repository', () => {
  it('returns active occasions in sort order', async () => {
    const res = await getOccasions();
    expect(res.data.length).toBeGreaterThanOrEqual(8);
    expect(res.data[0].slug).toBe('love');
    expect(pickLocaleText(res.data[0].title, 'uz')).toBe('Sevgi va mehr');
  });

  it('filters collections by occasion slug', async () => {
    const all = await getCollections();
    const loveOnly = await getCollections('love');
    expect(all.data.length).toBeGreaterThanOrEqual(3);
    expect(loveOnly.data.every((c) => c.occasionSlugs.includes('love'))).toBe(true);
  });

  it('finds collection by slug and returns null for unknown slug', async () => {
    const found = await getCollectionBySlug('midnight-archive');
    expect(found.data?.slug).toBe('midnight-archive');
    expect(found.data?.templates.length).toBeGreaterThanOrEqual(1);

    const missing = await getCollectionBySlug('does-not-exist');
    expect(missing.data).toBeNull();
  });
});
