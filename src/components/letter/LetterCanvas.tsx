'use client';

import React from 'react';
import type { CreationConfig } from '@/lib/validation/creation';
import { resolveAssetUrl } from '@/lib/catalog/assets';
import { getLetterBackground } from '@/components/stationery/letter-backgrounds';
import { getFontFamily, getPaperPalette } from '@/components/stationery/StationeryPreview';

export type DecorationElement = CreationConfig['decorations'][number];

/**
 * Deterministic text scale factor for long messages — identical in editor,
 * live preview, and final shared letter so wrapping and fit match 1:1.
 */
export function getBodyTextScale(bodyLength: number): number {
  if (bodyLength > 700) return 0.66;
  if (bodyLength > 420) return 0.76;
  if (bodyLength > 200) return 0.88;
  return 1;
}

export interface LetterCanvasEditorBindings {
  canvasRef: React.RefObject<HTMLDivElement | null>;
  selectedId: string | null;
  onClearSelection: () => void;
  onSelect: (id: string) => void;
  onPointerDownItem: (e: React.PointerEvent<HTMLDivElement>, item: DecorationElement) => void;
  onPointerMoveItem: (e: React.PointerEvent<HTMLDivElement>) => void;
  onPointerUpItem: (e: React.PointerEvent<HTMLDivElement>) => void;
}

export interface LetterCanvasProps {
  config: CreationConfig;
  fallbackGreeting?: string;
  fallbackBody?: string;
  fallbackSignature?: string;
  /** Enable subtle crossfade + slow Ken Burns on floral backgrounds (non-editor views) */
  animateBackground?: boolean;
  /** Optional editor bindings — adds drag & selection rings without changing geometry */
  editor?: LetterCanvasEditorBindings;
  className?: string;
}

/**
 * Single shared 3:4 letter canvas used by the Arrange editor, Live Preview,
 * Preview step, and Final recipient page.
 *
 * Coordinate & scaling rules (identical everywhere):
 * - Fixed 3:4 aspect ratio with CSS container-query sizing (`cqw`) so text,
 *   padding, and spacing scale identically with card width across all viewports.
 * - Decoration `x` and `y` are the CENTER of the decoration as a fraction (0..1)
 *   of card width / height.
 * - Decoration size is a fraction of card width (`width: width * 100%`, 1:1 box).
 * - Centering transform `translate(-50%, -50%)` is applied ONCE.
 * - Text layer sits above decorations (`z-30` vs `z-10`) as a safety net.
 */
export function LetterCanvas({
  config,
  fallbackGreeting,
  fallbackBody,
  fallbackSignature,
  animateBackground = false,
  editor,
  className = '',
}: LetterCanvasProps) {
  const palette = getPaperPalette(config.stationery.paperColor);
  const paperId = config.stationery.paperId || 'classic';
  const floralBg = getLetterBackground(paperId);
  const fontFamily = getFontFamily(config.stationery.fontId);

  const title = config.content.title.trim();
  const greeting = config.content.recipient.trim() || fallbackGreeting || '';
  const body = config.content.body.trim() || fallbackBody || '';
  const signature = config.content.signature.trim() || fallbackSignature || '';

  const textScale = getBodyTextScale(body.length);
  const textColor = floralBg ? floralBg.textColor : palette.ink;
  const mutedColor = floralBg ? floralBg.mutedColor : palette.muted;
  const isInteractive = Boolean(editor);

  const sortedDecorations = [...config.decorations].sort((a, b) => a.zIndex - b.zIndex);

  const cardInner = (
    <div
      ref={editor?.canvasRef}
      data-testid="letter-canvas"
      data-letter-template={floralBg?.id ?? paperId}
      onClick={editor ? () => editor.onClearSelection() : undefined}
      className={`relative aspect-[3/4] w-full overflow-hidden rounded-[var(--radius-card)] border border-[var(--color-border)] shadow-[var(--shadow-card)] ${
        isInteractive ? 'select-none touch-none' : ''
      } ${className}`}
      style={{
        containerType: 'inline-size',
        backgroundColor: floralBg ? (floralBg.pageBackdrop ?? '#f4ecdd') : palette.hex,
        color: textColor,
        fontFamily,
        backgroundImage:
          !floralBg && paperId === 'ruled'
            ? `repeating-linear-gradient(transparent, transparent 6.5cqw, ${palette.ink}18 6.8cqw)`
            : undefined,
      }}
    >
      {/* Background Layer (z-0) */}
      {floralBg && (
        <div
          key={floralBg.id}
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 overflow-hidden ${
            animateBackground ? 'atelier-bg-crossfade' : ''
          }`}
        >
          <div
            className={`h-full w-full bg-cover bg-center ${
              animateBackground ? 'atelier-ken-burns' : ''
            }`}
            style={{ backgroundImage: `url(${floralBg.imageUrl})` }}
          />
        </div>
      )}

      {!floralBg && paperId === 'lace' && (
        <div
          className="pointer-events-none absolute inset-[3%] z-0 rounded-[var(--radius-control)] border border-dashed opacity-35"
          style={{ borderColor: palette.ink }}
          aria-hidden="true"
        />
      )}
      {!floralBg && paperId === 'eastern' && (
        <div
          className="pointer-events-none absolute inset-[3%] z-0 border opacity-45"
          style={{ borderColor: '#B89549' }}
          aria-hidden="true"
        />
      )}

      {/* Decorations Layer (z-10..25, always below text layer z-30) */}
      {sortedDecorations.map((item) => {
        const src = resolveAssetUrl(item.assetId, item.assetUrl);
        const isSelected = editor?.selectedId === item.id;

        const baseStyle: React.CSSProperties = {
          left: `${item.x * 100}%`,
          top: `${item.y * 100}%`,
          width: `${item.width * 100}%`,
          aspectRatio: '1 / 1',
          zIndex: 10 + Math.min(item.zIndex, 15),
          // Single centering transform — NEVER combined with Tailwind -translate-x/y-1/2
          transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
        };

        if (editor) {
          return (
            <div
              key={item.id}
              data-testid="letter-decoration"
              data-decoration-id={item.id}
              role="button"
              tabIndex={0}
              aria-label={`Decoration ${item.assetId}`}
              onClick={(e) => {
                e.stopPropagation();
                editor.onSelect(item.id);
              }}
              onPointerDown={(e) => editor.onPointerDownItem(e, item)}
              onPointerMove={editor.onPointerMoveItem}
              onPointerUp={editor.onPointerUpItem}
              onPointerCancel={editor.onPointerUpItem}
              className={`absolute cursor-grab active:cursor-grabbing ${
                isSelected
                  ? 'rounded-sm ring-2 ring-[var(--color-accent)] ring-offset-2 ring-offset-transparent'
                  : 'rounded-sm hover:ring-1 hover:ring-[var(--color-accent)]/60'
              }`}
              style={baseStyle}
            >
              {src ? (
                <img
                  src={src}
                  alt={item.assetId}
                  draggable={false}
                  className="pointer-events-none h-full w-full object-contain"
                />
              ) : (
                <span className="text-xs">{item.assetId}</span>
              )}
            </div>
          );
        }

        if (!src) return null;
        return (
          <img
            key={item.id}
            data-testid="letter-decoration"
            data-decoration-id={item.id}
            src={src}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute object-contain"
            style={baseStyle}
          />
        );
      })}

      {/* Text Layer (z-30, always above decorations; pointer-events-none in editor so corner dragging works smoothly) */}
      <div
        data-testid="letter-text-layer"
        className={`absolute z-30 flex flex-col overflow-x-hidden overflow-y-auto overscroll-contain text-center ${
          isInteractive ? 'pointer-events-none' : ''
        }`}
        style={
          floralBg
            ? {
                top: floralBg.safeArea.top,
                right: floralBg.safeArea.right,
                bottom: floralBg.safeArea.bottom,
                left: floralBg.safeArea.left,
              }
            : {
                top: '15%',
                right: '15%',
                bottom: '15%',
                left: '15%',
              }
        }
      >
        <div className="my-auto min-w-0">
          {title && (
            <p
              className="break-words [overflow-wrap:anywhere] uppercase tracking-[0.18em]"
              style={{
                color: mutedColor,
                fontSize: `${3.0 * textScale}cqw`,
                lineHeight: 1.4,
              }}
            >
              {title}
            </p>
          )}
          {greeting && (
            <p
              className="break-words [overflow-wrap:anywhere] italic"
              style={{
                color: mutedColor,
                marginTop: title ? `${2.2 * textScale}cqw` : 0,
                fontSize: `${3.8 * textScale}cqw`,
                lineHeight: 1.4,
              }}
            >
              {greeting}
            </p>
          )}
          {body && (
            <p
              className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]"
              style={{
                marginTop: title || greeting ? `${3.0 * textScale}cqw` : 0,
                fontSize: `${4.1 * textScale}cqw`,
                lineHeight: 1.58,
              }}
            >
              {body}
            </p>
          )}
          {signature && (
            <p
              className="break-words [overflow-wrap:anywhere] italic"
              style={{
                color: mutedColor,
                marginTop: `${3.8 * textScale}cqw`,
                fontSize: `${3.8 * textScale}cqw`,
                lineHeight: 1.4,
              }}
            >
              — {signature}
            </p>
          )}
        </div>
      </div>
    </div>
  );

  if (floralBg?.pageBackdrop) {
    return (
      <div
        className="w-full rounded-[20px] p-2.5 sm:p-4 transition-colors duration-400"
        style={{ backgroundColor: floralBg.pageBackdrop }}
      >
        {cardInner}
      </div>
    );
  }

  return cardInner;
}
