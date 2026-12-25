'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useLocale } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import type { CreationConfig } from '@/lib/validation/creation';
import { buildDefaultWeddingConfig } from '@/lib/invitation/wedding-config';
import type { AppLocale } from '@/i18n/routing';

export type SaveState = 'idle' | 'unsaved' | 'saving' | 'saved' | 'offline' | 'conflict';

interface ConflictInfo {
  serverVersion: number;
  serverConfig: CreationConfig;
}

interface CreationContextValue {
  creationId: string | null;
  version: number;
  config: CreationConfig | null;
  saveState: SaveState;
  isLoading: boolean;
  error: string | null;
  conflict: ConflictInfo | null;
  updateConfig: (patch: Partial<CreationConfig>) => void;
  /** Resolves true only once the latest edits are stored on the server. */
  saveNow: () => Promise<boolean>;
  resolveConflict: (choice: 'keep-mine' | 'load-server') => Promise<void>;
  startNewDraft: () => Promise<void>;
}

const CreationContext = createContext<CreationContextValue | null>(null);

const ACTIVE_ID_KEY = 'atelier_active_creation_id';
const offlineKey = (id: string) => `atelier_offline_draft_${id}`;

export function CreationProvider({ children }: { children: React.ReactNode }) {
  const locale = useLocale() as AppLocale;
  const searchParams = useSearchParams();

  const [creationId, setCreationId] = useState<string | null>(null);
  const [version, setVersion] = useState<number>(1);
  const [config, setConfig] = useState<CreationConfig | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('idle');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState<ConflictInfo | null>(null);

  const debounceRef = useRef<number | null>(null);
  const latestConfigRef = useRef<CreationConfig | null>(null);
  const latestVersionRef = useRef<number>(1);
  const creationIdRef = useRef<string | null>(null);

  // Saves run one at a time; editRef tells whether edits arrived mid-save.
  const queueRef = useRef<Promise<boolean>>(Promise.resolve(true));
  const editRef = useRef(0);

  latestConfigRef.current = config;
  latestVersionRef.current = version;
  creationIdRef.current = creationId;

  const createFreshDraft = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/creations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'letter',
          locale,
          occasion: searchParams.get('occasion') || undefined,
          collectionId: searchParams.get('collection') || undefined,
          templateId: searchParams.get('template') || undefined,
        }),
      });
      if (!res.ok) throw new Error('Could not initialize draft');
      const data = await res.json();
      setCreationId(data.id);
      setVersion(data.version);
      setConfig(data.config);
      setSaveState('saved');
      setConflict(null);
      sessionStorage.setItem(ACTIVE_ID_KEY, data.id);
    } catch {
      setError('Could not start a new draft. Please check your connection.');
    } finally {
      setIsLoading(false);
    }
  }, [locale, searchParams]);

  const queryDraftId = searchParams.get('draftId') || searchParams.get('id');
  const queryOccasion = searchParams.get('occasion');
  const queryCollection = searchParams.get('collection');
  const queryTemplate = searchParams.get('template');
  const initializedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      // If an explicit draftId / id is in the URL and already loaded, do nothing
      if (queryDraftId && creationIdRef.current === queryDraftId) {
        return;
      }

      // If no explicit draftId changed and we already have a loaded creation, skip
      if (!queryDraftId && initializedRef.current && creationIdRef.current) {
        setIsLoading(false);
        return;
      }

      const hasTemplateStarter = Boolean(queryCollection || queryTemplate || queryOccasion);
      const requestedId =
        queryDraftId || (!hasTemplateStarter ? sessionStorage.getItem(ACTIVE_ID_KEY) : null);

      if (requestedId) {
        setIsLoading(true);
        try {
          const res = await fetch(`/api/v1/creations/${encodeURIComponent(requestedId)}`);
          if (res.ok) {
            const data = await res.json();
            if (cancelled) return;
            // If user clicked "Create a letter" (no explicit draftId) after publishing,
            // start a fresh draft instead of reloading the already-published letter.
            if (!queryDraftId && data.status === 'published') {
              await createFreshDraft();
              if (!cancelled) initializedRef.current = true;
              return;
            }
            let resolvedConfig: CreationConfig = data.config;
            let resolvedSaveState: SaveState = 'saved';
            try {
              const cachedRaw = localStorage.getItem(offlineKey(data.id));
              if (cachedRaw) {
                const parsedCached = JSON.parse(cachedRaw) as CreationConfig;
                if (parsedCached && parsedCached.schemaVersion === 1) {
                  resolvedConfig = parsedCached;
                  resolvedSaveState = 'unsaved';
                }
              }
            } catch {
              // ignore malformed local cache
            }
            setCreationId(data.id);
            setVersion(data.version);
            setConfig(resolvedConfig);
            setSaveState(resolvedSaveState);
            setConflict(null);
            sessionStorage.setItem(ACTIVE_ID_KEY, data.id);
            initializedRef.current = true;
            setIsLoading(false);
            return;
          }
        } catch {
          // Fall through to create a new draft if recovery fails
        }
      }
      if (!cancelled) {
        await createFreshDraft();
        if (!cancelled) initializedRef.current = true;
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, [createFreshDraft, queryCollection, queryDraftId, queryOccasion, queryTemplate]);

  const saveOnce = useCallback(async (): Promise<boolean> => {
    const id = creationIdRef.current;
    const currentConfig = latestConfigRef.current;
    if (!id || !currentConfig) return false;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setSaveState('offline');
      return false;
    }

    const sentEdit = editRef.current;
    setSaveState('saving');
    setError(null);
    try {
      const res = await fetch(`/api/v1/creations/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          expectedVersion: latestVersionRef.current,
          title: currentConfig.content.title,
          config: currentConfig,
        }),
      });
      // The user switched drafts while this request was in flight.
      if (creationIdRef.current !== id) return false;

      if (res.status === 409) {
        const errBody = await res.json();
        const details = errBody?.error?.details;
        setConflict({
          serverVersion: details?.serverVersion ?? latestVersionRef.current + 1,
          serverConfig: details?.serverConfig ?? currentConfig,
        });
        setSaveState('conflict');
        return false;
      }

      if (!res.ok) throw new Error('Save failed');

      const data = await res.json();
      latestVersionRef.current = data.version;
      setVersion(data.version);
      setConflict(null);
      if (editRef.current !== sentEdit) {
        // Newer edits exist: keep the local backup and stay "unsaved".
        setSaveState('unsaved');
        return true;
      }
      setSaveState('saved');
      try {
        localStorage.removeItem(offlineKey(id));
      } catch {
        // ignore
      }
      return true;
    } catch {
      setSaveState('offline');
      return false;
    }
  }, []);

  const persistToServer = useCallback((): Promise<boolean> => {
    queueRef.current = queueRef.current.then(saveOnce, saveOnce);
    return queueRef.current;
  }, [saveOnce]);

  const updateConfig = useCallback(
    (patch: Partial<CreationConfig>) => {
      editRef.current += 1;
      setConfig((prev) => {
        if (!prev) return prev;
        const next: CreationConfig = {
          ...prev,
          ...patch,
          design: { ...prev.design, ...patch.design },
          stationery: { ...prev.stationery, ...patch.stationery },
          content: { ...prev.content, ...patch.content },
          music: { ...prev.music, ...patch.music },
          opening: { ...prev.opening, ...patch.opening },
          decorations: patch.decorations ?? prev.decorations,
          ...(prev.wedding || patch.wedding
            ? {
                wedding: {
                  ...buildDefaultWeddingConfig(patch.locale ?? prev.locale ?? 'en'),
                  ...prev.wedding,
                  ...patch.wedding,
                },
              }
            : {}),
        };
        if (creationIdRef.current) {
          try {
            localStorage.setItem(offlineKey(creationIdRef.current), JSON.stringify(next));
          } catch {
            // ignore
          }
        }
        return next;
      });

      setSaveState((prev) => (prev === 'conflict' ? 'conflict' : 'unsaved'));
      if (debounceRef.current) window.clearTimeout(debounceRef.current);
      debounceRef.current = window.setTimeout(() => {
        persistToServer();
      }, 800);
    },
    [persistToServer]
  );

  const saveNow = useCallback(async () => {
    if (debounceRef.current) window.clearTimeout(debounceRef.current);
    return persistToServer();
  }, [persistToServer]);

  const resolveConflict = useCallback(
    async (choice: 'keep-mine' | 'load-server') => {
      if (!conflict) return;
      if (choice === 'load-server') {
        setConfig(conflict.serverConfig);
        setVersion(conflict.serverVersion);
        setConflict(null);
        setSaveState('saved');
        // Drop the discarded local copy, or a reload would bring it back.
        try {
          if (creationId) localStorage.removeItem(offlineKey(creationId));
        } catch {
          // ignore
        }
      } else {
        latestVersionRef.current = conflict.serverVersion;
        setVersion(conflict.serverVersion);
        setConflict(null);
        await persistToServer();
      }
    },
    [conflict, creationId, persistToServer]
  );

  useEffect(() => {
    const onOnline = () => {
      if (saveState === 'offline' || saveState === 'unsaved') {
        persistToServer();
      }
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [saveState, persistToServer]);

  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (saveState === 'unsaved' || saveState === 'saving') {
        e.preventDefault();
      }
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [saveState]);

  return (
    <CreationContext.Provider
      value={{
        creationId,
        version,
        config,
        saveState,
        isLoading,
        error,
        conflict,
        updateConfig,
        saveNow,
        resolveConflict,
        startNewDraft: createFreshDraft,
      }}
    >
      {children}
    </CreationContext.Provider>
  );
}

export function useCreation() {
  const ctx = useContext(CreationContext);
  if (!ctx) {
    throw new Error('useCreation must be used inside CreationProvider');
  }
  return ctx;
}
