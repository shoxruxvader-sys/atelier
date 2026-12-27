'use client';

import React, { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { useStickerFocus } from '@/components/creation/useStickerFocus';
import { PAPER_COLORS, StationeryPreview } from '@/components/stationery/StationeryPreview';
import { LETTER_BACKGROUNDS } from '@/components/stationery/letter-backgrounds';
import {
  DEFAULT_WEDDING_ENVELOPE_COLOR,
  DEFAULT_WEDDING_FONT_ID,
} from '@/lib/invitation/wedding-config';
import {
  DEFAULT_SEAL_ID,
  LEGACY_SEALS,
  mergeSealCatalog,
  type IncomingSealAsset,
  type SealOption,
} from '@/lib/catalog/seals';

const WeddingInvitationLivePreview = dynamic(
  () =>
    import('@/components/invitation/WeddingInvitationLivePreview').then(
      (m) => m.WeddingInvitationLivePreview,
    ),
  { ssr: false },
);

const PAPER_STYLES = [
  { id: 'classic', labelKey: 'paperClassic' },
  { id: 'ruled', labelKey: 'paperRuled' },
  { id: 'lace', labelKey: 'paperLace' },
  { id: 'eastern', labelKey: 'paperEastern' },
] as const;

const ENVELOPE_COLORS = [
  { hex: '#1B2438', labelKey: 'envMidnightNavy' },
  { hex: '#4A553B', labelKey: 'envOliveSage' },
  { hex: '#6A2230', labelKey: 'envBurgundy' },
  { hex: '#25422F', labelKey: 'envForest' },
  { hex: '#7D5F42', labelKey: 'envWarmKraft' },
] as const;

const FONTS = [
  { id: 'cormorant', label: 'Cormorant Garamond', sample: 'Aa' },
  { id: 'ebgaramond', label: 'EB Garamond', sample: 'Aa' },
  { id: 'marck', label: 'Marck Script', sample: 'Aa' },
];

export default function StationeryStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const { config, isLoading, updateConfig } = useCreation();
  const { focusedId, triggerFocus } = useStickerFocus();
  const [seals, setSeals] = useState<SealOption[]>(() => [...LEGACY_SEALS]);

  useEffect(() => {
    let cancelled = false;
    async function loadSeals() {
      try {
        const res = await fetch('/api/v1/assets?category=seal');
        if (!res.ok) return;
        const json = (await res.json()) as { assets?: IncomingSealAsset[] };
        if (!cancelled) {
          setSeals(mergeSealCatalog(json.assets));
        }
      } catch {
        // Offline or network failure: keep initialized legacy seal0-seal7 fallback
      }
    }
    void loadSeals();
    return () => {
      cancelled = true;
    };
  }, []);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const isWedding = config.occasion === 'wedding';

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('stationeryTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('stationerySub')}</p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1.15fr_0.85fr] lg:items-start">
        <div className={`space-y-6 ${focusedId ? 'collage-board--focusing' : ''}`}>
          {/* Paper style & tone pickers (classic letters only; wedding keeps its ivory butterfly card) */}
          {!isWedding && (
            <>
              {/* Paper style polaroid stickers (classic + 4 floral backgrounds) */}
              <div>
                <label className="font-label-sans block text-[11px] uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
                  {t('paperLabel')}
                </label>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {PAPER_STYLES.map((p, idx) => {
                    const active = (config.stationery.paperId ?? 'classic') === p.id;
                    const key = `paper-${p.id}`;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          triggerFocus(key);
                          updateConfig({ stationery: { ...config.stationery, paperId: p.id } });
                        }}
                        style={{
                          ['--sticker-rot' as string]: idx % 2 === 0 ? '-2deg' : '2deg',
                        }}
                        className={`sticker-base sticker-polaroid sticker-drop min-h-[78px] text-center cursor-pointer ${
                          active ? 'sticker-selected' : ''
                        } ${focusedId === key ? 'sticker-zooming' : ''}`}
                      >
                        <div
                          className="mx-auto mb-2 h-14 w-full rounded-[2px] border border-[var(--color-gold)]/45 bg-[#f1e6d6]"
                          style={{
                            backgroundImage:
                              p.id === 'ruled'
                                ? 'repeating-linear-gradient(transparent, transparent 6px, rgba(45,24,28,0.16) 7px)'
                                : undefined,
                            borderStyle: p.id === 'lace' ? 'dashed' : 'solid',
                          }}
                        />
                        <span className="font-label-sans text-xs font-medium">{t(p.labelKey)}</span>
                      </button>
                    );
                  })}

                  {LETTER_BACKGROUNDS.map((bg, idx) => {
                    const active = (config.stationery.paperId ?? 'classic') === bg.id;
                    const key = `paper-${bg.id}`;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          triggerFocus(key);
                          updateConfig({ stationery: { ...config.stationery, paperId: bg.id } });
                        }}
                        style={{
                          ['--sticker-rot' as string]: idx % 2 === 0 ? '2deg' : '-2deg',
                        }}
                        className={`sticker-base sticker-polaroid sticker-drop min-h-[118px] text-center cursor-pointer ${
                          active ? 'sticker-selected' : ''
                        } ${focusedId === key ? 'sticker-zooming' : ''}`}
                      >
                        <div className="mx-auto mb-2 aspect-[9/16] max-h-24 w-full overflow-hidden rounded-[2px] border border-[var(--color-gold)]/45 bg-[#3a0508]">
                          <img
                            src={bg.imageUrl}
                            alt={t(bg.labelKey)}
                            width={108}
                            height={192}
                            loading="lazy"
                            decoding="async"
                            className="h-full w-full object-cover object-center"
                          />
                        </div>
                        <span className="font-label-sans block text-xs font-medium leading-tight">
                          {t(bg.labelKey)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Paper color swatch stickers */}
              <div>
                <label className="font-label-sans block text-[11px] uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
                  {t('paperColorLabel')}
                </label>
                <div className="mt-2.5 flex flex-wrap gap-2.5">
                  {PAPER_COLORS.map((c, idx) => {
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
                        style={{ ['--sticker-rot' as string]: idx % 2 === 0 ? '-1.5deg' : '1.5deg' }}
                        className={`sticker-base sticker-scallop font-label-sans inline-flex min-h-[44px] items-center gap-2 px-3.5 py-2 text-xs cursor-pointer ${
                          active ? 'sticker-selected' : ''
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/25 shadow-inner"
                          style={{ backgroundColor: c.hex }}
                        />
                        {t(c.labelKey)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Envelope color swatch stickers */}
          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
              {t('envelopeColorLabel')}
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {ENVELOPE_COLORS.map((c, idx) => {
                const active =
                  (
                    config.stationery.envelopeColor ??
                    (isWedding ? DEFAULT_WEDDING_ENVELOPE_COLOR : '#1B2438')
                  ).toLowerCase() === c.hex.toLowerCase();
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
                    style={{ ['--sticker-rot' as string]: idx % 2 === 0 ? '1.5deg' : '-1.5deg' }}
                    className={`sticker-base sticker-scallop font-label-sans inline-flex min-h-[44px] items-center gap-2 px-3.5 py-2 text-xs cursor-pointer ${
                      active ? 'sticker-selected' : ''
                    }`}
                  >
                    <span className="h-4 w-4 rounded-full border border-white/40" style={{ backgroundColor: c.hex }} />
                    {t(c.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Wax seal medallions */}
          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
              {t('sealLabel')}
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {seals.map((seal) => {
                const active = (config.stationery.sealId ?? DEFAULT_SEAL_ID) === seal.id;
                return (
                  <button
                    key={seal.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={seal.name}
                    title={seal.name}
                    onClick={() =>
                      updateConfig({ stationery: { ...config.stationery, sealId: seal.id } })
                    }
                    className={`sticker-base flex h-13 w-13 items-center justify-center rounded-full p-1 cursor-pointer ${
                      active ? 'sticker-selected scale-105' : ''
                    }`}
                  >
                    <img
                      src={seal.url}
                      alt={seal.name}
                      className="h-full w-full object-contain"
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Font swatches */}
          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.2em] text-[var(--color-accent-gold)]">
              {t('fontLabel')}
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2.5">
              {(isWedding
                ? [
                    { id: 'classic-script', label: t('weddingFontClassicScript'), sample: 'Aa' },
                    ...FONTS,
                  ]
                : FONTS
              ).map((f, idx) => {
                const defaultFont = isWedding ? DEFAULT_WEDDING_FONT_ID : 'cormorant';
                const active = (config.stationery.fontId ?? defaultFont) === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      updateConfig({ stationery: { ...config.stationery, fontId: f.id } })
                    }
                    style={{ ['--sticker-rot' as string]: idx % 2 === 0 ? '-1deg' : '1deg' }}
                    className={`sticker-base sticker-cloud min-h-[44px] px-4 py-2 text-sm cursor-pointer ${
                      active ? 'sticker-selected' : ''
                    }`}
                  >
                    {f.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <aside className="collage-board min-w-0 p-5 lg:sticky lg:top-24 lg:max-h-[calc(100vh-7.5rem)] lg:overflow-y-auto">
          <p className="font-label-sans mb-3 text-center text-[11px] uppercase tracking-[0.24em] text-[var(--color-accent-gold)]">
            {t('livePreviewLabel')}
          </p>
          {isWedding ? (
            <WeddingInvitationLivePreview
              config={config}
              defaultScene="envelope"
              variant="sidebar"
            />
          ) : (
            <StationeryPreview
              config={config}
              sampleGreeting={t('sampleGreeting')}
              sampleBody={t('sampleBody')}
              sampleSignature={t('sampleSignature')}
            />
          )}
        </aside>
      </div>

      <WizardNavigation currentStep="stationery" />
    </div>
  );
}
