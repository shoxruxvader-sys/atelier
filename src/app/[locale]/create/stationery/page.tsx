'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { PAPER_COLORS, StationeryPreview } from '@/components/stationery/StationeryPreview';

const PAPER_STYLES = [
  { id: 'classic', labelKey: 'paperClassic' },
  { id: 'ruled', labelKey: 'paperRuled' },
  { id: 'lace', labelKey: 'paperLace' },
  { id: 'eastern', labelKey: 'paperEastern' },
] as const;

const ENVELOPE_COLORS = [
  { hex: '#1B2438', label: 'Midnight Navy' },
  { hex: '#4A553B', label: 'Olive Sage' },
  { hex: '#6A2230', label: 'Burgundy' },
  { hex: '#25422F', label: 'Forest' },
  { hex: '#7D5F42', label: 'Warm Kraft' },
];

const SEALS = ['seal0', 'seal1', 'seal2', 'seal3', 'seal4', 'seal5', 'seal6', 'seal7'];

const FONTS = [
  { id: 'cormorant', label: 'Cormorant Garamond', sample: 'Aa' },
  { id: 'ebgaramond', label: 'EB Garamond', sample: 'Aa' },
  { id: 'marck', label: 'Marck Script', sample: 'Aa' },
];

export default function StationeryStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('stationeryTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('stationerySub')}</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className="space-y-6">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('paperLabel')}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {PAPER_STYLES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={(config.stationery.paperId ?? 'classic') === p.id}
                  onClick={() =>
                    updateConfig({ stationery: { ...config.stationery, paperId: p.id } })
                  }
                  className={`rounded-[var(--radius-control)] border px-3.5 py-1.5 text-sm cursor-pointer ${
                    (config.stationery.paperId ?? 'classic') === p.id
                      ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                      : 'border-[var(--color-border)]'
                  }`}
                >
                  {t(p.labelKey)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('paperColorLabel')}
            </label>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {PAPER_COLORS.map((c) => {
                const active =
                  (config.stationery.paperColor ?? '#F4ECDD').toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateConfig({ stationery: { ...config.stationery, paperColor: c.hex } })
                    }
                    className={`inline-flex items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 text-xs cursor-pointer ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                        : 'border-[var(--color-border)]'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/20"
                      style={{ backgroundColor: c.hex }}
                    />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('envelopeColorLabel')}
            </label>
            <div className="mt-2 flex flex-wrap gap-2.5">
              {ENVELOPE_COLORS.map((c) => {
                const active =
                  (config.stationery.envelopeColor ?? '#1B2438').toLowerCase() ===
                  c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateConfig({
                        stationery: { ...config.stationery, envelopeColor: c.hex },
                      })
                    }
                    className={`inline-flex items-center gap-2 rounded-[var(--radius-control)] border px-3 py-1.5 text-xs cursor-pointer ${
                      active
                        ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                        : 'border-[var(--color-border)]'
                    }`}
                  >
                    <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: c.hex }} />
                    {c.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('sealLabel')}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {SEALS.map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={(config.stationery.sealId ?? 'seal0') === s}
                  onClick={() =>
                    updateConfig({ stationery: { ...config.stationery, sealId: s } })
                  }
                  className={`h-12 w-12 rounded-full border p-1 cursor-pointer ${
                    (config.stationery.sealId ?? 'seal0') === s
                      ? 'border-[var(--color-accent)] ring-1 ring-[var(--color-accent)]'
                      : 'border-[var(--color-border)]'
                  }`}
                >
                  <img
                    src={`/assets/seals/${s}.webp`}
                    alt={s}
                    className="h-full w-full object-contain"
                  />
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('fontLabel')}
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {FONTS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  aria-pressed={(config.stationery.fontId ?? 'cormorant') === f.id}
                  onClick={() =>
                    updateConfig({ stationery: { ...config.stationery, fontId: f.id } })
                  }
                  className={`rounded-[var(--radius-control)] border px-3.5 py-1.5 text-sm cursor-pointer ${
                    (config.stationery.fontId ?? 'cormorant') === f.id
                      ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                      : 'border-[var(--color-border)]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <aside className="lg:sticky lg:top-6">
          <p className="mb-2 text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
            {t('livePreviewLabel')}
          </p>
          <StationeryPreview
            config={config}
            sampleGreeting={t('sampleGreeting')}
            sampleBody={t('sampleBody')}
            sampleSignature={t('sampleSignature')}
          />
        </aside>
      </div>

      <WizardNavigation currentStep="stationery" />
    </div>
  );
}
