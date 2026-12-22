'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { getPaperPalette } from '@/components/stationery/StationeryPreview';

const CONTENT_LIMITS = {
  title: 60,
  recipient: 40,
  body: 1200,
  signature: 40,
} as const;

export default function ContentStepPage() {
  const t = useTranslations('wizard');
  const tStatus = useTranslations('status');
  const { config, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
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
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('letterTitleLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.title.length} / {CONTENT_LIMITS.title}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.title}
              value={config.content.title}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    title: e.target.value.slice(0, CONTENT_LIMITS.title),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('recipientLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.recipient.length} / {CONTENT_LIMITS.recipient}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.recipient}
              value={config.content.recipient}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    recipient: e.target.value.slice(0, CONTENT_LIMITS.recipient),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('bodyLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.body.length} / {CONTENT_LIMITS.body}
              </span>
            </div>
            <textarea
              rows={7}
              maxLength={CONTENT_LIMITS.body}
              value={config.content.body}
              placeholder={t('bodyPlaceholder')}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    body: e.target.value.slice(0, CONTENT_LIMITS.body),
                  },
                })
              }
              className="mt-1.5 w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm leading-relaxed text-[#2d181c]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]">
                {t('signatureLabel')}
              </label>
              <span className="font-label-sans text-[11px] tabular-nums text-[#5c4347]">
                {config.content.signature.length} / {CONTENT_LIMITS.signature}
              </span>
            </div>
            <input
              type="text"
              maxLength={CONTENT_LIMITS.signature}
              value={config.content.signature}
              onChange={(e) =>
                updateConfig({
                  content: {
                    ...config.content,
                    signature: e.target.value.slice(0, CONTENT_LIMITS.signature),
                  },
                })
              }
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
          </div>
        </div>

        {/* Ivory Ornate Arch Letter Sheet */}
        <div
          className="ornate-arch-sheet flex min-h-[360px] max-h-[520px] min-w-0 flex-col justify-between overflow-hidden px-7 pb-8 pt-12"
          style={{ backgroundColor: palette.hex, color: palette.ink }}
        >
          <div className="min-w-0 overflow-y-auto pr-1">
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
              <p className="break-words [overflow-wrap:anywhere] text-center text-sm italic" style={{ color: palette.muted }}>
                {config.content.recipient}
              </p>
            )}
            {config.content.title && (
              <h2 className="font-script-accent mt-1 break-words [overflow-wrap:anywhere] text-center text-3xl">
                {config.content.title}
              </h2>
            )}
            <p className="mt-4 whitespace-pre-wrap break-words [overflow-wrap:anywhere] text-base leading-relaxed">
              {config.content.body || t('bodyPlaceholder')}
            </p>
          </div>
          {config.content.signature && (
            <p className="font-script-accent mt-4 break-words [overflow-wrap:anywhere] text-right text-2xl" style={{ color: palette.muted }}>
              — {config.content.signature}
            </p>
          )}
        </div>
      </div>

      <WizardNavigation currentStep="content" />
    </div>
  );
}
