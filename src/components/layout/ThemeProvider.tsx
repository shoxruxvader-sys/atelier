'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type AtelierTheme = 'ivory' | 'velvet';

interface ThemeContextValue {
  theme: AtelierTheme;
  toggleTheme: () => void;
  setTheme: (next: AtelierTheme) => void;
}

const ThemeContext = createContext<ThemeContextValue>({
  theme: 'ivory',
  toggleTheme: () => {},
  setTheme: () => {},
});

const STORAGE_KEY = 'atelier_theme_v1';

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AtelierTheme>('ivory');

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY) as AtelierTheme | null;
      if (saved === 'ivory' || saved === 'velvet') {
        setThemeState(saved);
        document.documentElement.dataset.theme = saved;
        return;
      }
      const prefersDark = window.matchMedia?.('(prefers-color-scheme: dark)').matches;
      const initial: AtelierTheme = prefersDark ? 'velvet' : 'ivory';
      setThemeState(initial);
      document.documentElement.dataset.theme = initial;
    } catch {
      document.documentElement.dataset.theme = 'ivory';
    }
  }, []);

  const setTheme = useCallback((next: AtelierTheme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme(theme === 'ivory' ? 'velvet' : 'ivory');
  }, [setTheme, theme]);

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useAtelierTheme() {
  return useContext(ThemeContext);
}
