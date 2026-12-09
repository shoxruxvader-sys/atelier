import type { CreationConfig } from '@/lib/validation/creation';

export type DecorationElement = CreationConfig['decorations'][number];

export function clampNormalizedCoord(value: number, min = 0.04, max = 0.96): number {
  if (!Number.isFinite(value)) return 0.5;
  return Math.min(max, Math.max(min, Number(value.toFixed(4))));
}

export function clampDecorationSize(value: number, min = 0.08, max = 0.55): number {
  if (!Number.isFinite(value)) return 0.2;
  return Math.min(max, Math.max(min, Number(value.toFixed(4))));
}

export function clampRotation(deg: number): number {
  if (!Number.isFinite(deg)) return 0;
  let normalized = ((deg + 180) % 360 + 360) % 360 - 180;
  if (normalized === -180 && deg > 0) normalized = 180;
  return Math.round(normalized);
}

export function isOverlappingReadingZone(item: Pick<DecorationElement, 'x' | 'y'>): boolean {
  return item.x >= 0.25 && item.x <= 0.75 && item.y >= 0.24 && item.y <= 0.76;
}

export function duplicateDecoration(
  items: DecorationElement[],
  targetId: string,
): DecorationElement[] {
  if (items.length >= 24) return items;
  const source = items.find((d) => d.id === targetId);
  if (!source) return items;
  const maxZ = items.reduce((m, d) => Math.max(m, d.zIndex), 0);
  const copy: DecorationElement = {
    ...source,
    id: `dec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    x: clampNormalizedCoord(source.x + 0.06),
    y: clampNormalizedCoord(source.y + 0.06),
    zIndex: Math.min(100, maxZ + 1),
  };
  return [...items, copy];
}

export function reorderDecorationLayer(
  items: DecorationElement[],
  targetId: string,
  direction: 'forward' | 'backward',
): DecorationElement[] {
  return items.map((d) => {
    if (d.id !== targetId) return d;
    const nextZ = direction === 'forward' ? Math.min(100, d.zIndex + 1) : Math.max(0, d.zIndex - 1);
    return { ...d, zIndex: nextZ };
  });
}
