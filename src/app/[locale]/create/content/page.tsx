'use client';

import React from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

export default function ContentStepPage() {
  const t = useTranslations('wizard');
  const { config, isLoading, updateConfig } = useCreation();

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('contentTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('contentSub')}</p>

      <div className="mt-6 grid gap-6 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('letterTitleLabel')}
            </label>
            <input
              type="text"
              maxLength={160}
              value={config.content.title}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, title: e.target.value } })
              }
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('recipientLabel')}
            </label>
            <input
              type="text"
              maxLength={120}
              value={config.content.recipient}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, recipient: e.target.value } })
              }
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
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
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm leading-relaxed"
            />
          </div>

          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('signatureLabel')}
            </label>
            <input
              type="text"
              maxLength={120}
              value={config.content.signature}
              onChange={(e) =>
                updateConfig({ content: { ...config.content, signature: e.target.value } })
              }
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Live stationery preview */}
        <div
          className="flex flex-col justify-between rounded-[var(--radius-card)] border border-[var(--color-border)] p-6 shadow-inner"
          style={{ backgroundColor: config.stationery.paperColor || '#F4ECDD' }}
        >
          <div>
            {config.content.recipient && (
              <p className="text-sm italic text-[var(--color-accent-gold)]">
                {config.content.recipient}
              </p>
            )}
            {config.content.title && (
              <h2 className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold text-[#221D17]">
                {config.content.title}
              </h2>
            )}
            <p className="mt-4 whitespace-pre-wrap text-sm leading-relaxed text-[#221D17]">
              {config.content.body || t('bodyPlaceholder')}
            </p>
          </div>
          {config.content.signature && (
            <p className="mt-6 text-right text-sm italic text-[var(--color-accent-gold)]">
              — {config.content.signature}
            </p>
          )}
        </div>
      </div>

      <WizardNavigation currentStep="content" />
    </div>
  );
}
