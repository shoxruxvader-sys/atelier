'use client';

import React, { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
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

export default function DecorateStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading, updateConfig } = useCreation();
  const [assets, setAssets] = useState<CatalogAsset[]>([]);
  const [loadingAssets, setLoadingAssets] = useState(true);
  const [assetError, setAssetError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'all' | 'flower' | 'stamp'>('all');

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
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  const visibleAssets =
    activeCategory === 'all' ? assets : assets.filter((a) => a.category === activeCategory);

  const handleAddDecoration = (asset: CatalogAsset) => {
    if (config.decorations.length >= 24) return;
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
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('decorateTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('decorateSub')}</p>

      {/* Category filter */}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {(['all', 'flower', 'stamp'] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            aria-pressed={activeCategory === cat}
            onClick={() => setActiveCategory(cat)}
            className={`rounded-[var(--radius-control)] border px-3 py-1 text-xs uppercase tracking-wider cursor-pointer ${
              activeCategory === cat
                ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                : 'border-[var(--color-border)] text-[var(--color-text-secondary)]'
            }`}
          >
            {t(`decorateFilter_${cat}`)}
          </button>
        ))}
        <span className="ml-auto text-xs text-[var(--color-text-secondary)]">
          {config.decorations.length} / 24
        </span>
      </div>

      {/* Asset grid */}
      <div className="mt-4">
        {loadingAssets ? (
          <p className="text-sm text-[var(--color-text-secondary)]">{t('loadingAssets')}</p>
        ) : assetError ? (
          <p className="text-sm text-[var(--color-danger)]">{assetError}</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
            {visibleAssets.map((asset) => {
              const count = config.decorations.filter((d) => d.assetId === asset.id).length;
              return (
                <div
                  key={asset.id}
                  className="flex flex-col justify-between rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] p-3.5"
                >
                  <div className="flex h-24 items-center justify-center rounded-[var(--radius-control)] bg-[var(--color-surface-muted)]/50 p-2">
                    <img
                      src={asset.url}
                      alt={asset.name}
                      className="max-h-20 w-auto object-contain"
                    />
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium">{asset.name}</p>
                      {count > 0 && (
                        <span className="rounded-full bg-[var(--color-surface-muted)] px-2 py-0.5 text-[11px] font-medium">
                          ×{count}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--color-text-secondary)]">
                      {asset.licenseSource}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={config.decorations.length >= 24}
                    onClick={() => handleAddDecoration(asset)}
                    className="mt-3 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium hover:border-[var(--color-accent)] disabled:opacity-40 cursor-pointer"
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
      <div className="mt-6 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
            {t('selectedDecorationsLabel')} ({config.decorations.length})
          </p>
          {config.decorations.length > 0 && (
            <button
              type="button"
              onClick={() => updateConfig({ decorations: [] })}
              className="text-xs text-[var(--color-danger)] underline cursor-pointer"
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
                  className="inline-flex items-center gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-2.5 py-1 text-xs"
                >
                  {asset && (
                    <img src={asset.url} alt={asset.name} className="h-5 w-5 object-contain" />
                  )}
                  <span>{asset?.name ?? dec.assetId}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${asset?.name ?? dec.assetId}`}
                    onClick={() => handleRemoveDecoration(dec.id)}
                    className="ml-1 text-[var(--color-text-secondary)] hover:text-[var(--color-danger)] cursor-pointer"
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
