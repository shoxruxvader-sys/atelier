'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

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

  return (
    <div>
      <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
        {t('contentTitle')}
      </h1>
      <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('contentSub')}</p>

      <div className="mt-6">
        <div className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6">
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
      </div>

      <WizardNavigation currentStep="content" />
    </div>
  );
}
