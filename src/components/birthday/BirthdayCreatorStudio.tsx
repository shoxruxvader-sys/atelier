'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, useSearchParams } from 'next/navigation';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  BIRTHDAY_MAX_PHOTOS,
  BIRTHDAY_MAX_TRACKS,
  BIRTHDAY_MIN_PHOTOS,
  BIRTHDAY_MUSIC_TRACKS,
  getBirthdayTrackById,
  type BirthdayPlayerStyle,
} from '@/lib/validation/birthday';
import {
  PhotoProcessError,
  processBirthdayPhotoFile,
} from '@/lib/birthday/image-processor';
import { BirthdayTopBar } from '@/components/birthday/BirthdayTopBar';
import { BirthdayPhotoStoryRecipient } from '@/components/birthday/BirthdayPhotoStoryRecipient';
import type { BirthdayStoryPhoto } from '@/components/birthday/BirthdayStoryPrimitives';

interface BirthdayLetterState {
  id: string;
  creationId: string | null;
  recipientName: string;
  senderName: string;
  birthdayDate: string | null;
  wishText: string;
  musicTrackId: string | null;
  musicTrackIds: string[];
  playerStyle: BirthdayPlayerStyle;
  locale: 'en' | 'uz' | 'ru';
  shareToken: string | null;
  hasPassword: boolean;
  status: 'draft' | 'published' | 'unpublished';
  updatedAt: string;
}

interface ReplyItem {
  id: string;
  senderLabel: string | null;
  message: string;
  createdAt: string;
}

interface UploadingItem {
  tempId: string;
  name: string;
  progress: number;
  error: string | null;
}

const ACTIVE_BIRTHDAY_ID_KEY = 'atelier_active_birthday_id';

function uploadPhotoWithProgress(
  letterId: string,
  formData: FormData,
  onProgress: (pct: number) => void,
): Promise<{ photo: BirthdayStoryPhoto }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/v1/birthday/letters/${encodeURIComponent(letterId)}/photos`);

    xhr.upload.addEventListener('progress', (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(95, Math.round((event.loaded / event.total) * 95)));
      }
    });

    xhr.addEventListener('load', () => {
      try {
        const json = JSON.parse(xhr.responseText || '{}');
        if (xhr.status >= 200 && xhr.status < 300 && json.photo) {
          onProgress(100);
          resolve(json as { photo: BirthdayStoryPhoto });
        } else {
          reject(new Error(json?.error?.message || `HTTP ${xhr.status}`));
        }
      } catch {
        reject(new Error(`HTTP ${xhr.status}`));
      }
    });

    xhr.addEventListener('error', () => reject(new Error('Network error')));
    xhr.send(formData);
  });
}

export function BirthdayCreatorStudio() {
  const t = useTranslations('birthday');
  const tStatus = useTranslations('status');
  const locale = useLocale() as AppLocale;
  const searchParams = useSearchParams();
  const router = useRouter();

  const recipientId = useId();
  const senderId = useId();
  const dateId = useId();
  const wishId = useId();
  const fileInputId = useId();
  const passcodeId = useId();

  const [letter, setLetter] = useState<BirthdayLetterState | null>(null);
  const [photos, setPhotos] = useState<BirthdayStoryPhoto[]>([]);
  const [replies, setReplies] = useState<ReplyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [uploads, setUploads] = useState<UploadingItem[]>([]);
  const [photoBannerError, setPhotoBannerError] = useState<string | null>(null);
  const [dragPhotoId, setDragPhotoId] = useState<string | null>(null);

  const [previewOpen, setPreviewOpen] = useState(false);
  const [protectEnabled, setProtectEnabled] = useState(false);
  const [passwordInput, setPasswordInput] = useState('');
  const [publishBusy, setPublishBusy] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  // Sample music preview inside studio
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const sampleAudioRef = useRef<HTMLAudioElement | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const metaTimersRef = useRef<Record<string, number>>({});

  const queryLetterId = searchParams.get('letterId') || searchParams.get('draftId');

  useEffect(() => {
    let cancelled = false;

    async function init() {
      setLoading(true);
      setLoadError(null);

      const candidateId =
        queryLetterId ||
        (typeof window !== 'undefined' ? sessionStorage.getItem(ACTIVE_BIRTHDAY_ID_KEY) : null);

      if (candidateId) {
        try {
          const res = await fetch(`/api/v1/birthday/letters/${encodeURIComponent(candidateId)}`);
          if (res.ok) {
            const json = await res.json();
            if (!cancelled && json.letter) {
              if (!queryLetterId && json.letter.status === 'published') {
                // Start fresh draft if no explicit ID requested and stored session draft was published
              } else {
                const resolvedTracks: string[] = Array.isArray(json.letter.musicTrackIds)
                  ? json.letter.musicTrackIds
                  : json.letter.musicTrackId
                    ? [json.letter.musicTrackId]
                    : [];
                const resolvedStyle: BirthdayPlayerStyle =
                  json.letter.playerStyle === 'cassette' ? 'cassette' : 'floral';
                setLetter({
                  ...json.letter,
                  musicTrackIds: resolvedTracks,
                  playerStyle: resolvedStyle,
                });
                setPhotos(json.photos ?? []);
                setReplies(json.replies ?? []);
                setProtectEnabled(Boolean(json.letter.hasPassword));
                sessionStorage.setItem(ACTIVE_BIRTHDAY_ID_KEY, json.letter.id);
                setLoading(false);
                return;
              }
            }
          }
        } catch {
          // fall through to fresh draft
        }
      }

      try {
        const res = await fetch('/api/v1/birthday/letters', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ locale }),
        });
        if (!res.ok) throw new Error('Failed to create birthday studio draft');
        const json = await res.json();
        if (!cancelled) {
          const resolvedTracks: string[] = Array.isArray(json.letter.musicTrackIds)
            ? json.letter.musicTrackIds
            : json.letter.musicTrackId
              ? [json.letter.musicTrackId]
              : [];
          const resolvedStyle: BirthdayPlayerStyle =
            json.letter.playerStyle === 'cassette' ? 'cassette' : 'floral';
          setLetter({
            ...json.letter,
            musicTrackIds: resolvedTracks,
            playerStyle: resolvedStyle,
          });
          setPhotos(json.photos ?? []);
          setReplies(json.replies ?? []);
          setProtectEnabled(Boolean(json.letter.hasPassword));
          sessionStorage.setItem(ACTIVE_BIRTHDAY_ID_KEY, json.letter.id);
        }
      } catch {
        if (!cancelled) setLoadError(tStatus('error'));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void init();
    return () => {
      cancelled = true;
    };
  }, [locale, queryLetterId, tStatus]);

  useEffect(() => {
    return () => {
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      Object.values(metaTimersRef.current).forEach((id) => window.clearTimeout(id));
      sampleAudioRef.current?.pause();
    };
  }, []);

  const persistLetterPatch = useCallback(
    async (letterId: string, patch: Partial<BirthdayLetterState>) => {
      try {
        await fetch(`/api/v1/birthday/letters/${encodeURIComponent(letterId)}`, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientName: patch.recipientName,
            senderName: patch.senderName,
            birthdayDate: patch.birthdayDate,
            wishText: patch.wishText,
            musicTrackId: patch.musicTrackId,
            musicTrackIds: patch.musicTrackIds,
            playerStyle: patch.playerStyle,
            locale: patch.locale,
          }),
        });
      } catch {
        // non-blocking autosave
      }
    },
    [],
  );

  const patchField = <K extends keyof BirthdayLetterState>(
    key: K,
    value: BirthdayLetterState[K],
  ) => {
    setLetter((prev) => {
      if (!prev) return prev;
      const next = { ...prev, [key]: value };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void persistLetterPatch(next.id, {
          recipientName: next.recipientName,
          senderName: next.senderName,
          birthdayDate: next.birthdayDate,
          wishText: next.wishText,
          musicTrackId: next.musicTrackId,
          musicTrackIds: next.musicTrackIds,
          playerStyle: next.playerStyle,
          locale: next.locale,
        });
      }, 450);
      return next;
    });
    setPublishError(null);
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || !letter) return;
    setPhotoBannerError(null);
    setPublishError(null);

    const files = Array.from(fileList);
    const remainingSlots = BIRTHDAY_MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0 || files.length > remainingSlots) {
      setPhotoBannerError(t('photoCountTooMany'));
      if (remainingSlots <= 0) return;
    }

    const toProcess = files.slice(0, Math.max(0, remainingSlots));

    for (const file of toProcess) {
      const tempId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setUploads((prev) => [
        ...prev,
        { tempId, name: file.name, progress: 8, error: null },
      ]);

      try {
        const processed = await processBirthdayPhotoFile(file);
        setUploads((prev) =>
          prev.map((u) => (u.tempId === tempId ? { ...u, progress: 30 } : u)),
        );

        const fd = new FormData();
        fd.append('file', processed.blob, processed.fileName);
        fd.append('width', String(processed.width));
        fd.append('height', String(processed.height));
        fd.append('caption', '');

        const result = await uploadPhotoWithProgress(letter.id, fd, (pct) => {
          setUploads((prev) =>
            prev.map((u) => (u.tempId === tempId ? { ...u, progress: Math.max(30, pct) } : u)),
          );
        });

        setPhotos((prev) => [...prev, result.photo]);
        setUploads((prev) => prev.filter((u) => u.tempId !== tempId));
      } catch (err) {
        let message = t('photoUploadFailed', { name: file.name });
        if (err instanceof PhotoProcessError) {
          if (err.code === 'FILE_TOO_LARGE') {
            message = t('photoRejectedTooLarge', { name: file.name });
          } else if (err.code === 'UNSUPPORTED_TYPE') {
            message = t('photoRejectedUnsupported', { name: file.name });
          } else if (err.code === 'HEIC_UNSUPPORTED') {
            message = t('photoRejectedHeic', { name: file.name });
          } else if (err.code === 'TOO_LARGE_AFTER_COMPRESS') {
            message = t('photoRejectedCompress', { name: file.name });
          }
        }
        setUploads((prev) =>
          prev.map((u) => (u.tempId === tempId ? { ...u, error: message } : u)),
        );
      }
    }
  };

  const handlePhotoMetaChange = (
    photoId: string,
    field: 'caption' | 'photoDate',
    value: string,
  ) => {
    if (!letter) return;
    setPhotos((prev) =>
      prev.map((p) =>
        p.id === photoId
          ? { ...p, [field]: field === 'photoDate' ? value || null : value }
          : p,
      ),
    );

    const timerKey = `${photoId}:${field}`;
    if (metaTimersRef.current[timerKey]) {
      window.clearTimeout(metaTimersRef.current[timerKey]);
    }
    metaTimersRef.current[timerKey] = window.setTimeout(() => {
      void fetch(
        `/api/v1/birthday/letters/${encodeURIComponent(letter.id)}/photos/${encodeURIComponent(photoId)}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            field === 'caption' ? { caption: value } : { photoDate: value || null },
          ),
        },
      );
    }, 450);
  };

  const commitReorder = async (nextList: BirthdayStoryPhoto[]) => {
    if (!letter) return;
    const reindexed = nextList.map((p, idx) => ({ ...p, orderIndex: idx }));
    setPhotos(reindexed);
    try {
      await fetch(`/api/v1/birthday/letters/${encodeURIComponent(letter.id)}/photos/reorder`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photoIds: reindexed.map((p) => p.id) }),
      });
    } catch {
      // keep optimistic order; next refresh reconciles
    }
  };

  const movePhoto = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const next = [...photos];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    void commitReorder(next);
  };

  const handleDropOnPhoto = (targetPhotoId: string) => {
    if (!dragPhotoId || dragPhotoId === targetPhotoId) return;
    const fromIdx = photos.findIndex((p) => p.id === dragPhotoId);
    const toIdx = photos.findIndex((p) => p.id === targetPhotoId);
    if (fromIdx < 0 || toIdx < 0) return;
    const next = [...photos];
    const [moved] = next.splice(fromIdx, 1);
    next.splice(toIdx, 0, moved);
    setDragPhotoId(null);
    void commitReorder(next);
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!letter) return;
    setPhotoBannerError(null);
    const prevPhotos = photos;
    const remaining = photos
      .filter((p) => p.id !== photoId)
      .map((p, idx) => ({ ...p, orderIndex: idx }));
    setPhotos(remaining);

    try {
      const res = await fetch(
        `/api/v1/birthday/letters/${encodeURIComponent(letter.id)}/photos/${encodeURIComponent(photoId)}`,
        { method: 'DELETE' },
      );
      if (!res.ok) setPhotos(prevPhotos);
    } catch {
      setPhotos(prevPhotos);
    }
  };

  const updatePlaylist = (nextTrackIds: string[]) => {
    const clean = [...new Set(nextTrackIds)].slice(0, BIRTHDAY_MAX_TRACKS);
    setLetter((prev) => {
      if (!prev) return prev;
      const next: BirthdayLetterState = {
        ...prev,
        musicTrackId: clean[0] ?? null,
        musicTrackIds: clean,
      };
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        void persistLetterPatch(next.id, {
          recipientName: next.recipientName,
          senderName: next.senderName,
          birthdayDate: next.birthdayDate,
          wishText: next.wishText,
          musicTrackId: next.musicTrackId,
          musicTrackIds: next.musicTrackIds,
          playerStyle: next.playerStyle,
          locale: next.locale,
        });
      }, 300);
      return next;
    });
  };

  const togglePlaylistTrack = (trackId: string) => {
    if (!letter) return;
    const exists = letter.musicTrackIds.includes(trackId);
    if (exists) {
      updatePlaylist(letter.musicTrackIds.filter((id) => id !== trackId));
    } else if (letter.musicTrackIds.length < BIRTHDAY_MAX_TRACKS) {
      updatePlaylist([...letter.musicTrackIds, trackId]);
    }
  };

  const movePlaylistTrack = (trackId: string, delta: -1 | 1) => {
    if (!letter) return;
    const idx = letter.musicTrackIds.indexOf(trackId);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= letter.musicTrackIds.length) return;
    const next = [...letter.musicTrackIds];
    const [moved] = next.splice(idx, 1);
    next.splice(target, 0, moved);
    updatePlaylist(next);
  };

  const toggleSampleTrack = (trackId: string) => {
    const el = sampleAudioRef.current;
    if (!el) return;
    if (previewTrackId === trackId && !el.paused) {
      el.pause();
      setPreviewTrackId(null);
      return;
    }
    const track = getBirthdayTrackById(trackId);
    if (!track) return;
    el.src = track.src;
    el.loop = true;
    void el.play().then(() => setPreviewTrackId(trackId)).catch(() => setPreviewTrackId(null));
  };

  const handlePublish = async () => {
    if (!letter) return;
    setPublishError(null);

    if (
      !letter.recipientName.trim() ||
      !letter.senderName.trim() ||
      !letter.birthdayDate ||
      !letter.wishText.trim()
    ) {
      setPublishError(t('publishValidationFields'));
      return;
    }

    if (photos.length < BIRTHDAY_MIN_PHOTOS || photos.length > BIRTHDAY_MAX_PHOTOS) {
      setPublishError(t('publishValidationPhotos'));
      return;
    }

    const trimmedPass = passwordInput.trim();
    if (protectEnabled && !letter.hasPassword && trimmedPass.length < 4) {
      setPublishError(t('publishValidationPasscode'));
      return;
    }
    if (protectEnabled && trimmedPass.length > 0 && trimmedPass.length < 4) {
      setPublishError(t('publishValidationPasscode'));
      return;
    }

    setPublishBusy(true);
    try {
      // Flush latest draft fields before publishing
      if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
      await persistLetterPatch(letter.id, letter);

      const res = await fetch(
        `/api/v1/birthday/letters/${encodeURIComponent(letter.id)}/publish`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            password: protectEnabled && trimmedPass ? trimmedPass : null,
            keepExistingPassword: protectEnabled && !trimmedPass && letter.hasPassword,
          }),
        },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPublishError(json?.error?.message || tStatus('error'));
        return;
      }

      setLetter((prev) =>
        prev
          ? {
              ...prev,
              shareToken: json.shareToken,
              hasPassword: Boolean(json.hasPassword),
              status: 'published',
            }
          : prev,
      );
      setPasswordInput('');
    } catch {
      setPublishError(tStatus('error'));
    } finally {
      setPublishBusy(false);
    }
  };

  const handleUnpublish = async () => {
    if (!letter) return;
    setPublishBusy(true);
    try {
      const res = await fetch(
        `/api/v1/birthday/letters/${encodeURIComponent(letter.id)}/publish`,
        { method: 'DELETE' },
      );
      if (res.ok) {
        setLetter((prev) => (prev ? { ...prev, status: 'unpublished' } : prev));
      }
    } finally {
      setPublishBusy(false);
    }
  };

  const handleDeleteLetter = async () => {
    if (!letter) return;
    setDeleteBusy(true);
    try {
      const res = await fetch(`/api/v1/birthday/letters/${encodeURIComponent(letter.id)}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        sessionStorage.removeItem(ACTIVE_BIRTHDAY_ID_KEY);
        router.push(`/${locale}/my-creations`);
      }
    } finally {
      setDeleteBusy(false);
    }
  };

  const shareUrl =
    letter?.shareToken && letter.status === 'published' && typeof window !== 'undefined'
      ? `${window.location.origin}/${locale}/l/${letter.shareToken}`
      : letter?.shareToken && letter.status === 'published'
        ? `/${locale}/l/${letter.shareToken}`
        : null;

  const handleCopyShareUrl = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <div className="bday-theme flex min-h-screen items-center justify-center bg-[#25060F] text-[#F6ECD9]">
        <p className="bday-serif text-lg text-[#F0D9C8]">{tStatus('loading')}</p>
      </div>
    );
  }

  if (loadError || !letter) {
    return (
      <div className="bday-theme flex min-h-screen flex-col items-center justify-center gap-4 bg-[#25060F] px-4 text-center text-[#F6ECD9]">
        <p className="bday-serif text-lg text-[#F0D9C8]">{loadError || tStatus('error')}</p>
        <Link
          href="/my-creations"
          className="bday-serif min-h-[44px] inline-flex items-center rounded-full border border-[#E3B866] px-5 py-2 text-sm text-[#E3B866]"
        >
          {t('memoriesBack')}
        </Link>
      </div>
    );
  }

  if (previewOpen) {
    return (
      <BirthdayPhotoStoryRecipient
        data={{
          recipientName: letter.recipientName || '—',
          senderName: letter.senderName || '—',
          birthdayDate: letter.birthdayDate,
          wishText: letter.wishText,
          musicTrackId: letter.musicTrackId,
          musicTrackIds: letter.musicTrackIds,
          playerStyle: letter.playerStyle,
          locale: letter.locale,
        }}
        photos={photos}
        previewMode
        onExitPreview={() => setPreviewOpen(false)}
      />
    );
  }

  const previewThumbs = [photos[0] ?? null, photos[1] ?? null, photos[2] ?? null];

  return (
    <div
      className="bday-theme min-h-screen w-full overflow-x-hidden bg-[#25060F] text-[#F6ECD9]"
      data-testid="birthday-creator-studio"
    >
      <audio
        ref={sampleAudioRef}
        preload="none"
        onEnded={() => setPreviewTrackId(null)}
        className="hidden"
      />

      <BirthdayTopBar mode="creator" backHref="/my-creations" />

      <main className="mx-auto w-full max-w-[960px] px-4 pt-4 pb-16 sm:px-6">
        {/* Hero heading matching Figma 01 Creator · Assemble */}
        <div className="mx-auto max-w-[440px] text-center">
          <p className="bday-sans text-[10px] font-medium uppercase tracking-[0.22em] text-[#EAC47B] sm:text-[11px]">
            {t('creatorEyebrow', { count: photos.length, max: BIRTHDAY_MAX_PHOTOS })}
          </p>
          <h1 className="bday-script mt-2 text-[44px] leading-tight text-[#F6ECD9] sm:text-[56px]">
            {t('creatorTitle')}
          </h1>
          <p className="bday-serif mt-1.5 text-[18px] text-[#F0D9C8]">
            {letter.senderName.trim()
              ? t('creatorDraftBy', { sender: letter.senderName.trim() })
              : t('creatorSubtitle')}
          </p>
        </div>

        {/* Two-column layout on desktop (1440px), stacked mobile-first (320px / 375px) */}
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(310px,390px)_1fr] lg:items-start">
          {/* LEFT / TOP: Figma 01 Creator · Assemble Cream Parchment Card */}
          <div className="mx-auto w-full max-w-[390px] space-y-5 lg:sticky lg:top-6">
            <section className="rounded-[12px] bg-[#F6ECD9] p-4 text-[#4A0F1F] shadow-[0_18px_40px_rgba(8,1,4,0.55)] sm:p-5">
              {/* KIMGA / KIMDAN side-by-side inset boxes */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-[8px] bg-[#E9DAC1] px-3 py-2.5">
                  <label
                    htmlFor={recipientId}
                    className="bday-sans block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6F4B3C]"
                  >
                    {t('fieldToLabel')}
                  </label>
                  <input
                    id={recipientId}
                    type="text"
                    maxLength={80}
                    required
                    value={letter.recipientName}
                    onChange={(e) => patchField('recipientName', e.target.value)}
                    placeholder={t('fieldToPlaceholder')}
                    data-testid="birthday-recipient-name-input"
                    className="bday-script mt-0.5 w-full bg-transparent text-[22px] leading-snug text-[#4A0F1F] placeholder:text-[#6F4B3C]/55"
                  />
                </div>

                <div className="rounded-[8px] bg-[#E9DAC1] px-3 py-2.5">
                  <label
                    htmlFor={senderId}
                    className="bday-sans block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6F4B3C]"
                  >
                    {t('fieldFromLabel')}
                  </label>
                  <input
                    id={senderId}
                    type="text"
                    maxLength={80}
                    required
                    value={letter.senderName}
                    onChange={(e) => patchField('senderName', e.target.value)}
                    placeholder={t('fieldFromPlaceholder')}
                    data-testid="birthday-sender-name-input"
                    className="bday-script mt-0.5 w-full bg-transparent text-[22px] leading-snug text-[#4A0F1F] placeholder:text-[#6F4B3C]/55"
                  />
                </div>
              </div>

              {/* Birthday date inset */}
              <div className="mt-2.5 rounded-[8px] bg-[#E9DAC1] px-3 py-2">
                <label
                  htmlFor={dateId}
                  className="bday-sans block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6F4B3C]"
                >
                  {t('fieldDateLabel')}
                </label>
                <input
                  id={dateId}
                  type="date"
                  required
                  value={letter.birthdayDate ?? ''}
                  onChange={(e) => patchField('birthdayDate', e.target.value || null)}
                  data-testid="birthday-date-input"
                  className="bday-serif mt-0.5 min-h-[34px] w-full bg-transparent text-[16px] text-[#4A0F1F]"
                />
              </div>

              {/* 3-across thumbnail strip preview matching Figma 01 */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                {previewThumbs.map((photo, idx) => (
                  <div
                    key={photo?.id ?? `thumb-empty-${idx}`}
                    className="aspect-square overflow-hidden rounded-[6px] bg-[#E9DAC1]"
                  >
                    {photo ? (
                      <img
                        src={photo.url}
                        alt={photo.caption || `Memory ${idx + 1}`}
                        loading="lazy"
                        decoding="async"
                        className="bday-photo-sepia h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-xs text-[#6F4B3C]/60">
                        0{idx + 1}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              {/* Letter wish excerpt & textarea matching Figma 01 XATDAN PARCHA */}
              <div className="mt-3.5">
                <label
                  htmlFor={wishId}
                  className="bday-sans block text-[10px] font-medium uppercase tracking-[0.16em] text-[#6F4B3C]"
                >
                  {t('fieldExcerptLabel')}
                </label>
                <textarea
                  id={wishId}
                  rows={4}
                  required
                  maxLength={4000}
                  value={letter.wishText}
                  onChange={(e) => patchField('wishText', e.target.value)}
                  placeholder={t('fieldWishPlaceholder')}
                  data-testid="birthday-wish-input"
                  className="bday-serif mt-1.5 w-full rounded-[8px] bg-[#E9DAC1]/60 px-3 py-2 text-[17px] leading-relaxed text-[#52282D] placeholder:text-[#6F4B3C]/60"
                />
              </div>
            </section>

            {/* Primary Gold Preview Pill CTA matching Figma 01 */}
            <div className="space-y-2.5 text-center">
              <button
                type="button"
                onClick={() => {
                  sampleAudioRef.current?.pause();
                  setPreviewTrackId(null);
                  setPreviewOpen(true);
                }}
                data-testid="birthday-preview-btn"
                className="bday-serif min-h-[50px] w-full cursor-pointer rounded-full bg-[#E3B866] px-6 py-3 text-[20px] font-medium text-[#25060F] shadow-[0_10px_24px_rgba(8,1,4,0.45)] hover:opacity-95"
              >
                {t('previewBtn')}
              </button>
              <p className="bday-serif text-[14px] text-[#F0D9C8]/80">
                {t('backToStudioNote')}
              </p>
            </div>
          </div>

          {/* RIGHT / BOTTOM: Photos (4-10), Music, Passcode, Publish, Replies */}
          <div className="space-y-6">
            {/* 1. Photo Story Uploader & Reorder */}
            <section className="rounded-[12px] border border-[#E3B866]/30 bg-[#350A16] p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="bday-serif text-[22px] text-[#F6ECD9]">
                    {t('photosHeading', { count: photos.length, max: BIRTHDAY_MAX_PHOTOS })}
                  </h2>
                  <p className="mt-1 text-sm text-[#F0D9C8]/85">{t('photosHint')}</p>
                </div>

                <div>
                  <input
                    id={fileInputId}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif"
                    onChange={(e) => {
                      void handleFilesSelected(e.target.files);
                      e.currentTarget.value = '';
                    }}
                    data-testid="birthday-photo-file-input"
                    className="sr-only"
                  />
                  <label
                    htmlFor={fileInputId}
                    className={`bday-sans inline-flex min-h-[44px] items-center rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] ${
                      photos.length >= BIRTHDAY_MAX_PHOTOS
                        ? 'cursor-not-allowed bg-[#E3B866]/35 text-[#F6ECD9]/60'
                        : 'cursor-pointer bg-[#E3B866] text-[#25060F] hover:opacity-95'
                    }`}
                  >
                    + {t('uploadBtn')}
                  </label>
                </div>
              </div>

              {/* Count guidance & errors */}
              {photos.length < BIRTHDAY_MIN_PHOTOS && (
                <p
                  data-testid="birthday-photo-count-warning"
                  className="bday-sans mt-3 rounded-lg border border-[#E3B866]/45 bg-[#25060F]/70 px-3 py-2 text-xs text-[#EAC47B]"
                >
                  {t('photoCountTooFew', { count: photos.length })}
                </p>
              )}

              {photoBannerError && (
                <p
                  role="alert"
                  data-testid="birthday-photo-banner-error"
                  className="bday-sans mt-3 rounded-lg border border-[#FF9EAB]/60 bg-[#4A0F1F] px-3 py-2 text-xs text-[#FFD6DC]"
                >
                  {photoBannerError}
                </p>
              )}

              {/* Per-photo upload progress & errors */}
              {uploads.length > 0 && (
                <div className="mt-3 space-y-2" aria-live="polite">
                  {uploads.map((u) => (
                    <div
                      key={u.tempId}
                      className="rounded-lg border border-[#E3B866]/30 bg-[#25060F]/80 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-[#F6ECD9]">{u.name}</span>
                        {u.error ? (
                          <button
                            type="button"
                            onClick={() =>
                              setUploads((prev) => prev.filter((item) => item.tempId !== u.tempId))
                            }
                            className="cursor-pointer text-[#EAC47B]"
                          >
                            ✕
                          </button>
                        ) : (
                          <span className="bday-sans text-[#EAC47B]">{u.progress}%</span>
                        )}
                      </div>
                      {u.error ? (
                        <p role="alert" className="mt-1 text-[#FFD6DC]">
                          {u.error}
                        </p>
                      ) : (
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#4A0F1F]">
                          <div
                            className="h-full bg-[#E3B866] transition-all duration-150"
                            style={{ width: `${u.progress}%` }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Uploaded photo list with drag + button reorder, caption & optional date */}
              {photos.length > 0 && (
                <ol className="mt-4 space-y-3" data-testid="birthday-photo-list">
                  {photos.map((photo, idx) => (
                    <li
                      key={photo.id}
                      draggable
                      onDragStart={() => setDragPhotoId(photo.id)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => handleDropOnPhoto(photo.id)}
                      onDragEnd={() => setDragPhotoId(null)}
                      data-testid={`birthday-photo-item-${idx}`}
                      className={`flex flex-col gap-3 rounded-[10px] border bg-[#25060F]/85 p-3 sm:flex-row sm:items-start ${
                        dragPhotoId === photo.id
                          ? 'border-[#E3B866] opacity-75'
                          : 'border-[#E3B866]/25'
                      }`}
                    >
                      <div className="flex items-center gap-3 sm:flex-col sm:items-center">
                        <span className="bday-sans text-[11px] font-semibold tracking-[0.14em] text-[#EAC47B]">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[6px] border border-[#F6ECD9]/40 bg-[#4A0F1F]">
                          <img
                            src={photo.url}
                            alt={photo.caption || `Memory ${idx + 1}`}
                            loading="lazy"
                            decoding="async"
                            width={photo.width}
                            height={photo.height}
                            className="h-full w-full object-cover"
                          />
                        </div>
                      </div>

                      <div className="min-w-0 flex-1 space-y-2">
                        <input
                          type="text"
                          maxLength={140}
                          value={photo.caption}
                          onChange={(e) =>
                            handlePhotoMetaChange(photo.id, 'caption', e.target.value)
                          }
                          placeholder={t('photoCaptionPlaceholder')}
                          aria-label={`${t('photoCaptionPlaceholder')} #${idx + 1}`}
                          data-testid={`birthday-photo-caption-${idx}`}
                          className="bday-serif min-h-[40px] w-full rounded-[6px] border border-[#E3B866]/30 bg-[#350A16] px-3 py-1.5 text-[16px] text-[#F6ECD9] placeholder:text-[#F0D9C8]/50"
                        />
                        <input
                          type="text"
                          maxLength={40}
                          value={photo.photoDate ?? ''}
                          onChange={(e) =>
                            handlePhotoMetaChange(photo.id, 'photoDate', e.target.value)
                          }
                          placeholder={t('photoDatePlaceholder')}
                          aria-label={`${t('photoDatePlaceholder')} #${idx + 1}`}
                          className="bday-sans min-h-[36px] w-full rounded-[6px] border border-[#E3B866]/25 bg-[#350A16] px-3 py-1 text-xs uppercase tracking-[0.08em] text-[#F0D9C8] placeholder:text-[#F0D9C8]/45"
                        />
                      </div>

                      <div className="flex items-center justify-end gap-1.5 sm:flex-col">
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => movePhoto(idx, -1)}
                          aria-label={t('photoMoveUp')}
                          data-testid={`birthday-photo-up-${idx}`}
                          className="bday-sans min-h-[40px] min-w-[40px] cursor-pointer rounded-full border border-[#E3B866]/45 text-xs text-[#F6ECD9] disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={idx === photos.length - 1}
                          onClick={() => movePhoto(idx, 1)}
                          aria-label={t('photoMoveDown')}
                          data-testid={`birthday-photo-down-${idx}`}
                          className="bday-sans min-h-[40px] min-w-[40px] cursor-pointer rounded-full border border-[#E3B866]/45 text-xs text-[#F6ECD9] disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(photo.id)}
                          aria-label={t('photoRemove')}
                          data-testid={`birthday-photo-remove-${idx}`}
                          className="bday-sans min-h-[40px] min-w-[40px] cursor-pointer rounded-full border border-[#FF9EAB]/45 text-xs text-[#FFD6DC] hover:bg-[#8A1A38]/40"
                        >
                          ✕
                        </button>
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </section>

            {/* 2. Optional Vinyl Playlist (1–5 ordered tracks, or none) */}
            <section className="rounded-[12px] border border-[#E3B866]/30 bg-[#350A16] p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="bday-serif text-[22px] text-[#F6ECD9]">{t('musicHeading')}</h2>
                <span className="bday-sans text-[11px] uppercase tracking-[0.14em] text-[#EAC47B]">
                  {t('musicSelectedCount', {
                    count: letter.musicTrackIds.length,
                    max: BIRTHDAY_MAX_TRACKS,
                  })}
                </span>
              </div>
              <p className="mt-1 text-sm text-[#F0D9C8]/85">{t('musicHint')}</p>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    sampleAudioRef.current?.pause();
                    setPreviewTrackId(null);
                    updatePlaylist([]);
                  }}
                  aria-pressed={letter.musicTrackIds.length === 0}
                  data-testid="birthday-music-none"
                  className={`bday-serif flex min-h-[44px] w-full cursor-pointer items-center justify-between rounded-[8px] border px-3.5 py-2 text-left text-[16px] ${
                    letter.musicTrackIds.length === 0
                      ? 'border-[#E3B866] bg-[#4A0F1F] text-[#F6ECD9]'
                      : 'border-[#E3B866]/25 bg-[#25060F]/70 text-[#F0D9C8]/85'
                  }`}
                >
                  <span>{t('musicNone')}</span>
                </button>

                {BIRTHDAY_MUSIC_TRACKS.map((track) => {
                  const pos = letter.musicTrackIds.indexOf(track.id);
                  const selected = pos >= 0;
                  const samplePlaying = previewTrackId === track.id;
                  const atMax = !selected && letter.musicTrackIds.length >= BIRTHDAY_MAX_TRACKS;
                  return (
                    <div
                      key={track.id}
                      className={`flex min-h-[44px] items-center justify-between gap-2 rounded-[8px] border px-3 py-1.5 ${
                        selected
                          ? 'border-[#E3B866] bg-[#4A0F1F]'
                          : 'border-[#E3B866]/25 bg-[#25060F]/70'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={atMax}
                        onClick={() => togglePlaylistTrack(track.id)}
                        aria-pressed={selected}
                        data-testid={`birthday-music-${track.id}`}
                        className={`bday-serif flex flex-1 items-center gap-2.5 text-left text-[16px] ${
                          atMax
                            ? 'cursor-not-allowed text-[#F0D9C8]/45'
                            : 'cursor-pointer text-[#F6ECD9]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`bday-sans inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold ${
                            selected
                              ? 'border-[#E3B866] bg-[#E3B866] text-[#25060F]'
                              : 'border-[#E3B866]/45 text-[#EAC47B]'
                          }`}
                        >
                          {selected ? pos + 1 : '+'}
                        </span>
                        <span className="truncate">{t(track.labelKey)}</span>
                      </button>

                      <div className="flex shrink-0 items-center gap-1">
                        {selected && letter.musicTrackIds.length > 1 && (
                          <>
                            <button
                              type="button"
                              disabled={pos === 0}
                              onClick={() => movePlaylistTrack(track.id, -1)}
                              aria-label={t('musicOrderUp')}
                              data-testid={`birthday-music-up-${track.id}`}
                              className="bday-sans min-h-[32px] min-w-[32px] cursor-pointer rounded-full border border-[#E3B866]/45 text-[11px] text-[#F6ECD9] disabled:opacity-30"
                            >
                              ↑
                            </button>
                            <button
                              type="button"
                              disabled={pos === letter.musicTrackIds.length - 1}
                              onClick={() => movePlaylistTrack(track.id, 1)}
                              aria-label={t('musicOrderDown')}
                              data-testid={`birthday-music-down-${track.id}`}
                              className="bday-sans min-h-[32px] min-w-[32px] cursor-pointer rounded-full border border-[#E3B866]/45 text-[11px] text-[#F6ECD9] disabled:opacity-30"
                            >
                              ↓
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => toggleSampleTrack(track.id)}
                          aria-label={samplePlaying ? t('vinylPauseLabel') : t('vinylPlayLabel')}
                          className="bday-sans min-h-[34px] min-w-[34px] cursor-pointer rounded-full border border-[#E3B866]/70 text-xs text-[#E3B866]"
                        >
                          {samplePlaying ? '❚❚' : '▶'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Optional Player Atmosphere (Burgundy Floral default | Dark Persian Cassette bonus) */}
              <div className="mt-4 border-t border-[#E3B866]/20 pt-3.5">
                <p className="bday-sans text-[10px] font-medium uppercase tracking-[0.16em] text-[#EAC47B]">
                  {t('playerStyleHeading')}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => patchField('playerStyle', 'floral')}
                    aria-pressed={letter.playerStyle === 'floral'}
                    data-testid="birthday-player-style-floral"
                    className={`flex min-h-[56px] cursor-pointer items-center gap-2.5 rounded-[8px] border p-2 text-left transition-colors ${
                      letter.playerStyle === 'floral'
                        ? 'border-[#E3B866] bg-[#4A0F1F]'
                        : 'border-[#E3B866]/25 bg-[#25060F]/70 hover:border-[#E3B866]/50'
                    }`}
                  >
                    <img
                      src="/assets/birthday/player/floral-clean-736.webp"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-11 w-7 shrink-0 rounded-[4px] border border-[#E3B866]/35 object-cover"
                    />
                    <span className="min-w-0">
                      <span className="bday-serif block text-[15px] leading-tight text-[#F6ECD9]">
                        {t('playerStyleFloral')}
                      </span>
                      <span className="bday-sans mt-0.5 block text-[10px] text-[#F0D9C8]/75">
                        {t('playerStyleFloralHint')}
                      </span>
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => patchField('playerStyle', 'cassette')}
                    aria-pressed={letter.playerStyle === 'cassette'}
                    data-testid="birthday-player-style-cassette"
                    className={`flex min-h-[56px] cursor-pointer items-center gap-2.5 rounded-[8px] border p-2 text-left transition-colors ${
                      letter.playerStyle === 'cassette'
                        ? 'border-[#E3B866] bg-[#4A0F1F]'
                        : 'border-[#E3B866]/25 bg-[#25060F]/70 hover:border-[#E3B866]/50'
                    }`}
                  >
                    <img
                      src="/assets/birthday/cassette/persian-cassette-720.webp"
                      alt=""
                      loading="lazy"
                      decoding="async"
                      className="h-11 w-7 shrink-0 rounded-[4px] border border-[#E3B866]/35 object-cover"
                    />
                    <span className="min-w-0">
                      <span className="bday-serif block text-[15px] leading-tight text-[#F6ECD9]">
                        {t('playerStyleCassette')}
                      </span>
                      <span className="bday-sans mt-0.5 block text-[10px] text-[#F0D9C8]/75">
                        {t('playerStyleCassetteHint')}
                      </span>
                    </span>
                  </button>
                </div>
              </div>
            </section>

            {/* 3. Optional Passcode & Publish */}
            <section className="rounded-[12px] border border-[#E3B866]/30 bg-[#350A16] p-4 sm:p-5">
              <h2 className="bday-serif text-[22px] text-[#F6ECD9]">{t('passcodeHeading')}</h2>

              <label className="mt-2.5 flex min-h-[44px] cursor-pointer items-center gap-2.5 text-sm text-[#F0D9C8]">
                <input
                  type="checkbox"
                  checked={protectEnabled}
                  onChange={(e) => setProtectEnabled(e.target.checked)}
                  data-testid="birthday-passcode-toggle"
                  className="h-4 w-4 accent-[#E3B866]"
                />
                <span>{t('passcodeToggle')}</span>
              </label>

              {protectEnabled && (
                <div className="mt-2">
                  <label htmlFor={passcodeId} className="sr-only">
                    {t('passcodePlaceholder')}
                  </label>
                  <input
                    id={passcodeId}
                    type="password"
                    maxLength={72}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder={
                      letter.hasPassword ? t('passcodeKeepHint') : t('passcodePlaceholder')
                    }
                    data-testid="birthday-passcode-input"
                    className="bday-serif min-h-[44px] w-full rounded-[8px] border border-[#E3B866]/35 bg-[#25060F] px-3.5 py-2 text-base text-[#F6ECD9]"
                  />
                </div>
              )}

              {publishError && (
                <p
                  role="alert"
                  data-testid="birthday-publish-error"
                  className="bday-sans mt-3 rounded-lg border border-[#FF9EAB]/60 bg-[#4A0F1F] px-3 py-2 text-xs text-[#FFD6DC]"
                >
                  {publishError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  disabled={publishBusy}
                  onClick={() => void handlePublish()}
                  data-testid="birthday-publish-btn"
                  className="bday-serif min-h-[46px] cursor-pointer rounded-full bg-[#E3B866] px-6 py-2.5 text-[18px] font-medium text-[#25060F] disabled:opacity-45"
                >
                  {publishBusy
                    ? t('publishing')
                    : letter.status === 'published'
                      ? t('updateLinkBtn')
                      : t('publishBtn')}
                </button>

                {letter.status === 'published' && (
                  <button
                    type="button"
                    disabled={publishBusy}
                    onClick={() => void handleUnpublish()}
                    className="bday-serif min-h-[44px] cursor-pointer rounded-full border border-[#E3B866]/65 px-4 py-2 text-sm text-[#F0D9C8]"
                  >
                    {t('unpublishBtn')}
                  </button>
                )}
              </div>

              {shareUrl && (
                <div
                  data-testid="birthday-published-box"
                  className="mt-4 rounded-[10px] border border-[#E3B866]/65 bg-[#25060F] p-4"
                >
                  <p className="bday-serif text-lg text-[#EAC47B]">{t('publishedTitle')}</p>
                  <p
                    data-testid="birthday-share-url"
                    className="bday-sans mt-1.5 break-all rounded bg-[#350A16] px-3 py-2 text-xs text-[#F6ECD9]"
                  >
                    {shareUrl}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyShareUrl()}
                      className="bday-sans min-h-[40px] cursor-pointer rounded-full bg-[#E3B866] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#25060F]"
                    >
                      {copied ? t('copiedBtn') : t('copyLinkBtn')}
                    </button>
                    <Link
                      href={`/l/${letter.shareToken}`}
                      data-testid="birthday-open-published-link"
                      className="bday-sans inline-flex min-h-[40px] items-center rounded-full border border-[#E3B866] px-4 py-1.5 text-xs uppercase tracking-wider text-[#F6ECD9]"
                    >
                      {t('openLinkBtn')}
                    </Link>
                  </div>
                </div>
              )}
            </section>

            {/* 4. Recipient Replies Inbox */}
            <section className="rounded-[12px] border border-[#E3B866]/25 bg-[#350A16] p-4 sm:p-5">
              <h2 className="bday-serif text-[20px] text-[#F6ECD9]">
                {t('repliesHeading', { count: replies.length })}
              </h2>
              {replies.length === 0 ? (
                <p className="mt-1.5 text-sm text-[#F0D9C8]/75">{t('repliesEmpty')}</p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {replies.map((reply) => (
                    <li
                      key={reply.id}
                      className="rounded-lg border border-[#E3B866]/25 bg-[#25060F]/80 p-3.5 text-sm"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#EAC47B]">
                        <span className="bday-script text-lg text-[#F6ECD9]">
                          {reply.senderLabel || letter.recipientName || '—'}
                        </span>
                        <span className="bday-sans">
                          {new Date(reply.createdAt).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="bday-serif mt-1.5 whitespace-pre-wrap text-[16px] text-[#F0D9C8]">
                        {reply.message}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* 5. Delete Story & Storage Objects */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-1">
              {confirmDelete ? (
                <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#FF9EAB]/60 bg-[#350A16] px-3.5 py-2 text-xs text-[#FFD6DC]">
                  <span>{t('deleteConfirm')}</span>
                  <button
                    type="button"
                    disabled={deleteBusy}
                    onClick={() => void handleDeleteLetter()}
                    data-testid="birthday-confirm-delete-btn"
                    className="bday-sans min-h-[36px] cursor-pointer rounded-full bg-[#8A1A38] px-3.5 py-1 font-semibold text-[#F6ECD9]"
                  >
                    ✓ {t('deleteLetterBtn')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="bday-sans min-h-[36px] cursor-pointer rounded-full border border-[#E3B866]/45 px-3 py-1 text-[#F0D9C8]"
                  >
                    {t('replyCancelBtn')}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  data-testid="birthday-delete-btn"
                  className="bday-sans min-h-[40px] cursor-pointer rounded-full border border-[#FF9EAB]/40 px-4 py-1.5 text-xs uppercase tracking-wider text-[#FFD6DC] hover:bg-[#8A1A38]/30"
                >
                  {t('deleteLetterBtn')}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
