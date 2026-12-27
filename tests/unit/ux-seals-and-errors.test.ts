import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('@/i18n/navigation', () => ({
  Link: ({
    href,
    children,
    ...rest
  }: {
    href: string;
    children: React.ReactNode;
    [key: string]: unknown;
  }) => React.createElement('a', { href, ...rest }, children),
}));

vi.mock('next-intl', () => ({
  useTranslations: (namespace?: string) => (key: string) =>
    namespace ? `${namespace}.${key}` : key,
}));

import {
  DEFAULT_SEAL_ID,
  DEFAULT_SEAL_URL,
  LEGACY_SEALS,
  isValidSealId,
  mergeSealCatalog,
  resolveOptionalSealImageUrl,
  resolveSealImageUrl,
} from '@/lib/catalog/seals';
import { creationConfigSchema } from '@/lib/validation/creation';
import { buildDefaultConfig } from '@/lib/creations/repository';
import RootNotFoundPage from '@/app/not-found';
import GlobalError from '@/app/global-error';
import LocaleNotFoundPage from '@/app/[locale]/not-found';
import LocaleErrorPage from '@/app/[locale]/error';

const CUSTOM_UUID_1 = '550e8400-e29b-41d4-a716-446655440000';
const CUSTOM_UUID_2 = '9b1deb4d-3b7d-4bad-9bdd-2b0d7b3dcb6d';

describe('Dynamic wax seal resolution', () => {
  it('resolves all legacy seal0–seal7 IDs to static /assets/seals/*.webp URLs', () => {
    expect(LEGACY_SEALS).toHaveLength(8);
    for (let i = 0; i < 8; i += 1) {
      const id = `seal${i}`;
      expect(isValidSealId(id)).toBe(true);
      expect(resolveSealImageUrl(id)).toBe(`/assets/seals/${id}.webp`);
      expect(resolveOptionalSealImageUrl(id)).toBe(`/assets/seals/${id}.webp`);
    }
  });

  it('resolves custom DB UUID seals to /api/v1/assets/<uuid>', () => {
    expect(isValidSealId(CUSTOM_UUID_1)).toBe(true);
    expect(resolveSealImageUrl(CUSTOM_UUID_1)).toBe(`/api/v1/assets/${CUSTOM_UUID_1}`);
    expect(resolveOptionalSealImageUrl(CUSTOM_UUID_1)).toBe(`/api/v1/assets/${CUSTOM_UUID_1}`);
  });

  it('honors safe explicit assetUrl while rejecting unsafe URLs and invalid IDs', () => {
    expect(
      resolveSealImageUrl(CUSTOM_UUID_1, 'https://cdn.example.com/seals/royal.webp'),
    ).toBe('https://cdn.example.com/seals/royal.webp');
    expect(
      resolveSealImageUrl(CUSTOM_UUID_1, 'javascript:alert(1)'),
    ).toBe(`/api/v1/assets/${CUSTOM_UUID_1}`);

    expect(resolveSealImageUrl(undefined)).toBe(DEFAULT_SEAL_URL);
    expect(resolveSealImageUrl(null)).toBe(DEFAULT_SEAL_URL);
    expect(resolveSealImageUrl('')).toBe(DEFAULT_SEAL_URL);
    expect(resolveSealImageUrl('../etc/passwd')).toBe(DEFAULT_SEAL_URL);
    expect(resolveSealImageUrl('unknown-seal-99')).toBe(DEFAULT_SEAL_URL);

    expect(resolveOptionalSealImageUrl(undefined)).toBeNull();
    expect(resolveOptionalSealImageUrl('../etc/passwd')).toBeNull();
    expect(resolveOptionalSealImageUrl('unknown-seal-99')).toBeNull();
  });

  it('allows both legacy seal0–seal7 and custom UUID sealId in creationConfigSchema', () => {
    const base = buildDefaultConfig({ occasion: 'love', locale: 'en' });

    const legacyParsed = creationConfigSchema.safeParse({
      ...base,
      stationery: { ...base.stationery, sealId: DEFAULT_SEAL_ID },
    });
    expect(legacyParsed.success).toBe(true);

    const uuidParsed = creationConfigSchema.safeParse({
      ...base,
      stationery: { ...base.stationery, sealId: CUSTOM_UUID_1 },
    });
    expect(uuidParsed.success).toBe(true);
  });
});

describe('Seal catalog merging and fallback helper', () => {
  it('falls back to legacy seal0–seal7 when API list is empty or unavailable', () => {
    expect(mergeSealCatalog(undefined)).toEqual([...LEGACY_SEALS]);
    expect(mergeSealCatalog(null)).toEqual([...LEGACY_SEALS]);
    expect(mergeSealCatalog([])).toEqual([...LEGACY_SEALS]);
  });

  it('merges seeded legacy seals with newly uploaded custom admin UUID seals', () => {
    const dbSeals = [
      ...LEGACY_SEALS.map((s) => ({ ...s, category: 'seal' as const })),
      {
        id: CUSTOM_UUID_1,
        name: 'Royal Rose Wax Seal',
        category: 'seal' as const,
        url: `/api/v1/assets/${CUSTOM_UUID_1}`,
      },
    ];

    const merged = mergeSealCatalog(dbSeals);
    expect(merged).toHaveLength(9);
    expect(merged[0]).toEqual({
      id: 'seal0',
      name: 'Wax Seal 1',
      url: '/assets/seals/seal0.webp',
    });
    expect(merged[8]).toEqual({
      id: CUSTOM_UUID_1,
      name: 'Royal Rose Wax Seal',
      url: `/api/v1/assets/${CUSTOM_UUID_1}`,
    });
  });

  it('preserves legacy seal0–seal7 when DB returns only custom non-legacy seals', () => {
    const merged = mergeSealCatalog([
      {
        id: CUSTOM_UUID_1,
        name: 'Gold Crest Seal',
        category: 'seal',
        url: `/api/v1/assets/${CUSTOM_UUID_1}`,
      },
      {
        id: CUSTOM_UUID_2,
        name: 'Velvet Heart Seal',
        category: 'seal',
      },
    ]);

    expect(merged).toHaveLength(10);
    expect(merged.slice(0, 8).map((s) => s.id)).toEqual(LEGACY_SEALS.map((s) => s.id));
    expect(merged[8]).toEqual({
      id: CUSTOM_UUID_1,
      name: 'Gold Crest Seal',
      url: `/api/v1/assets/${CUSTOM_UUID_1}`,
    });
    expect(merged[9]).toEqual({
      id: CUSTOM_UUID_2,
      name: 'Velvet Heart Seal',
      url: `/api/v1/assets/${CUSTOM_UUID_2}`,
    });
  });

  it('respects DB active list when legacy seals are managed in DB (e.g. archived seal7)', () => {
    const activeInDb = [
      ...LEGACY_SEALS.slice(0, 7).map((s) => ({ ...s, category: 'seal' as const })),
      {
        id: CUSTOM_UUID_1,
        name: 'Autumn Leaf Seal',
        category: 'seal' as const,
        url: `/api/v1/assets/${CUSTOM_UUID_1}`,
      },
    ];

    const merged = mergeSealCatalog(activeInDb);
    expect(merged).toHaveLength(8);
    expect(merged.some((s) => s.id === 'seal7')).toBe(false);
    expect(merged.some((s) => s.id === CUSTOM_UUID_1)).toBe(true);
  });

  it('filters out non-seal categories, duplicates, invalid IDs, and unsafe URLs', () => {
    const merged = mergeSealCatalog([
      {
        id: 'watercolor-peony-bouquet',
        name: 'Flower',
        category: 'flower',
        url: '/assets/flowers/watercolor-peony-bouquet.webp',
      },
      { id: '../bad', name: 'Bad ID', category: 'seal', url: '/assets/seals/seal0.webp' },
      { id: CUSTOM_UUID_1, name: 'XSS Attempt', category: 'seal', url: 'javascript:alert(1)' },
      { id: 'seal0', name: 'Classic Wax', category: 'seal', url: '/assets/seals/seal0.webp' },
      { id: 'seal0', name: 'Duplicate Wax', category: 'seal', url: '/assets/seals/seal0.webp' },
      {
        id: CUSTOM_UUID_2,
        name: 'Valid Custom',
        category: 'seal',
        url: `/api/v1/assets/${CUSTOM_UUID_2}`,
      },
    ]);

    expect(merged).toEqual([
      { id: 'seal0', name: 'Classic Wax', url: '/assets/seals/seal0.webp' },
      { id: CUSTOM_UUID_2, name: 'Valid Custom', url: `/api/v1/assets/${CUSTOM_UUID_2}` },
    ]);
  });
});

describe('Atelier error & 404 boundaries', () => {
  it('renders root 404 page with parchment/burgundy styling and home/create CTAs', () => {
    const html = renderToStaticMarkup(React.createElement(RootNotFoundPage));
    expect(html).toContain('<html lang="uz">');
    expect(html).toContain('data-testid="root-not-found"');
    expect(html).toContain('#6A1628');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/create"');
  });

  it('renders localized 404 page using errors namespace and home/create CTAs', () => {
    const html = renderToStaticMarkup(React.createElement(LocaleNotFoundPage));
    expect(html).toContain('data-testid="locale-not-found"');
    expect(html).toContain('errors.notFoundTitle');
    expect(html).toContain('errors.notFoundBody');
    expect(html).toContain('href="/"');
    expect(html).toContain('href="/create"');
  });

  it('renders localized error boundary with retry/home actions and without leaking raw error message', () => {
    const sensitiveError = Object.assign(new Error('secret letter body token=abc123'), {
      digest: 'NEXT_DIGEST_99',
    });
    const html = renderToStaticMarkup(
      React.createElement(LocaleErrorPage, { error: sensitiveError, reset: () => {} }),
    );
    expect(html).toContain('data-testid="locale-error"');
    expect(html).toContain('errors.errorTitle');
    expect(html).toContain('errors.tryAgain');
    expect(html).toContain('href="/"');
    expect(html).toContain('NEXT_DIGEST_99');
    expect(html).not.toContain('secret letter body');
    expect(html).not.toContain('token=abc123');
  });

  it('renders root global-error boundary with html/body shell and without leaking raw error message', () => {
    const sensitiveError = Object.assign(new Error('private password=xyz'), {
      digest: 'GLOBAL_DIGEST_42',
    });
    const html = renderToStaticMarkup(
      React.createElement(GlobalError, { error: sensitiveError, reset: () => {} }),
    );
    expect(html).toContain('<html lang="uz">');
    expect(html).toContain('data-testid="global-error"');
    expect(html).toContain('#6A1628');
    expect(html).toContain('Try again');
    expect(html).toContain('GLOBAL_DIGEST_42');
    expect(html).not.toContain('private password=xyz');
  });
});
