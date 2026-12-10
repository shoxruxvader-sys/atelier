'use client';

import React, { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { SongPlayer } from '@/components/recipient/SongPlayer';

export default function MusicStepPage() {
  const t = useTranslations('wizard');
  const tPlayer = useTranslations('musicPlayer');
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
      const json = (await res.json()) as {
        mediaId?: string;
        error?: { message?: string };
        message?: string;
      };
      if (!res.ok || !json.mediaId) {
        throw new Error(json.error?.message || json.message || tPlayer('loadError'));
      }
      updateConfig({
        music: {
          ...config.music,
          type: 'uploaded',
          mediaId: json.mediaId,
          externalUrl: null,
          fileName: file.name,
        },
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : tPlayer('loadError'));
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveSong = () => {
    setUploadError(null);
    updateConfig({
      music: {
        type: 'none',
        mediaId: null,
        externalUrl: null,
        title: null,
        artist: null,
        fileName: null,
      },
    });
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
            onClick={handleRemoveSong}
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
                  ...config.music,
                  type: 'uploaded',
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
            {tPlayer('uploadSong')}
          </button>

          <button
            type="button"
            aria-pressed={config.music.type === 'external'}
            onClick={() =>
              updateConfig({
                music: {
                  ...config.music,
                  type: 'external',
                  mediaId: null,
                  externalUrl: config.music.externalUrl || '',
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
          <div className="space-y-4 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/35 p-4">
            <div>
              <label
                htmlFor="song-upload-input"
                className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]"
              >
                {t('musicUploadLabel')}
              </label>
              <input
                id="song-upload-input"
                type="file"
                accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,.mp3,.m4a"
                onChange={handleFileChange}
                disabled={uploading}
                className="mt-2 block w-full text-xs text-[var(--color-text-secondary)] file:mr-3 file:rounded-[var(--radius-control)] file:border file:border-[var(--color-border)] file:bg-[var(--color-surface)] file:px-3 file:py-1.5 file:text-xs file:font-medium cursor-pointer"
              />
              <p className="mt-2 text-xs text-[var(--color-text-secondary)]">
                {tPlayer('rightsNote')}
              </p>
            </div>

            {uploading && (
              <p className="text-xs text-[var(--color-text-secondary)]">{t('musicUploading')}</p>
            )}
            {uploadError && (
              <p role="alert" className="text-xs text-[var(--color-danger)]">
                {uploadError}
              </p>
            )}

            {/* Optional Song Title & Artist */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="song-title-input"
                  className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]"
                >
                  {tPlayer('songTitleLabel')}
                </label>
                <input
                  id="song-title-input"
                  type="text"
                  maxLength={120}
                  value={config.music.title ?? ''}
                  onChange={(e) =>
                    updateConfig({
                      music: { ...config.music, title: e.target.value || null },
                    })
                  }
                  placeholder={tPlayer('songTitlePlaceholder')}
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="song-artist-input"
                  className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]"
                >
                  {tPlayer('artistLabel')}
                </label>
                <input
                  id="song-artist-input"
                  type="text"
                  maxLength={120}
                  value={config.music.artist ?? ''}
                  onChange={(e) =>
                    updateConfig({
                      music: { ...config.music, artist: e.target.value || null },
                    })
                  }
                  placeholder={tPlayer('artistPlaceholder')}
                  className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-2 text-sm"
                />
              </div>
            </div>

            {config.music.mediaId && (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-[var(--color-success)]">{t('musicUploadedReady')}</p>
                  <button
                    type="button"
                    onClick={handleRemoveSong}
                    className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-3 py-1 text-xs text-[var(--color-danger)] cursor-pointer"
                  >
                    {tPlayer('removeSong')}
                  </button>
                </div>

                {/* Live shared SongPlayer card */}
                <SongPlayer music={config.music} allowFloating={false} />
              </div>
            )}
          </div>
        )}

        {config.music.type === 'external' && (
          <div>
            <label
              htmlFor="song-external-input"
              className="block text-xs uppercase tracking-wider text-[var(--color-text-secondary)]"
            >
              {t('musicExternal')}
            </label>
            <input
              id="song-external-input"
              type="url"
              value={config.music.externalUrl || ''}
              onChange={(e) =>
                updateConfig({
                  music: { ...config.music, type: 'external', externalUrl: e.target.value || null },
                })
              }
              placeholder="https://..."
              className="mt-1 w-full rounded-[var(--radius-control)] border border-[var(--color-border)] bg-transparent px-3 py-2 text-sm"
            />
          </div>
        )}
      </div>

      <WizardNavigation currentStep="music" />
    </div>
  );
}
