'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { useStickerFocus } from '@/components/creation/useStickerFocus';
import type { CatalogAsset } from '@/lib/catalog/assets';
import type { CreationConfig } from '@/lib/validation/creation';

type DecorationItem = CreationConfig['decorations'][number];

const CORNER_SLOTS = [
  { x: 0.14, y: 0.14 },
  { x: 0.86, y: 0.14 },
  { x: 0.14, y: 0.86 },
  { x: 0.86, y: 0.86 },
  { x: 0.5, y: 0.12 },
  { x: 0.5, y: 0.88 },
];

const ROTATIONS = ['-3deg', '2.5deg', '-1.8deg', '3deg', '-2.2deg'];

export default function DecorateStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const { config, isLoading, updateConfig } = useCreation();
  const [assets, setAssets] = useState<CatalogAsset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'flower' | 'stamp'>('all');
  const { focusedId, triggerFocus } = useStickerFocus();

  useEffect(() => {
    let cancelled = false;
    async function loadAssets() {
      setLoadingAssets(true);
      setAssetError(null);
      try {
        const res = await fetch('/api/v1/assets');
        if (!res.ok) throw new Error('Failed to load assets');
        const json = (await res.json()) as { assets?: CatalogAsset[] };
        if (!cancelled) {
          const decorative = (json.assets ?? []).filter(
            (a) => a.category === 'flower' || a.category === 'decoration' || a.category === 'stamp',
          );
          setAssets(decorative);
        }
      } catch (err) {
        if (!cancelled) {
          setAssetError(err instanceof Error ? err.message : 'Unable to load assets');
        }
      } finally {
        if (!cancelled) setLoadingAssets(false);
      }
    }
    void loadAssets();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const visibleAssets =
    activeCategory === 'all' ? assets : assets.filter((a) => a.category === activeCategory);

  const handleAddDecoration = (asset: CatalogAsset) => {
    if (config.decorations.length >= 24) return;
    triggerFocus(asset.id);
    const slot = CORNER_SLOTS[config.decorations.length % CORNER_SLOTS.length];
    const maxZ = config.decorations.reduce((m, d) => Math.max(m, d.zIndex), 0);
    const itemType: DecorationItem['type'] =
      asset.category === 'stamp'
        ? 'stamp'
        : asset.category === 'decoration'
          ? 'decoration'
          : 'flower';

    const newItem: DecorationItem = {
      id: `dec_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      assetId: asset.id,
      assetUrl: asset.url,
      type: itemType,
      x: slot.x,
      y: slot.y,
      width: itemType === 'stamp' ? 0.18 : 0.22,
      height: itemType === 'stamp' ? 0.18 : 0.22,
      rotation: 0,
      zIndex: Math.min(100, maxZ + 1),
    };

    updateConfig({ decorations: [...config.decorations, newItem] });
  };

  const handleRemoveDecoration = (id: string) => {
    updateConfig({ decorations: config.decorations.filter((d) => d.id !== id) });
  };

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('decorateTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('decorateSub')}</p>

      {/* Category filter */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(['all', 'flower', 'stamp'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={activeCategory === cat}
            onClick={() => setActiveCategory(cat)}
            className={`font-label-sans min-h-[44px] rounded-[var(--radius-pill)] border px-4 py-1.5 text-xs uppercase tracking-wider cursor-pointer ${
              activeCategory === cat
                ? 'border-[var(--color-accent)] bg-[var(--color-accent)] text-[var(--color-accent-contrast)]'
                : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
            }`}
          >
            {t(`decorateFilter_${cat}`)}
          </button>
        ))}
        <span className="font-label-sans ml-auto text-xs text-[var(--color-text-secondary)]">
          {config.decorations.length} / 24
        </span>
      </div>

      {/* Polaroid botanical sticker grid */}
      <div className="mt-5">
        {loadingAssets ? (
          <p className="text-sm text-[var(--color-text-secondary)]">{t('loadingAssets')}</p>
        ) : assetError ? (
          <p className="text-sm text-[var(--color-danger)]">{assetError}</p>
        ) : (
          <div
            className={`grid gap-4 sm:grid-cols-2 md:grid-cols-3 ${
              focusedId ? 'collage-board--focusing' : ''
            }`}
          >
            {visibleAssets.map((asset, idx) => {
              const count = config.decorations.filter((d) => d.assetId === asset.id).length;
              return (
                <div
                  key={asset.id}
                  style={{
                    ['--sticker-rot' as string]: ROTATIONS[idx % ROTATIONS.length],
                    ['--sway-dur' as string]: `${6.1 + (idx % 3) * 0.8}s`,
                    ['--sway-delay' as string]: `${idx * 0.35}s`,
                  }}
                  className={`sticker-base sticker-polaroid sticker-drop sticker-sway flex flex-col justify-between ${
                    count > 0 ? 'sticker-selected' : ''
                  } ${focusedId === asset.id ? 'sticker-zooming' : ''}`}
                >
                  <div className="flex h-28 items-center justify-center rounded-[2px] bg-[#f4ecdd]/75 p-2">
                    <img
                      src={asset.url}
                      alt={asset.name}
                      width={96}
                      height={96}
                      loading="lazy"
                      decoding="async"
                      className="max-h-24 w-auto object-contain"
                    />
                  </div>
                  <div className="mt-3 px-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-[family-name:var(--font-display)] text-base font-semibold leading-tight">
                        {asset.name}
                      </p>
                      {count > 0 && (
                        <span className="font-label-sans rounded-full bg-[#6a1628] px-2 py-0.5 text-[11px] font-medium text-[#fbf6ee]">
                          ×{count}
                        </span>
                      )}
                    </div>
                    <p className="font-label-sans mt-0.5 text-[11px] text-[#5c4347]">
                      {asset.licenseSource}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={config.decorations.length >= 24}
                    onClick={() => handleAddDecoration(asset)}
                    className="font-label-sans mt-3 min-h-[44px] w-full rounded-[var(--radius-pill)] border border-[#6a1628]/35 bg-[#f1e6d6] px-3 py-2 text-xs font-medium uppercase tracking-wider text-[#2d181c] hover:bg-[#6a1628] hover:text-[#fbf6ee] disabled:opacity-40 cursor-pointer"
                  >
                    + {t('addDecoration')}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected decorations tray */}
      <div className="mt-6 rounded-[var(--radius-card)] border border-dashed border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="font-label-sans text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
            {t('selectedDecorationsLabel')} ({config.decorations.length})
          </p>
          {config.decorations.length > 0 && (
            <button
              type="button"
              onClick={() => updateConfig({ decorations: [] })}
              className="font-label-sans min-h-[44px] px-2 text-xs text-[var(--color-danger)] underline cursor-pointer"
            >
              {t('clearDecorations')}
            </button>
          )}
        </div>

        {config.decorations.length === 0 ? (
          <p className="mt-2 text-sm text-[var(--color-text-secondary)]">{t('noDecorations')}</p>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {config.decorations.map((dec) => {
              const asset = assets.find((a) => a.id === dec.assetId);
              return (
                <div
                  key={dec.id}
                  className="sticker-base sticker-scallop inline-flex items-center gap-2 px-3 py-1.5 text-xs"
                >
                  {asset && (
                    <img src={asset.url} alt={asset.name} className="h-5 w-5 object-contain" />
                  )}
                  <span>{asset?.name ?? dec.assetId}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${asset?.name ?? dec.assetId}`}
                    onClick={() => handleRemoveDecoration(dec.id)}
                    className="ml-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-[#5c4347] hover:text-[#8b1e32] cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <WizardNavigation currentStep="decorate" />
    </div>
  );
}
