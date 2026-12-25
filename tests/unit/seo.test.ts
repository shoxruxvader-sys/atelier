import { describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { PRIVACY_POLICY, TERMS_OF_SERVICE } from '@/lib/legal/content';
import { getLocalizedSiteMeta, getSiteUrl } from '@/lib/seo/site-url';

describe('SEO — robots, sitemap, and localized metadata', () => {
  it('allows public routes including /invitation, /tape, /privacy and /terms while blocking private letters and admin', () => {
    const res = robots();
    const rules = Array.isArray(res.rules) ? res.rules[0] : res.rules;
    expect(rules.allow).toContain('/uz');
    expect(rules.allow).toContain('/uz/invitation');
    expect(rules.allow).toContain('/uz/tape');
    expect(rules.allow).toContain('/uz/privacy');
    expect(rules.allow).toContain('/uz/terms');
    expect(rules.disallow).toContain('/*/l/');
    expect(rules.disallow).toContain('/api/');
    expect(rules.disallow).toContain('/*/create');
    expect(rules.disallow).toContain('/*/admin');
    expect(res.sitemap).toBe(`${getSiteUrl()}/sitemap.xml`);
  });

  it('generates multilingual sitemap with hreflang alternates and zero private routes', async () => {
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    const base = getSiteUrl();

    expect(urls).toContain(`${base}/uz`);
    expect(urls).toContain(`${base}/en`);
    expect(urls).toContain(`${base}/ru`);
    expect(urls).toContain(`${base}/uz/invitation`);
    expect(urls).toContain(`${base}/en/invitation`);
    expect(urls).toContain(`${base}/ru/invitation`);
    expect(urls).toContain(`${base}/uz/tape`);
    expect(urls).toContain(`${base}/en/tape`);
    expect(urls).toContain(`${base}/ru/tape`);
    expect(urls).toContain(`${base}/uz/privacy`);
    expect(urls).toContain(`${base}/en/terms`);
    expect(urls).toContain(`${base}/ru/privacy`);

    // Must never leak private links or creation studio URLs
    expect(urls.some((u) => u.includes('/l/') || u.includes('/create') || u.includes('/admin'))).toBe(
      false,
    );

    const uzHome = entries.find((e) => e.url === `${base}/uz`);
    expect(uzHome?.alternates?.languages).toEqual({
      uz: `${base}/uz`,
      en: `${base}/en`,
      ru: `${base}/ru`,
    });
  });

  it('provides localized metadata titles, keywords, and Privacy/Terms content for uz, en, and ru', () => {
    for (const loc of ['uz', 'en', 'ru'] as const) {
      const meta = getLocalizedSiteMeta(loc);
      expect(meta.title).toContain('Letters Atelier');
      expect(meta.description.length).toBeGreaterThan(40);
      expect(meta.keywords.length).toBeGreaterThanOrEqual(5);
      expect(PRIVACY_POLICY[loc].sections.length).toBeGreaterThanOrEqual(5);
      expect(TERMS_OF_SERVICE[loc].sections.length).toBeGreaterThanOrEqual(5);
    }
  });
});
