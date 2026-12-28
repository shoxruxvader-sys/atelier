import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import OpenGraphImage, {
  contentType as ogContentType,
  size as ogSize,
} from '@/app/[locale]/opengraph-image';
import TwitterImage, {
  contentType as twitterContentType,
  size as twitterSize,
} from '@/app/[locale]/twitter-image';
import {
  DEMO_KINDS,
  getDemoStaticAssetPaths,
  getSampleBirthdayStory,
  getSampleLoveLetter,
  isDemoKind,
} from '@/lib/demo/sample-letters';
import { getSiteUrl } from '@/lib/seo/site-url';
import { creationConfigSchema } from '@/lib/validation/creation';
import { BIRTHDAY_MIN_PHOTOS, isValidBirthdayTrackKey } from '@/lib/validation/birthday';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

const ORIGINAL_FETCH = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
});

describe('Phase 2 — Live interactive demo payloads & SEO exposure', () => {
  it('validates demo kind guard strictly for love and birthday only', () => {
    expect(DEMO_KINDS).toEqual(['love', 'birthday']);
    expect(isDemoKind('love')).toBe(true);
    expect(isDemoKind('birthday')).toBe(true);
    expect(isDemoKind('wedding')).toBe(false);
    expect(isDemoKind('unknown')).toBe(false);
  });

  it('provides schema-valid localized Love Letter and Birthday Photo-Story samples with real static assets on disk', () => {
    for (const locale of ['uz', 'en', 'ru'] as const) {
      const love = getSampleLoveLetter(locale);
      const parsedLove = creationConfigSchema.safeParse(love);
      expect(parsedLove.success).toBe(true);
      expect(love.locale).toBe(locale);
      expect(love.occasion).toBe('love');
      expect(love.stationery.sealId).toBe('seal0');
      expect(love.decorations.length).toBeGreaterThanOrEqual(2);
      expect(love.content.title.trim().length).toBeGreaterThan(5);
      expect(love.content.body.trim().length).toBeGreaterThan(80);
      expect(love.content.recipient.trim().length).toBeGreaterThan(3);
      expect(love.content.signature.trim().length).toBeGreaterThan(3);

      const birthday = getSampleBirthdayStory(locale);
      expect(birthday.data.locale).toBe(locale);
      expect(birthday.data.recipientName.trim().length).toBeGreaterThan(2);
      expect(birthday.data.senderName.trim().length).toBeGreaterThan(2);
      expect(birthday.data.wishText.trim().length).toBeGreaterThan(80);
      expect(birthday.data.birthdayDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(birthday.photos.length).toBeGreaterThanOrEqual(BIRTHDAY_MIN_PHOTOS);

      for (const trackId of birthday.data.musicTrackIds ?? []) {
        expect(isValidBirthdayTrackKey(trackId)).toBe(true);
      }

      // Every referenced /assets/... file must exist in public/ so zero broken images or audio
      const assetPaths = getDemoStaticAssetPaths(locale);
      expect(assetPaths.length).toBeGreaterThanOrEqual(7);
      for (const relPath of assetPaths) {
        expect(relPath.startsWith('/assets/')).toBe(true);
        const fullPath = path.join(PUBLIC_DIR, relPath.replace(/^\//, ''));
        expect(fs.existsSync(fullPath), `Missing static asset: ${relPath}`).toBe(true);
      }
    }
  });

  it('exposes /demo/love and /demo/birthday in sitemap.xml and robots.txt for all locales', async () => {
    const base = getSiteUrl();
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);

    for (const loc of ['uz', 'en', 'ru'] as const) {
      expect(urls).toContain(`${base}/${loc}/demo/love`);
      expect(urls).toContain(`${base}/${loc}/demo/birthday`);
    }

    const robotsConfig = robots();
    const rules = Array.isArray(robotsConfig.rules) ? robotsConfig.rules[0] : robotsConfig.rules;
    expect(rules.allow).toContain('/uz/demo/love');
    expect(rules.allow).toContain('/en/demo/love');
    expect(rules.allow).toContain('/ru/demo/love');
    expect(rules.allow).toContain('/uz/demo/birthday');
    expect(rules.allow).toContain('/en/demo/birthday');
    expect(rules.allow).toContain('/ru/demo/birthday');
  });
});

describe('Phase 2 — Branded 1200x630 OpenGraph & Twitter Cards (100% offline)', () => {
  it('exports 1200x630 PNG metadata for both opengraph-image and twitter-image', () => {
    expect(ogSize).toEqual({ width: 1200, height: 630 });
    expect(ogContentType).toBe('image/png');
    expect(twitterSize).toEqual({ width: 1200, height: 630 });
    expect(twitterContentType).toBe('image/png');
  });

  it('generates valid PNG responses for uz, en, and ru with zero external network requests', async () => {
    const fetchCalls: string[] = [];
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      fetchCalls.push(String(input));
      throw new Error(`Unexpected network call during offline OG generation: ${String(input)}`);
    }) as typeof fetch;

    for (const locale of ['uz', 'en', 'ru'] as const) {
      const ogRes = await OpenGraphImage({ params: Promise.resolve({ locale }) });
      expect(ogRes.status).toBe(200);
      expect(ogRes.headers.get('content-type')).toContain('image/png');
      const ogBuf = Buffer.from(await ogRes.arrayBuffer());
      expect(ogBuf.byteLength).toBeGreaterThan(5000);
      expect(Array.from(ogBuf.subarray(0, 8))).toEqual(PNG_SIGNATURE);

      const twRes = await TwitterImage({ params: Promise.resolve({ locale }) });
      expect(twRes.status).toBe(200);
      expect(twRes.headers.get('content-type')).toContain('image/png');
      const twBuf = Buffer.from(await twRes.arrayBuffer());
      expect(twBuf.byteLength).toBeGreaterThan(5000);
      expect(Array.from(twBuf.subarray(0, 8))).toEqual(PNG_SIGNATURE);
    }

    expect(fetchCalls).toEqual([]);
  }, 30_000);
});
