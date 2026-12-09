'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';

export default function MusicStepPage() {
  const t = useTranslations('wizard');
  const { creationId, config, isLoading, updateConfig } = useCreation();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">Loading…</p>;
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !creationId) return;
    setUploadError(null);
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch(`/api/v1/creations/${creationId}/media`, {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json()) as { mediaId?: string; message?: string };
      if (!res.ok || !json.mediaId) {
        throw new Error(json.message || 'Audio upload failed');
      }
      updateConfig({
        music: {
          type: 'uploaded',
          mediaId: json.mediaId,
          externalUrl: null,
        },
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <h1 className="font-[family-name:var(--font-display)] text-3xl font-semibold">
        {t('musicTitle')}
      </h1>
      <p className="mt-1 text-sm text-[var(--color-text-secondary)]">{t('musicSub')}</p>

      <div className="mt-6 space-y-5">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            aria-pressed={config.music.type === 'none'}
            onClick={() =>
              updateConfig({ music: { type: 'none', mediaId: null, externalUrl: null } })
            }
            className={`rounded-[var(--radius-control)] border px-4 py-2 text-sm cursor-pointer ${
              config.music.type === 'none'
                ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                : 'border-[var(--color-border)]'
            }`}
          >
            {t('musicNone')}
          </button>

          <button
            type="button"
            aria-pressed={config.music.type === 'uploaded'}
            onClick={() =>
              updateConfig({
                music: {
                  type: 'uploaded',
                  mediaId: config.music.mediaId,
                  externalUrl: null,
                },
              })
            }
            className={`rounded-[var(--radius-control)] border px-4 py-2 text-sm cursor-pointer ${
              config.music.type === 'uploaded'
                ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                : 'border-[var(--color-border)]'
            }`}
          >
            {t('musicUploadTab')}
          </button>

          <button
            type="button"
            aria-pressed={config.music.type === 'external'}
            onClick={() =>
              updateConfig({
                music: {
                  type: 'external',
                  mediaId: null,
                  externalUrl: config.music.externalUrl || 'https://open.spotify.com/',
                },
              })
            }
            className={`rounded-[var(--radius-control)] border px-4 py-2 text-sm cursor-pointer ${
              config.music.type === 'external'
                ? 'border-[var(--color-accent)] bg-[var(--color-surface-muted)]'
                : 'border-[var(--color-border)]'
            }`}
          >
            {t('musicExternal')}
          </button>
        </div>

        {config.music.type === 'uploaded' && (
          <div className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4 space-y-3">
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('musicUploadLabel')}
            </label>
            <input
              type="file"
              accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav"
              onChange={handleFileChange}
              disabled={uploading}
              className="block w-full text-xs text-[var(--color-text-secondary)] file:mr-3 file:rounded-[var(--radius-control)] file:border file:border-[var(--color-border)] file:bg-[var(--color-surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium cursor-pointer"
            />
            {uploading && (
              <p className="text-xs text-[var(--color-text-secondary)]">{t('musicUploading')}</p>
            )}
            {uploadError && <p className="text-xs text-[var(--color-danger)]">{uploadError}</p>}
            {config.music.mediaId && (
              <div className="pt-2 space-y-2">
                <p className="text-xs text-[var(--color-success)]">{t('musicUploadedReady')}</p>
                <audio
                  controls
                  preload="metadata"
                  src={`/api/v1/media/${config.music.mediaId}`}
                  className="w-full"
                />
              </div>
            )}
          </div>
        )}

        {config.music.type === 'external' && (
          <div>
            <label className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]">
              {t('musicExternal')}
            </label>
            <input
              type="url"
              value={config.music.externalUrl || ''}
              onChange={(e) =>
                updateConfig({
                  music: { ...config.music, type: 'external', externalUrl: e.target.value || null },
                })
              }
              placeholder="https://open.spotify.com/track/..."
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>
        )}
      </div>

      <WizardNavigation currentStep="music" />
    </div>
  );
}
