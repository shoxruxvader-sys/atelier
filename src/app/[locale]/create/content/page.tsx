'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { getPaperPalette } from '@/components/stationery/StationeryPreview';

export default function ContentStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  const palette = getPaperPalette(config.stationery.paperColor);

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('contentTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('contentSub')}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-2 md:items-start">
        <div className="sticker-base sticker-scallop space-y-4 p-5">
          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
              {t('letterTitleLabel')}
            </label>
            <input
              type="text"
              maxLength={160}
              value={config.content.title}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, title: e.target.value } })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
              {t('recipientLabel')}
            </label>
            <input
              type="text"
              maxLength={120}
              value={config.content.recipient}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, recipient: e.target.value } })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
              {t('bodyLabel')}
            </label>
            <textarea
              rows={7}
              maxLength={10000}
              value={config.content.body}
              placeholder={t('bodyPlaceholder')}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, body: e.target.value } })
              }
              className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm leading-relaxed text-[#2d181c]"
            />
          </div>

          <div>
            <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
              {t('signatureLabel')}
            </label>
            <input
              type="text"
              maxLength={120}
              value={config.content.signature}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, signature: e.target.value } })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>
        </div>

        {/* Ivory Ornate Arch Letter Sheet */}
        <div
          className="ornate-arch-sheet flex min-h-[360px] flex-col justify-between px-7 pb-8 pt-12"
          style={{ backgroundColor: palette.hex, color: palette.ink }}
        >
          <div>
            <svg
              viewBox="0 0 120 22"
              aria-hidden="true"
              className="pointer-events-none mx-auto mb-3 h-5 w-24 opacity-70"
            >
              <path
                d="M8 12 Q34 2 60 12 Q86 2 112 12"
                fill="none"
                stroke="#b79a62"
                strokeWidth="1.3"
              />
              <circle cx="60" cy="11" r="3" fill="#b79a62" />
            </svg>
            {config.content.recipient && (
              <p className="text-center text-sm italic" style={{ color: palette.muted }}>
                {config.content.recipient}
              </p>
            )}
            {config.content.title && (
              <h2 className="font-script-accent mt-1 text-center text-3xl">
                {config.content.title}
              </h2>
            )}
            <p className="mt-4 whitespace-pre-wrap text-base leading-relaxed">
              {config.content.body || t('bodyPlaceholder')}
            </p>
          </div>
          {config.content.signature && (
            <p className="font-script-accent mt-6 text-right text-2xl" style={{ color: palette.muted }}>
              — {config.content.signature}
            </p>
          )}
        </div>
      </div>

      <WizardNavigation currentStep="content" />
    </div>
  );
}
