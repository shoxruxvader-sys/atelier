'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useCreation } from '@/features/creation/CreationProvider';
import { WizardNavigation } from '@/components/creation/WizardChrome';
import { PaperAudioUploadProgress } from '@/components/creation/PaperAudioUploadProgress';
import { SongPlayer } from '@/components/recipient/SongPlayer';
import {
  clampMonotonicProgress,
  FOLD_OUT_MS,
  MIN_UPLOAD_ANIMATION_MS,
  SUCCESS_HOLD_MS,
  uploadAudioWithProgress,
  type AudioUploadStatus,
} from '@/lib/audio/upload-progress';
import { isSafeHttpsUrl } from '@/lib/validation/creation';

export default function MusicStepPage() {
  const t = useTranslations('wizard');
  const tPlayer = useTranslations('musicPlayer');
  const tStatus = useTranslations('status');
  const { creationId, config, isLoading, updateConfig } = useCreation();
  const [uploadStatus, setUploadStatus] = useState<AudioUploadStatus>('idle');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadFileName, setUploadFileName] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [foldingOut, setFoldingOut] = useState(false);
  const [externalInput, setExternalInput] = useState('');
  const [externalError, setExternalError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const rafRef = useRef<number | null>(null);
  const timersRef = useRef<number[]>([]);
  const lastFileRef = useRef<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const clearScheduledWork = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      clearScheduledWork();
    };
  }, [clearScheduledWork]);

  useEffect(() => {
    setExternalInput(config?.music.externalUrl ?? '');
    setExternalError(null);
  }, [config?.music.externalUrl, config?.music.type]);

  const startUpload = useCallback(
    async (file: File) => {
      if (!creationId || !config) return;
      abortRef.current?.abort();
      clearScheduledWork();

      const controller = new AbortController();
      abortRef.current = controller;
      lastFileRef.current = file;

      setUploadError(null);
      setFoldingOut(false);
      setUploadFileName(file.name);
      setUploadProgress(0);
      setUploadStatus('uploading');

      const startedAt = performance.now();
      let realProgress = 0;
      let displayProgress = 0;
      let transferDone = false;
      let serverDone = false;
      let resolvedMediaId: string | null = null;
      let finishTriggered = false;

      const finishToSuccess = () => {
        if (finishTriggered || controller.signal.aborted) return;
        finishTriggered = true;
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        displayProgress = 100;
        setUploadProgress(100);
        setUploadStatus('success');

        const holdTimer = window.setTimeout(() => {
          if (controller.signal.aborted) return;
          setFoldingOut(true);
          const foldTimer = window.setTimeout(() => {
            if (controller.signal.aborted) return;
            if (resolvedMediaId) {
              updateConfig({
                music: {
                  ...config.music,
                  type: 'uploaded',
                  mediaId: resolvedMediaId,
                  externalUrl: null,
                  fileName: file.name,
                },
              });
            }
            setUploadStatus('idle');
            setFoldingOut(false);
            setUploadProgress(0);
          }, FOLD_OUT_MS);
          timersRef.current.push(foldTimer);
        }, SUCCESS_HOLD_MS);
        timersRef.current.push(holdTimer);
      };

      const tick = () => {
        if (controller.signal.aborted) return;
        const elapsed = performance.now() - startedAt;
        const minTimePct = Math.min(99, (elapsed / MIN_UPLOAD_ANIMATION_MS) * 99);

        // Smoothly advance toward real progress, capped by min-duration pacing for fast uploads
        const target = serverDone
          ? minTimePct
          : Math.min(realProgress, Math.max(minTimePct, realProgress * 0.92));

        // Never go backwards and never show 100% before server confirms
        const step = Math.max(displayProgress, displayProgress + (target - displayProgress) * 0.22);
        displayProgress = clampMonotonicProgress(displayProgress, step, false);
        setUploadProgress(displayProgress);

        if (transferDone && !serverDone && displayProgress >= 98.5) {
          displayProgress = 99;
          setUploadProgress(99);
          setUploadStatus('processing');
        }

        if (serverDone && elapsed >= MIN_UPLOAD_ANIMATION_MS && displayProgress >= 98) {
          finishToSuccess();
          return;
        }

        rafRef.current = window.requestAnimationFrame(tick);
      };

      rafRef.current = window.requestAnimationFrame(tick);

      try {
        const result = await uploadAudioWithProgress({
          url: `/api/v1/creations/${creationId}/media`,
          file,
          signal: controller.signal,
          onProgress: (pct) => {
            realProgress = clampMonotonicProgress(realProgress, pct, false);
          },
          onTransferComplete: () => {
            transferDone = true;
            realProgress = 99;
            if (!serverDone && performance.now() - startedAt >= MIN_UPLOAD_ANIMATION_MS * 0.75) {
              setUploadStatus('processing');
            }
          },
        });

        if (controller.signal.aborted) return;
        resolvedMediaId = result.mediaId;
        serverDone = true;
        realProgress = 99;
      } catch (err) {
        if (rafRef.current !== null) {
          window.cancelAnimationFrame(rafRef.current);
          rafRef.current = null;
        }
        if (controller.signal.aborted || (err instanceof Error && err.name === 'AbortError')) {
          return;
        }
        setUploadStatus('error');
        setUploadError(err instanceof Error ? err.message : tPlayer('loadError'));
      }
    },
    [clearScheduledWork, config, creationId, tPlayer, updateConfig],
  );

  const handleCancelUpload = useCallback(() => {
    abortRef.current?.abort();
    clearScheduledWork();
    setUploadStatus('cancelled');
    setFoldingOut(true);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    const timer = window.setTimeout(() => {
      setUploadStatus('idle');
      setFoldingOut(false);
      setUploadProgress(0);
    }, FOLD_OUT_MS);
    timersRef.current.push(timer);
  }, [clearScheduledWork]);

  const handleRetryUpload = useCallback(() => {
    if (lastFileRef.current) {
      void startUpload(lastFileRef.current);
    }
  }, [startUpload]);

  if (isLoading || !config) {
    return <p className="text-sm text-[var(--color-text-secondary)]">{tStatus('loading')}</p>;
  }

  const uploading = uploadStatus === 'uploading' || uploadStatus === 'processing' || uploadStatus === 'success';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !creationId) return;
    void startUpload(file);
  };

  const handleRemoveSong = () => {
    abortRef.current?.abort();
    clearScheduledWork();
    setUploadStatus('idle');
    setUploadProgress(0);
    setUploadError(null);
    setFoldingOut(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-script-accent text-4xl text-[var(--color-text-primary)] sm:text-5xl">
            {t('musicTitle')}
          </h1>
          <p className="mt-1.5 text-sm text-[var(--color-text-secondary)]">{t('musicSub')}</p>
        </div>

        {/* Decorative Spinning Vinyl Record Sticker */}
        <div
          aria-hidden="true"
          className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full shadow-lg ring-2 ring-[var(--color-gold)]/60"
        >
          <div
            className="atelier-vinyl-idle absolute inset-0 rounded-full"
            style={{
              background:
                'repeating-radial-gradient(circle at center, #181416 0px, #181416 2px, #2c2327 3px, #151113 5px)',
            }}
          >
            <div className="absolute inset-[31%] flex items-center justify-center rounded-full border border-[#b79a62] bg-[#6f7a3a]">
              <svg width="14" height="14" viewBox="0 0 20 20" fill="#fbf6ee">
                <path d="M6 4.5L16 10L6 15.5V4.5Z" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-5">
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            aria-pressed={config.music.type === 'none'}
            onClick={handleRemoveSong}
            style={{ ['--sticker-rot' as string]: '-1.5deg' }}
            className={`sticker-base sticker-scallop font-label-sans min-h-[44px] px-4 py-2 text-xs uppercase tracking-wider cursor-pointer ${
              config.music.type === 'none' ? 'sticker-selected' : ''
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
            style={{ ['--sticker-rot' as string]: '1.2deg' }}
            className={`sticker-base sticker-scallop font-label-sans min-h-[44px] px-4 py-2 text-xs uppercase tracking-wider cursor-pointer ${
              config.music.type === 'uploaded' ? 'sticker-selected' : ''
            }`}
          >
            {tPlayer('uploadSong')}
          </button>

          <button
            type="button"
            aria-pressed={config.music.type === 'external'}
            onClick={() => {
              setExternalError(null);
              updateConfig({
                music: {
                  ...config.music,
                  type: 'external',
                  mediaId: null,
                  externalUrl:
                    config.music.externalUrl && isSafeHttpsUrl(config.music.externalUrl)
                      ? config.music.externalUrl
                      : null,
                },
              });
            }}
            style={{ ['--sticker-rot' as string]: '-1deg' }}
            className={`sticker-base sticker-scallop font-label-sans min-h-[44px] px-4 py-2 text-xs uppercase tracking-wider cursor-pointer ${
              config.music.type === 'external' ? 'sticker-selected' : ''
            }`}
          >
            {t('musicExternal')}
          </button>
        </div>

        {config.music.type === 'uploaded' && (
          <div className="sticker-base sticker-cloud space-y-4 p-5">
            <div>
              <label
                htmlFor="song-upload-input"
                className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]"
              >
                {t('musicUploadLabel')}
              </label>
              <input
                ref={fileInputRef}
                id="song-upload-input"
                type="file"
                accept="audio/mpeg,audio/mp3,audio/mp4,audio/x-m4a,audio/aac,audio/ogg,audio/wav,audio/x-wav,.mp3,.m4a,.aac,.ogg,.wav"
                onChange={handleFileChange}
                disabled={uploading}
                className="mt-2 block w-full text-xs text-[#5c4347] file:mr-3 file:min-h-[44px] file:rounded-[var(--radius-pill)] file:border file:border-[#b79a62] file:bg-[#f1e6d6] file:px-4 file:py-2 file:text-xs file:font-medium file:text-[#2d181c] cursor-pointer"
              />
              <p className="mt-2 text-xs text-[#5c4347]">{tPlayer('rightsNote')}</p>
            </div>

            {uploadStatus !== 'idle' && (
              <PaperAudioUploadProgress
                status={uploadStatus}
                progress={uploadProgress}
                fileName={uploadFileName}
                errorMessage={uploadError}
                foldingOut={foldingOut}
                cancelLabel={t('musicCancelUpload')}
                retryLabel={t('musicTryAgain')}
                onCancel={handleCancelUpload}
                onRetry={handleRetryUpload}
              />
            )}

            {/* Optional Song Title & Artist */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="song-title-input"
                  className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]"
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
                  className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
                />
              </div>
              <div>
                <label
                  htmlFor="song-artist-input"
                  className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]"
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
                  className="mt-1 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
                />
              </div>
            </div>

            {config.music.mediaId ? (
              <div className="space-y-3 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#465824]">{t('musicUploadedReady')}</p>
                  <button
                    type="button"
                    onClick={handleRemoveSong}
                    className="font-label-sans min-h-[44px] rounded-[var(--radius-pill)] border border-[#8b1e32]/40 px-3.5 py-1.5 text-xs text-[#8b1e32] cursor-pointer"
                  >
                    {tPlayer('removeSong')}
                  </button>
                </div>

                {/* Live shared SongPlayer card (recipient always presses Play) */}
                <SongPlayer music={config.music} allowFloating={false} />
              </div>
            ) : (
              <div className="pt-2">
                <section
                  aria-label={tPlayer('cardLabel')}
                  className="mx-auto w-full max-w-[380px] rounded-[24px] border-2 border-[#f1e6d6]/75 bg-[#5a0f1f] px-6 py-7 text-center text-[#f1e6d6] shadow-[0_16px_40px_rgba(32,4,12,0.36)]"
                >
                  <div
                    aria-hidden="true"
                    className="relative mx-auto flex h-[128px] w-[128px] items-center justify-center rounded-full shadow-lg ring-2 ring-[#b79a62]/55"
                  >
                    <div
                      className="atelier-vinyl-idle absolute inset-0 rounded-full"
                      style={{
                        background:
                          'repeating-radial-gradient(circle at center, #181416 0px, #181416 2px, #2a2125 3px, #141012 5px)',
                      }}
                    >
                      <div className="absolute inset-[31%] flex items-center justify-center rounded-full border border-[#b79a62] bg-[#6f7a3a]">
                        <div className="h-[14px] w-[14px] rounded-full bg-[#181416] ring-2 ring-[#f1e6d6]/65" />
                      </div>
                    </div>
                  </div>
                  <h3 className="mt-4 font-[family-name:var(--font-display)] text-xl font-semibold text-[#f1e6d6]">
                    {config.music.title?.trim() || tPlayer('defaultTitle')}
                  </h3>
                  {config.music.artist?.trim() && (
                    <p className="mt-1 text-xs italic text-[#d9be86]">{config.music.artist}</p>
                  )}
                  <div aria-hidden="true" className="mt-4 flex h-[22px] items-end justify-center gap-[4px]">
                    {Array.from({ length: 18 }).map((_, idx) => (
                      <span key={idx} className="h-[6px] w-[3px] rounded-full bg-[#d9be86]/70" />
                    ))}
                  </div>
                  <div className="mt-4 flex items-center gap-3 text-[11px] text-[#f1e6d6]/70">
                    <span>0:00</span>
                    <div className="h-[3px] flex-1 rounded-full bg-[#f1e6d6]/20" />
                    <span>0:00</span>
                  </div>
                  <label
                    htmlFor="song-upload-input"
                    className="mt-4 inline-flex h-[52px] w-[52px] items-center justify-center rounded-full bg-[#c9a96e] text-[#1b2438] shadow-md hover:brightness-105 cursor-pointer"
                    title={tPlayer('uploadSong')}
                  >
                    <svg width="20" height="20" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                      <path d="M5 3.5L16.5 10L5 16.5V3.5Z" />
                    </svg>
                  </label>
                  <p className="mt-2 text-xs text-[#f1e6d6]/75">{tPlayer('tapToPlay')}</p>
                </section>
              </div>
            )}
          </div>
        )}

        {config.music.type === 'external' && (
          <div className="sticker-base sticker-cloud space-y-2 p-5">
            <label
              htmlFor="song-external-input"
              className="font-label-sans block text-[11px] uppercase tracking-[0.18em] text-[#5c4347]"
            >
              {t('musicExternal')}
            </label>
            <input
              id="song-external-input"
              type="url"
              value={externalInput}
              onChange={(e) => {
                const rawVal = e.target.value;
                setExternalInput(rawVal);
                const trimmed = rawVal.trim();
                if (!trimmed) {
                  setExternalError(null);
                  updateConfig({
                    music: { ...config.music, type: 'external', mediaId: null, externalUrl: null },
                  });
                  return;
                }
                if (!isSafeHttpsUrl(trimmed)) {
                  setExternalError(t('musicExternalHttpsError'));
                  return;
                }
                setExternalError(null);
                updateConfig({
                  music: { ...config.music, type: 'external', mediaId: null, externalUrl: trimmed },
                });
              }}
              placeholder={t('musicExternalPlaceholder')}
              className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-control)] border border-[#b79a62]/50 bg-[#fffdf9] px-3 py-2 text-sm text-[#2d181c]"
            />
            {externalError && (
              <p role="alert" className="text-xs text-[#8b1e32]">
                {externalError}
              </p>
            )}
          </div>
        )}
      </div>

      <WizardNavigation currentStep="music" />
    </div>
  );
}
