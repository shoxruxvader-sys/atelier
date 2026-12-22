'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getLetterBackground } from '@/components/stationery/letter-backgrounds';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';
import {
  clampDecorationSize,
  clampNormalizedCoord,
  clampRotation,
  duplicateDecoration,
  isOverlappingReadingZone,
  reorderDecorationLayer,
  type DecorationElement,
} from '@/features/editor/decoration-helpers';

interface LetterCanvasEditorProps {
  config: CreationConfig;
  onChangeDecorations: (next: DecorationElement[]) => void;
  onGoToDecorate: () => void;
  onGoToPreview: () => void;
}

export function LetterCanvasEditor({
  config,
  onChangeDecorations,
  onGoToDecorate,
  onGoToPreview,
}: LetterCanvasEditorProps) {
  const t = useTranslations('wizard');
  const canvasRef = useRef<HTMLDivElement | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(
    config.decorations[0]?.id ?? null,
  );
  const [past, setPast] = useState<DecorationElement[][]>([]);
  const [future, setFuture] = useState<DecorationElement[][]>([]);
  const [dragState, setDragState] = useState<{
    id: string;
    startPointerX: number;
    startPointerY: number;
    startItemX: number;
    startItemY: number;
    snapshotBeforeDrag: DecorationElement[];
  } | null>(null);

  const items = config.decorations;
  const selected = items.find((d) => d.id === selectedId) ?? null;

  const commitWithHistory = useCallback(
    (next: DecorationElement[], prevSnapshot?: DecorationElement[]) => {
      const base = prevSnapshot ?? items;
      setPast((p) => [...p.slice(-19), base]);
      setFuture([]);
      onChangeDecorations(next);
    },
    [items, onChangeDecorations],
  );

  const handleUndo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    setPast((p) => p.slice(0, -1));
    setFuture((f) => [items, ...f.slice(0, 19)]);
    onChangeDecorations(previous);
    if (selectedId && !previous.some((d) => d.id === selectedId)) {
      setSelectedId(previous[0]?.id ?? null);
    }
  }, [items, onChangeDecorations, past, selectedId]);

  const handleRedo = useCallback(() => {
    if (future.length === 0) return;
    const next = future[0];
    setFuture((f) => f.slice(1));
    setPast((p) => [...p.slice(-19), items]);
    onChangeDecorations(next);
  }, [future, items, onChangeDecorations]);

  const handleDelete = useCallback(
    (id: string) => {
      const next = items.filter((d) => d.id !== id);
      commitWithHistory(next);
      if (selectedId === id) {
        setSelectedId(next[0]?.id ?? null);
      }
    },
    [commitWithHistory, items, selectedId],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!selectedId) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        handleDelete(selectedId);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleDelete, selectedId]);

  const handlePointerDownItem = (
    e: React.PointerEvent<HTMLDivElement>,
    item: DecorationElement,
  ) => {
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setSelectedId(item.id);
    setDragState({
      id: item.id,
      startPointerX: e.clientX,
      startPointerY: e.clientY,
      startItemX: item.x,
      startItemY: item.y,
      snapshotBeforeDrag: items,
    });
  };

  const handlePointerMoveItem = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dx = (e.clientX - dragState.startPointerX) / rect.width;
    const dy = (e.clientY - dragState.startPointerY) / rect.height;

    const next = items.map((d) =>
      d.id === dragState.id
        ? {
            ...d,
            x: clampNormalizedCoord(dragState.startItemX + dx),
            y: clampNormalizedCoord(dragState.startItemY + dy),
          }
        : d,
    );
    onChangeDecorations(next);
  };

  const handlePointerUpItem = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const moved = items.some((d) => {
      const prev = dragState.snapshotBeforeDrag.find((p) => p.id === d.id);
      return prev && (prev.x !== d.x || prev.y !== d.y);
    });
    if (moved) {
      setPast((p) => [...p.slice(-19), dragState.snapshotBeforeDrag]);
      setFuture([]);
    }
    setDragState(null);
  };

  const palette = getPaperPalette(config.stationery.paperColor);
  const paperId = config.stationery.paperId || 'classic';
  const floralBg = getLetterBackground(paperId);
  const fontFamily = getFontFamily(config.stationery.fontId);
  const hasCenterOverlap = items.some((d) => isOverlappingReadingZone(d));

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/40 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={past.length === 0}
            onClick={handleUndo}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            {t('editorUndo')}
          </button>
          <button
            type="button"
            disabled={future.length === 0}
            onClick={handleRedo}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs disabled:opacity-40 cursor-pointer"
          >
            {t('editorRedo')}
          </button>
          <button
            type="button"
            onClick={onGoToDecorate}
            className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] px-3 py-1 text-xs cursor-pointer"
          >
            + {t('editorAddMore')}
          </button>
        </div>

        <button
          type="button"
          onClick={onGoToPreview}
          className="rounded-[var(--radius-control)] bg-[var(--color-accent)] px-3.5 py-1 text-xs font-medium text-[var(--color-accent-contrast)] cursor-pointer"
        >
          {t('editorPreviewBtn')}
        </button>
      </div>

      {hasCenterOverlap && (
        <div className="rounded-[var(--radius-control)] border border-[var(--color-warning)]/40 bg-[var(--color-warning)]/10 px-3 py-2 text-xs text-[var(--color-text-primary)]">
          {t('editorCenterOverlapWarning')}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_290px] lg:items-start">
        {/* Interactive Canvas */}
        <div
          ref={canvasRef}
          onClick={() => setSelectedId(null)}
          className={`relative mx-auto w-full select-none overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] shadow-sm touch-none ${
            floralBg ? 'aspect-[9/16] max-w-[390px]' : 'aspect-[3/4] max-w-[460px]'
          }`}
          style={{
            backgroundColor: floralBg ? (floralBg.pageBackdrop ?? '#f4ecdd') : palette.hex,
            color: floralBg ? floralBg.textColor : palette.ink,
            fontFamily,
            backgroundImage: floralBg
              ? `url(${floralBg.imageUrl})`
              : paperId === 'ruled'
                ? `repeating-linear-gradient(transparent, transparent 27px, ${palette.ink}18 28px)`
                : undefined,
            backgroundSize: floralBg ? 'cover' : undefined,
            backgroundPosition: floralBg ? 'center' : undefined,
          }}
        >
          {!floralBg && paperId === 'lace' && (
            <div
              className="pointer-events-none absolute inset-3 rounded-[var(--radius-control)] border border-dashed opacity-35"
              style={{ borderColor: palette.ink }}
              aria-hidden="true"
            />
          )}
          {!floralBg && paperId === 'eastern' && (
            <div
              className="pointer-events-none absolute inset-3 border opacity-45"
              style={{ borderColor: '#B89549' }}
              aria-hidden="true"
            />
          )}

          {/* Non-editable Letter Text Layer */}
          <div
            className={`pointer-events-none flex flex-col justify-center text-center ${
              floralBg ? 'absolute z-10 overflow-hidden' : 'relative z-10 h-full px-8 py-12'
            }`}
            style={
              floralBg
                ? {
                    top: floralBg.safeArea.top,
                    right: floralBg.safeArea.right,
                    bottom: floralBg.safeArea.bottom,
                    left: floralBg.safeArea.left,
                  }
                : undefined
            }
          >
            {config.content.title.trim() && (
              <p
                className="break-words [overflow-wrap:anywhere] text-xs uppercase tracking-[0.18em]"
                style={{ color: floralBg ? floralBg.mutedColor : palette.muted }}
              >
                {config.content.title}
              </p>
            )}
            {config.content.recipient.trim() && (
              <p
                className="mt-2 break-words [overflow-wrap:anywhere] text-base italic"
                style={{ color: floralBg ? floralBg.mutedColor : palette.muted }}
              >
                {config.content.recipient}
              </p>
            )}
            <p className="mt-3 line-clamp-6 whitespace-pre-line break-words [overflow-wrap:anywhere] text-lg leading-7">
              {config.content.body.trim() || t('sampleBody')}
            </p>
            {config.content.signature.trim() && (
              <p
                className="mt-4 break-words [overflow-wrap:anywhere] text-base italic"
                style={{ color: floralBg ? floralBg.mutedColor : palette.muted }}
              >
                — {config.content.signature}
              </p>
            )}
          </div>

          {/* Draggable Decorations */}
          {[...items]
            .sort((a, b) => a.zIndex - b.zIndex)
            .map((item) => {
              const src = resolveAssetUrl(item.assetId);
              const isSelected = item.id === selectedId;
              return (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Decoration ${item.assetId}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedId(item.id);
                  }}
                  onPointerDown={(e) => handlePointerDownItem(e, item)}
                  onPointerMove={handlePointerMoveItem}
                  onPointerUp={handlePointerUpItem}
                  onPointerCancel={handlePointerUpItem}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing ${
                    isSelected
                      ? 'ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-transparent rounded-sm'
                      : 'hover:ring-1 hover:ring-[var(--color-accent)]/60 rounded-sm'
                  }`}
                  style={{
                    left: `${item.x * 100}%`,
                    top: `${item.y * 100}%`,
                    width: `${item.width * 100}%`,
                    height: `${item.height * 100}%`,
                    zIndex: 20 + item.zIndex,
                    transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
                  }}
                >
                  {src ? (
                    <img
                      src={src}
                      alt={item.assetId}
                      draggable={false}
                      className="h-full w-full object-contain pointer-events-none"
                    />
                  ) : (
                    <span className="text-xs">{item.assetId}</span>
                  )}
                </div>
              );
            })}
        </div>

        {/* Properties Panel (Desktop side / Mobile bottom) */}
        <aside className="rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface)] p-4">
          {items.length === 0 ? (
            <div className="space-y-3 text-sm text-[var(--color-text-secondary)]">
              <p>{t('noDecorations')}</p>
              <button
                type="button"
                onClick={onGoToDecorate}
                className="w-full rounded-[var(--radius-control)] border border-[var(--color-border)] px-3 py-2 text-xs font-medium text-[var(--color-text-primary)] cursor-pointer"
              >
                + {t('editorAddMore')}
              </button>
            </div>
          ) : !selected ? (
            <p className="text-sm text-[var(--color-text-secondary)]">{t('editorSelectPrompt')}</p>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[var(--color-text-secondary)]">
                  {selected.assetId}
                </p>
                <span className="text-[11px] text-[var(--color-text-secondary)]">
                  x:{selected.x.toFixed(2)} y:{selected.y.toFixed(2)}
                </span>
              </div>

              {/* Size slider */}
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="dec-size">{t('editorSizeLabel')}</label>
                  <span>{Math.round(selected.width * 100)}%</span>
                </div>
                <input
                  id="dec-size"
                  type="range"
                  min={8}
                  max={55}
                  value={Math.round(selected.width * 100)}
                  onChange={(e) => {
                    const size = clampDecorationSize(Number(e.target.value) / 100);
                    commitWithHistory(
                      items.map((d) =>
                        d.id === selected.id ? { ...d, width: size, height: size } : d,
                      ),
                    );
                  }}
                  className="mt-1 w-full accent-[var(--color-accent)]"
                />
              </div>

              {/* Rotation slider */}
              <div>
                <div className="flex justify-between text-xs">
                  <label htmlFor="dec-rotation">{t('editorRotationLabel')}</label>
                  <span>{selected.rotation}°</span>
                </div>
                <input
                  id="dec-rotation"
                  type="range"
                  min={-180}
                  max={180}
                  value={selected.rotation}
                  onChange={(e) => {
                    const rot = clampRotation(Number(e.target.value));
                    commitWithHistory(
                      items.map((d) => (d.id === selected.id ? { ...d, rotation: rot } : d)),
                    );
                  }}
                  className="mt-1 w-full accent-[var(--color-accent)]"
                />
              </div>

              {/* Layering */}
              <div>
                <p className="mb-1.5 text-xs">{t('editorLayerLabel')}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      commitWithHistory(reorderDecorationLayer(items, selected.id, 'backward'))
                    }
                    className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs cursor-pointer"
                  >
                    {t('editorSendBack')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      commitWithHistory(reorderDecorationLayer(items, selected.id, 'forward'))
                    }
                    className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs cursor-pointer"
                  >
                    {t('editorBringFront')}
                  </button>
                </div>
              </div>

              {/* Duplicate & Delete */}
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  disabled={items.length >= 24}
                  onClick={() => {
                    const next = duplicateDecoration(items, selected.id);
                    commitWithHistory(next);
                    if (next.length > items.length) {
                      setSelectedId(next[next.length - 1].id);
                    }
                  }}
                  className="rounded-[var(--radius-control)] border border-[var(--color-border)] px-2.5 py-1.5 text-xs disabled:opacity-40 cursor-pointer"
                >
                  {t('editorDuplicate')}
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(selected.id)}
                  className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/40 px-2.5 py-1.5 text-xs text-[var(--color-danger)] cursor-pointer"
                >
                  {t('editorDelete')}
                </button>
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
