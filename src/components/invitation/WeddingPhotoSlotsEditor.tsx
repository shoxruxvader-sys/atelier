'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { WeddingPhotos, WeddingTemplateId } from '@/lib/validation/creation';
import { DEFAULT_WEDDING_PLACEHOLDER_PHOTOS } from '@/components/invitation/demoContent';
import { DEFAULT_SAVE_THE_DATE_PHOTOS } from '@/components/invitation/save-the-date/types';

export type WeddingPhotoSlotKey = keyof WeddingPhotos;

interface SlotSpec {
  key: WeddingPhotoSlotKey;
  labelKey: string;
  shape: 'square' | 'oval' | 'circle';
  grayscale: boolean;
  outW: number;
  outH: number;
}

const SLOT_SPECS: readonly SlotSpec[] = [
  { key: 'strip1', labelKey: 'weddingPhotoStrip1', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'strip2', labelKey: 'weddingPhotoStrip2', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'strip3', labelKey: 'weddingPhotoStrip3', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'oval', labelKey: 'weddingPhotoOval', shape: 'oval', grayscale: false, outW: 660, outH: 880 },
  { key: 'vinyl', labelKey: 'weddingPhotoVinyl', shape: 'circle', grayscale: true, outW: 600, outH: 600 },
];

const SAVE_THE_DATE_SLOT_SPECS: readonly SlotSpec[] = [
  { key: 'strip1', labelKey: 'weddingPhotoStrip1', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'strip2', labelKey: 'weddingPhotoStrip2', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'strip3', labelKey: 'weddingPhotoStrip3', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'strip4', labelKey: 'weddingPhotoStrip4', shape: 'square', grayscale: true, outW: 720, outH: 720 },
  { key: 'oval', labelKey: 'weddingPhotoPolaroid', shape: 'square', grayscale: true, outW: 720, outH: 720 },
];

const SAVE_THE_DATE_FALLBACK_MAP: Record<WeddingPhotoSlotKey, string> = {
  strip1: DEFAULT_SAVE_THE_DATE_PHOTOS[0],
  strip2: DEFAULT_SAVE_THE_DATE_PHOTOS[1],
  strip3: DEFAULT_SAVE_THE_DATE_PHOTOS[2],
  strip4: DEFAULT_SAVE_THE_DATE_PHOTOS[3],
  oval: DEFAULT_SAVE_THE_DATE_PHOTOS[4],
  vinyl: DEFAULT_SAVE_THE_DATE_PHOTOS[4],
};

interface CropSession {
  slot: SlotSpec;
  objectUrl: string;
  naturalW: number;
  naturalH: number;
}

export interface WeddingPhotoSlotsEditorProps {
  creationId: string | null;
  photos: WeddingPhotos;
  template?: WeddingTemplateId;
  onChangePhotos: (next: WeddingPhotos) => void;
}

async function renderCroppedBlob(params: {
  objectUrl: string;
  naturalW: number;
  naturalH: number;
  outW: number;
  outH: number;
  zoom: number;
  panX: number;
  panY: number;
}): Promise<{ blob: Blob; mimeType: string; ext: string }> {
  const res = await fetch(params.objectUrl);
  const rawBlob = await res.blob();
  const bitmap = await createImageBitmap(rawBlob);

  const canvas = document.createElement('canvas');
  canvas.width = params.outW;
  canvas.height = params.outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close();
    throw new Error('Canvas unavailable');
  }

  const targetAspect = params.outW / params.outH;
  const srcAspect = bitmap.width / bitmap.height;

  // Base cover crop size before zoom
  let baseCropW = bitmap.width;
  let baseCropH = bitmap.height;
  if (srcAspect > targetAspect) {
    baseCropW = bitmap.height * targetAspect;
  } else {
    baseCropH = bitmap.width / targetAspect;
  }

  const cropW = baseCropW / params.zoom;
  const cropH = baseCropH / params.zoom;
  const maxShiftX = Math.max(0, (bitmap.width - cropW) / 2);
  const maxShiftY = Math.max(0, (bitmap.height - cropH) / 2);

  // panX/panY are normalized in [-1, 1]
  const cx = bitmap.width / 2 - params.panX * maxShiftX;
  const cy = bitmap.height / 2 - params.panY * maxShiftY;
  const sx = Math.max(0, Math.min(bitmap.width - cropW, cx - cropW / 2));
  const sy = Math.max(0, Math.min(bitmap.height - cropH, cy - cropH / 2));

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, sx, sy, cropW, cropH, 0, 0, params.outW, params.outH);
  bitmap.close();

  const webpBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.84),
  );
  if (webpBlob && webpBlob.type === 'image/webp') {
    return { blob: webpBlob, mimeType: 'image/webp', ext: 'webp' };
  }
  const jpegBlob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', 0.86),
  );
  if (!jpegBlob) throw new Error('Failed to encode cropped photo');
  return { blob: jpegBlob, mimeType: 'image/jpeg', ext: 'jpg' };
}

export function WeddingPhotoSlotsEditor({
  creationId,
  photos,
  template = 'editorial-collage',
  onChangePhotos,
}: WeddingPhotoSlotsEditorProps) {
  const activeSpecs = template === 'save-the-date' ? SAVE_THE_DATE_SLOT_SPECS : SLOT_SPECS;
  const t = useTranslations('wizard');
  const [cropSession, setCropSession] = useState<CropSession | null>(null);
  const [zoom, setZoom] = useState(1);
  const [panX, setPanX] = useState(0);
  const [panY, setPanY] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(
    null,
  );
  const cropBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return () => {
      if (cropSession?.objectUrl) {
        URL.revokeObjectURL(cropSession.objectUrl);
      }
    };
  }, [cropSession?.objectUrl]);

  const openCropForFile = (slot: SlotSpec, file: File) => {
    setError(null);
    if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Unsupported format. Please choose JPG, PNG, or WebP.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image must be 10 MB or smaller.');
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setZoom(1);
      setPanX(0);
      setPanY(0);
      setCropSession({
        slot,
        objectUrl: url,
        naturalW: img.naturalWidth || 800,
        naturalH: img.naturalHeight || 800,
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError('Could not read the selected image.');
    };
    img.src = url;
  };

  const closeCrop = () => {
    if (cropSession?.objectUrl) {
      URL.revokeObjectURL(cropSession.objectUrl);
    }
    setCropSession(null);
    setUploading(false);
  };

  const handleApplyCrop = async () => {
    if (!cropSession || !creationId) return;
    setUploading(true);
    setError(null);
    try {
      const { blob, ext } = await renderCroppedBlob({
        objectUrl: cropSession.objectUrl,
        naturalW: cropSession.naturalW,
        naturalH: cropSession.naturalH,
        outW: cropSession.slot.outW,
        outH: cropSession.slot.outH,
        zoom,
        panX,
        panY,
      });

      const formData = new FormData();
      formData.append('file', blob, `wedding-${cropSession.slot.key}.${ext}`);

      const res = await fetch(`/api/v1/creations/${encodeURIComponent(creationId)}/media`, {
        method: 'POST',
        body: formData,
      });
      const json = (await res.json().catch(() => ({}))) as {
        mediaId?: string;
        error?: { message?: string };
      };
      if (!res.ok || !json.mediaId) {
        throw new Error(json.error?.message || `Upload failed (${res.status})`);
      }

      onChangePhotos({
        ...photos,
        [cropSession.slot.key]: json.mediaId,
      });
      closeCrop();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed');
      setUploading(false);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: panX,
      origY: panY,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || !cropBoxRef.current) return;
    const rect = cropBoxRef.current.getBoundingClientRect();
    const dx = ((e.clientX - dragRef.current.startX) / Math.max(1, rect.width)) * 2;
    const dy = ((e.clientY - dragRef.current.startY) / Math.max(1, rect.height)) * 2;
    setPanX(Math.max(-1, Math.min(1, dragRef.current.origX + dx)));
    setPanY(Math.max(-1, Math.min(1, dragRef.current.origY + dy)));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  return (
    <div
      className="sticker-base sticker-scallop space-y-4 p-5 sm:p-6"
      data-testid="wedding-photos-editor"
    >
      <div>
        <p className="font-label-sans text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6a1628]">
          {t('weddingPhotosSection')}
        </p>
        <p className="mt-1 text-xs text-[#5c4347]">{t('weddingPhotosHint')}</p>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-[var(--radius-control)] border border-[#9b1c2e]/40 bg-[#9b1c2e]/10 px-3 py-2 text-xs text-[#7d1425]"
        >
          {error}
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {activeSpecs.map((slot) => {
          const mediaId = photos[slot.key];
          const fallbackUrl =
            template === 'save-the-date'
              ? SAVE_THE_DATE_FALLBACK_MAP[slot.key]
              : DEFAULT_WEDDING_PLACEHOLDER_PHOTOS[slot.key as keyof typeof DEFAULT_WEDDING_PLACEHOLDER_PHOTOS] ??
                DEFAULT_SAVE_THE_DATE_PHOTOS[3];
          const previewUrl =
            mediaId && /^[0-9a-f-]{36}$/i.test(mediaId)
              ? `/api/v1/media/${encodeURIComponent(mediaId)}`
              : fallbackUrl;
          const hasCustom = Boolean(mediaId);
          const inputId = `wedding-photo-input-${slot.key}`;

          return (
            <div
              key={slot.key}
              data-testid={`wedding-photo-slot-${slot.key}`}
              className="flex flex-col items-center rounded-[10px] border border-[#b79a62]/45 bg-[#fffdf9] p-3 text-center"
            >
              <div
                className={`relative mb-2.5 overflow-hidden border border-[#b79a62]/50 bg-[#1a1214] ${
                  slot.shape === 'oval'
                    ? 'h-24 w-18 rounded-full'
                    : slot.shape === 'circle'
                      ? 'h-20 w-20 rounded-full'
                      : 'h-20 w-20 rounded-[4px]'
                }`}
              >
                <img
                  src={previewUrl}
                  alt={t(slot.labelKey)}
                  className={`h-full w-full object-cover ${
                    slot.grayscale ? 'grayscale contrast-105' : ''
                  }`}
                />
              </div>

              <span className="font-label-sans text-[11px] font-medium text-[#2d181c]">
                {t(slot.labelKey)}
              </span>

              <input
                id={inputId}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={!creationId}
                data-testid={`wedding-photo-file-${slot.key}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) openCropForFile(slot, file);
                  e.currentTarget.value = '';
                }}
                className="sr-only"
              />

              <div className="mt-2 flex items-center gap-1.5">
                <label
                  htmlFor={inputId}
                  className="font-label-sans inline-flex min-h-[34px] cursor-pointer items-center rounded-full border border-[#6a1628]/45 bg-[#6a1628] px-3 py-1 text-[10px] font-medium uppercase tracking-wider text-[#fbf6ee] hover:bg-[#520f1e]"
                >
                  {hasCustom ? t('weddingPhotoReplaceBtn') : t('weddingPhotoUploadBtn')}
                </label>

                {hasCustom && (
                  <button
                    type="button"
                    aria-label={t('weddingPhotoRemoveBtn')}
                    data-testid={`wedding-photo-remove-${slot.key}`}
                    onClick={() =>
                      onChangePhotos({
                        ...photos,
                        [slot.key]: null,
                      })
                    }
                    className="font-label-sans inline-flex min-h-[34px] min-w-[34px] cursor-pointer items-center justify-center rounded-full border border-[#b79a62]/60 text-xs text-[#5c4347] hover:bg-[#f1e6d6]"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Interactive Crop Modal */}
      {cropSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t('weddingCropTitle')}
          data-testid="wedding-photo-crop-modal"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-[14px] border border-[#b79a62]/60 bg-[#f6efe5] p-5 text-[#2d181c] shadow-2xl">
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold text-[#4e2023]">
              {t('weddingCropTitle')} — {t(cropSession.slot.labelKey)}
            </h2>
            <p className="mt-1 text-xs text-[#5c4347]">{t('weddingCropDragHint')}</p>

            <div className="mt-4 flex justify-center">
              <div
                ref={cropBoxRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative cursor-grab overflow-hidden border-2 border-[#6a1628] bg-[#160a0d] touch-none active:cursor-grabbing ${
                  cropSession.slot.shape === 'oval'
                    ? 'h-[260px] w-[195px] rounded-full'
                    : cropSession.slot.shape === 'circle'
                      ? 'h-[230px] w-[230px] rounded-full'
                      : 'h-[230px] w-[230px] rounded-[6px]'
                }`}
              >
                <img
                  src={cropSession.objectUrl}
                  alt=""
                  draggable={false}
                  className={`h-full w-full object-cover select-none ${
                    cropSession.slot.grayscale ? 'grayscale contrast-105' : ''
                  }`}
                  style={{
                    transform: `translate(${panX * 35}%, ${panY * 35}%) scale(${zoom})`,
                    transformOrigin: 'center center',
                  }}
                />
              </div>
            </div>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs text-[#5c4347]">
                <label htmlFor="wedding-crop-zoom" className="font-label-sans uppercase tracking-wider">
                  {t('weddingCropZoom')}
                </label>
                <span className="tabular-nums">{zoom.toFixed(2)}×</span>
              </div>
              <input
                id="wedding-crop-zoom"
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#6a1628]"
              />
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={uploading}
                onClick={closeCrop}
                className="font-label-sans min-h-[42px] cursor-pointer rounded-full border border-[#b79a62] px-4 py-2 text-xs uppercase tracking-wider text-[#2d181c]"
              >
                {t('weddingCropCancel')}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={() => void handleApplyCrop()}
                data-testid="wedding-crop-apply-btn"
                className="font-label-sans min-h-[42px] cursor-pointer rounded-full bg-[#6a1628] px-5 py-2 text-xs font-medium uppercase tracking-wider text-[#fbf6ee] disabled:opacity-50"
              >
                {uploading ? t('weddingCropUploading') : t('weddingCropApply')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
