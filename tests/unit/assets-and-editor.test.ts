import { describe, expect, it } from 'vitest';
import { getCatalogAssets, resolveAssetUrl } from '@/lib/catalog/assets';
import {
  clampDecorationSize,
  clampNormalizedCoord,
  clampRotation,
  duplicateDecoration,
  isOverlappingReadingZone,
  reorderDecorationLayer,
  type DecorationElement,
} from '@/features/editor/decoration-helpers';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Asset catalog and resolution', () => {
  it('returns watercolor flower and wax seal assets without legacy SVG items', async () => {
    const { assets } = await getCatalogAssets();
    expect(assets.length).toBeGreaterThanOrEqual(13);
    expect(assets.some((a) => a.id === 'botanical-rose')).toBe(false);
    expect(assets.some((a) => a.id === 'olive-sprig')).toBe(false);
    expect(assets.some((a) => a.id === 'lavender-stem')).toBe(false);
    expect(assets.some((a) => a.id === 'peony-cluster')).toBe(false);
    expect(assets.some((a) => a.id === 'gold-filigree')).toBe(false);
    expect(assets.some((a) => a.id === 'postage-stamp')).toBe(false);
    expect(resolveAssetUrl('watercolor-peony-bouquet')).toBe(
      '/assets/flowers/watercolor-peony-bouquet.webp',
    );
    expect(resolveAssetUrl('seal3')).toBe('/assets/seals/seal3.webp');
    expect(resolveAssetUrl('unknown-asset')).toBeNull();
  });

  it('filters assets by category', async () => {
    const { assets } = await getCatalogAssets('flower');
    expect(assets.length).toBeGreaterThanOrEqual(5);
    expect(assets.every((a) => a.category === 'flower')).toBe(true);
  });
});

describe('Normalized editor decoration helpers', () => {
  const sample: DecorationElement = {
    id: 'd1',
    assetId: 'botanical-rose',
    type: 'flower',
    x: 0.14,
    y: 0.14,
    width: 0.22,
    height: 0.22,
    rotation: 0,
    zIndex: 2,
  };

  it('clamps normalized coordinates, size, and rotation', () => {
    expect(clampNormalizedCoord(-0.5)).toBe(0.04);
    expect(clampNormalizedCoord(1.8)).toBe(0.96);
    expect(clampDecorationSize(0.01)).toBe(0.08);
    expect(clampDecorationSize(0.9)).toBe(0.55);
    expect(clampRotation(190)).toBe(-170);
    expect(clampRotation(-190)).toBe(170);
  });

  it('detects center reading zone overlap', () => {
    expect(isOverlappingReadingZone({ x: 0.5, y: 0.5 })).toBe(true);
    expect(isOverlappingReadingZone({ x: 0.12, y: 0.12 })).toBe(false);
  });

  it('duplicates and reorders zIndex within bounds', () => {
    const duped = duplicateDecoration([sample], 'd1');
    expect(duped).toHaveLength(2);
    expect(duped[1].zIndex).toBe(3);

    const movedBack = reorderDecorationLayer(duped, 'd1', 'backward');
    expect(movedBack[0].zIndex).toBe(1);
  });
});

describe('i18n wizard key parity', () => {
  it('keeps identical wizard keys across en, uz, and ru', () => {
    const enKeys = Object.keys(en.wizard).sort();
    const uzKeys = Object.keys(uz.wizard).sort();
    const ruKeys = Object.keys(ru.wizard).sort();
    expect(uzKeys).toEqual(enKeys);
    expect(ruKeys).toEqual(enKeys);
  });
});
