import { useEffect, useState } from 'react';
import { END_FRAME, FPS } from './timeline';

/**
 * 30 fps frame clock synced to performance.now().
 * Resets whenever `sceneKey` changes; jumps directly to END_FRAME under
 * `prefers-reduced-motion: reduce` or when `fixedFrame` is supplied (QA / MP4 export).
 */
export function useFrame(sceneKey: string, fixedFrame?: number): number {
  const [state, setState] = useState({ key: sceneKey, f: fixedFrame ?? 0 });

  useEffect(() => {
    if (typeof fixedFrame === 'number') {
      setState({ key: sceneKey, f: fixedFrame });
      return;
    }

    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setState({ key: sceneKey, f: END_FRAME });
      return;
    }

    let rafId = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const f = Math.min(END_FRAME, ((now - t0) / 1000) * FPS);
      setState({ key: sceneKey, f });
      if (f < END_FRAME) {
        rafId = requestAnimationFrame(tick);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [sceneKey, fixedFrame]);

  if (typeof fixedFrame === 'number') return fixedFrame;
  return state.key === sceneKey ? state.f : 0;
}
