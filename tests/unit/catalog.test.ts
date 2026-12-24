import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { getCollectionBySlug, getCollections, getOccasions, pickLocaleText } from '@/lib/catalog/repository';
import { demoContent } from '@/components/invitation/demoContent';

describe('Catalog repository', () => {
  it('returns active occasions in sort order including additive wedding invitation', async () => {
    const res = await getOccasions();
    expect(res.data.length).toBeGreaterThanOrEqual(9);
    expect(res.data[0].slug).toBe('love');
    expect(pickLocaleText(res.data[0].title, 'uz')).toBe('Sevgi va mehr');
    const wedding = res.data.find((o) => o.slug === 'wedding');
    expect(wedding).toBeDefined();
    expect(pickLocaleText(wedding!.title, 'uz')).toBe('To‘y taklifnomasi');
    expect(pickLocaleText(wedding!.title, 'ru')).toBe('Свадебное приглашение');
  });

  it('provides localized digital invitation demoContent and local SVG assets', () => {
    expect(demoContent.languages.en.invitedLine).toBeTruthy();
    expect(demoContent.languages.uz.saveTheDate).toBeTruthy();
    expect(demoContent.languages.ru.rsvpTitle).toBeTruthy();
    for (const file of ['butterfly.svg', 'envelope-texture.svg', 'paper-grain.svg']) {
      const fullPath = path.resolve(__dirname, '../../public/assets/invitation', file);
      expect(fs.existsSync(fullPath)).toBe(true);
    }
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
