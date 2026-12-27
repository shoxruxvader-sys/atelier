'use client';

import React, { useEffect, useRef, useState } from 'react';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * Progressive-enhancement scroll reveal:
 * - Content renders visible by default (opacity: 1) in SSR and when JS is disabled.
 * - Uses ONLY IntersectionObserver (rootMargin: 300px) with zero synchronous layout
 *   reads (no getBoundingClientRect on mount) so hydration stays reflow-free.
 * - Elements strictly >300px below viewport transition smoothly in 220ms (0ms delay)
 *   using transform + opacity only, and respect prefers-reduced-motion.
 */
export function ScrollReveal({ children, className }: ScrollRevealProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'idle' | 'pending' | 'visible'>('idle');

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof window === 'undefined' || typeof IntersectionObserver === 'undefined') {
      return;
    }
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let initialized = false;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (initialized) {
              setState('visible');
            }
            observer.unobserve(entry.target);
          } else if (!initialized && entry.boundingClientRect.top > 0) {
            // Strictly below the 300px pre-trigger zone on first observation
            setState('pending');
          }
          initialized = true;
        }
      },
      {
        rootMargin: '300px 0px 300px 0px',
        threshold: 0.01,
      },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      data-reveal-state={state === 'idle' ? undefined : state}
      className={className ? `atelier-reveal ${className}` : 'atelier-reveal'}
    >
      {children}
    </div>
  );
}
