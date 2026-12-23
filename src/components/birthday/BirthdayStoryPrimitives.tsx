'use client';

import React, { useEffect, useId, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';

export interface BirthdayStoryPhoto {
  id: string;
  orderIndex: number;
  url: string;
  caption: string;
  photoDate: string | null;
  width: number;
  height: number;
}

export function PhotoStrip3({
  photos,
  className = '',
}: {
  photos: BirthdayStoryPhoto[];
  className?: string;
}) {
  const slots = [photos[0] ?? null, photos[1] ?? null, photos[2] ?? null];

  return (
    <div
      className={`relative w-[108px] rounded-[3px] border border-[#E3B866]/85 bg-[#3A0A17] p-1.5 shadow-[0_14px_28px_rgba(12,2,5,0.55)] sm:w-[116px] ${className}`}
    >
      <div className="flex flex-col gap-1.5">
        {slots.map((photo, idx) => (
          <div
            key={photo?.id ?? `slot-${idx}`}
            className="relative aspect-[4/3] w-full overflow-hidden border border-[#F6ECD9]/80 bg-[#25060F]"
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
              <div className="h-full w-full bg-[#3A0A17]" aria-hidden="true" />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

export function FilmStripProgress({
  count,
  activeIndex,
  onSelect,
}: {
  count: number;
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const sprocketCount = Math.max(12, count * 4);

  return (
    <nav
      aria-label="Photo memories"
      className="bday-filmstrip-scroll mx-auto w-full max-w-[320px] overflow-x-auto rounded-[6px] bg-[#25060F] px-2 py-1.5 shadow-[0_6px_16px_rgba(12,2,5,0.45)]"
    >
      {/* Top sprocket holes */}
      <div className="mb-1 flex justify-between gap-1.5 px-1" aria-hidden="true">
        {Array.from({ length: sprocketCount }).map((_, i) => (
          <span key={`t-${i}`} className="h-[3px] w-2 shrink-0 rounded-[1px] bg-[#A97C3A]/85" />
        ))}
      </div>

      {/* Frame number slots */}
      <ol className="flex items-center justify-around gap-1">
        {Array.from({ length: count }).map((_, idx) => {
          const active = idx === activeIndex;
          const num = String(idx + 1).padStart(2, '0');
          return (
            <li key={idx} className="shrink-0">
              <button
                type="button"
                onClick={() => onSelect(idx)}
                aria-current={active ? 'step' : undefined}
                className={`bday-sans min-h-[28px] min-w-[34px] cursor-pointer rounded px-1.5 py-0.5 text-[11px] tracking-[0.12em] transition-colors ${
                  active
                    ? 'bg-[#4A0F1F] font-semibold text-[#F6ECD9] ring-1 ring-[#E3B866]/80'
                    : 'text-[#F0D9C8]/70 hover:text-[#F6ECD9]'
                }`}
              >
                {num}
              </button>
            </li>
          );
        })}
      </ol>

      {/* Bottom sprocket holes */}
      <div className="mt-1 flex justify-between gap-1.5 px-1" aria-hidden="true">
        {Array.from({ length: sprocketCount }).map((_, i) => (
          <span key={`b-${i}`} className="h-[3px] w-2 shrink-0 rounded-[1px] bg-[#A97C3A]/85" />
        ))}
      </div>
    </nav>
  );
}

export function PolaroidCard({
  photo,
  index,
  showColor,
  onToggleColor,
  reducedMotion,
  tapHint,
}: {
  photo: BirthdayStoryPhoto;
  index: number;
  showColor: boolean;
  onToggleColor: () => void;
  reducedMotion: boolean;
  tapHint: string;
}) {
  // Subtle alternating tilt matching scrapbook rhythm, flattened under reduced motion
  const tilt = reducedMotion ? '0deg' : index % 2 === 0 ? '-1.2deg' : '1.2deg';

  return (
    <div
      className="relative mx-auto w-full max-w-[292px] pt-3 sm:max-w-[312px]"
      style={{ transform: `rotate(${tilt})` }}
    >
      {/* Tilted gold washi tape at top center matching Figma 03-05 */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-1/2 z-20 h-6 w-20 -translate-x-1/2 -rotate-2 rounded-[2px] bg-[#E3B866]/95 shadow-[0_2px_6px_rgba(20,5,8,0.28)]"
      />

      <button
        type="button"
        onClick={onToggleColor}
        aria-pressed={showColor}
        aria-label={photo.caption ? `${photo.caption} — ${tapHint}` : tapHint}
        data-testid="birthday-polaroid-button"
        data-tone={showColor ? 'color' : 'sepia'}
        className="block w-full cursor-pointer rounded-[2px] bg-[#F6ECD9] p-3 pb-4 text-center shadow-[0_14px_32px_rgba(16,2,6,0.52)] transition-transform duration-300"
      >
        <div className="relative aspect-square w-full overflow-hidden bg-[#2E1A17]">
          <img
            key={photo.id}
            src={photo.url}
            alt={photo.caption || `Memory ${index + 1}`}
            loading="lazy"
            decoding="async"
            width={photo.width}
            height={photo.height}
            data-testid="birthday-polaroid-img"
            className={`bday-photo-img h-full w-full object-cover ${
              showColor ? 'bday-photo-color' : 'bday-photo-sepia'
            } ${!showColor && !reducedMotion ? 'bday-polaroid-developing' : ''}`}
          />
        </div>

        <div className="mt-3 min-h-[44px] px-1">
          {photo.caption && (
            <p className="bday-script text-[22px] leading-snug text-[#4A0F1F]">
              {photo.caption}
            </p>
          )}
          {photo.photoDate && (
            <p className="bday-sans mt-0.5 text-[10px] font-medium uppercase tracking-[0.16em] text-[#6F4B3C]">
              {photo.photoDate}
            </p>
          )}
        </div>
      </button>
    </div>
  );
}

export function RuledLetterCard({
  salutation,
  wishText,
  signoff,
}: {
  salutation: string;
  wishText: string;
  signoff: string;
}) {
  return (
    <article className="bday-ruled-paper relative mx-auto w-full max-w-[332px] rounded-[4px] py-6 pr-5 pl-10 text-left sm:max-w-[360px] sm:py-7 sm:pr-6 sm:pl-11">
      <p className="bday-script text-[26px] leading-[32px] text-[#4A0F1F]">{salutation}</p>

      <div className="bday-serif mt-2 max-h-[260px] overflow-y-auto pr-1 text-[17px] leading-[32px] whitespace-pre-wrap break-words text-[#52282D]">
        {wishText}
      </div>

      <p className="bday-script mt-6 text-[23px] leading-[32px] text-[#4A0F1F]">{signoff}</p>
    </article>
  );
}

/**
 * Native <dialog> modal following Modern Web Guidance:
 * - Opened via showModal() for native top-layer, inert backdrop, Esc & focus return.
 * - No redundant role="dialog" or aria-modal.
 * - Light dismiss fallback when pointer presses & releases outside bounds.
 */
export function BirthdayReplyDialog({
  open,
  onClose,
  token,
  senderName,
  defaultRecipientName,
  previewMode = false,
}: {
  open: boolean;
  onClose: () => void;
  token?: string;
  senderName: string;
  defaultRecipientName: string;
  previewMode?: boolean;
}) {
  const t = useTranslations('birthday');
  const titleId = useId();
  const nameId = useId();
  const msgId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);

  const [name, setName] = useState(defaultRecipientName);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setName(defaultRecipientName);
  }, [defaultRecipientName]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setError(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss pointer-outside fallback for browsers lacking closedby="any"
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };
    dialog.addEventListener('pointerdown', onDown);
    dialog.addEventListener('pointerup', onUp);
    return () => {
      dialog.removeEventListener('pointerdown', onDown);
      dialog.removeEventListener('pointerup', onUp);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setSubmitting(true);
    setError(null);

    if (previewMode || !token) {
      setSubmitting(false);
      setSent(true);
      return;
    }

    try {
      const res = await fetch(`/api/v1/public/birthday/${encodeURIComponent(token)}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderLabel: name.trim() || null,
          message: message.trim(),
        }),
      });
      if (!res.ok) {
        setError(t('replyError'));
        return;
      }
      setSent(true);
      setMessage('');
    } catch {
      setError(t('replyError'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="bday-dialog"
    >
      <div className="p-6 text-left">
        <div className="flex items-start justify-between gap-3">
          <h1 id={titleId} className="bday-script text-3xl text-[#4A0F1F]">
            {t('replyDialogTitle', { sender: senderName || '—' })}
          </h1>
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t('replyCancelBtn')}
            className="bday-sans min-h-[40px] min-w-[40px] cursor-pointer rounded-full border border-[#4A0F1F]/25 text-sm text-[#4A0F1F] hover:bg-[#4A0F1F]/10"
          >
            ✕
          </button>
        </div>

        {sent ? (
          <div className="mt-4 space-y-4">
            <div className="rounded-lg border border-[#4A0F1F]/20 bg-[#E9DAC1]/70 p-4">
              <p className="bday-serif text-lg font-semibold text-[#4A0F1F]">{t('replySentTitle')}</p>
              <p className="mt-1 text-sm text-[#52282D]">
                {t('replySentBody', { sender: senderName || '—' })}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSent(false);
                dialogRef.current?.close();
              }}
              className="bday-serif min-h-[44px] w-full cursor-pointer rounded-full bg-[#4A0F1F] px-5 py-2.5 text-base text-[#F6ECD9]"
            >
              {t('replyCancelBtn')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor={nameId}
                className="bday-sans block text-[11px] font-medium uppercase tracking-[0.14em] text-[#6F4B3C]"
              >
                {t('replyNameLabel')}
              </label>
              <input
                id={nameId}
                type="text"
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                className="bday-serif mt-1.5 min-h-[44px] w-full rounded-lg border border-[#4A0F1F]/25 bg-[#E9DAC1]/75 px-3.5 py-2 text-base text-[#4A0F1F]"
              />
            </div>

            <div>
              <label
                htmlFor={msgId}
                className="bday-sans block text-[11px] font-medium uppercase tracking-[0.14em] text-[#6F4B3C]"
              >
                {t('replyMessageLabel')}
              </label>
              <textarea
                id={msgId}
                rows={4}
                required
                maxLength={1000}
                autoFocus
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={t('replyMessagePlaceholder')}
                className="bday-serif mt-1.5 w-full rounded-lg border border-[#4A0F1F]/25 bg-[#E9DAC1]/75 px-3.5 py-2.5 text-base text-[#4A0F1F]"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-[#8A1A38]">
                {error}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                className="bday-serif min-h-[44px] cursor-pointer rounded-full border border-[#4A0F1F]/35 px-5 py-2 text-sm text-[#4A0F1F]"
              >
                {t('replyCancelBtn')}
              </button>
              <button
                type="submit"
                disabled={submitting || !message.trim()}
                className="bday-serif min-h-[44px] cursor-pointer rounded-full bg-[#E3B866] px-6 py-2 text-base font-medium text-[#25060F] disabled:opacity-45"
              >
                {submitting ? t('replySending') : t('replySubmitBtn')}
              </button>
            </div>
          </form>
        )}
      </div>
    </dialog>
  );
}
