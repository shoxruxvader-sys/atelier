'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Triggers a brief (~450ms) camera-focus zoom on the tapped sticker while
 * softly blurring sibling stickers on the board. Never blocks interaction.
 */
export function useStickerFocus() {
  const [focusedId, setFocusedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const triggerFocus = useCallback((id: string) => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setFocusedId(id);
    timerRef.current = window.setTimeout(() => {
      setFocusedId(null);
    }, 480);
  }, []);

  return { focusedId, triggerFocus };
}
