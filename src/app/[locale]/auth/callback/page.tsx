'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { useSession } from '@/features/auth/SessionProvider';
import { getPostSignInRedirect } from '@/lib/security/safe-redirect';
import {
  isOAuthCancelledError,
  parseOAuthCallbackParams,
} from '@/lib/security/oauth-helpers';

type CallbackStatus = 'loading' | 'error';

function stripCallbackParamsFromUrl() {
  if (typeof window === 'undefined') return;
  if (window.location.search || window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

function AuthCallbackInner() {
  const t = useTranslations('auth');
  const router = useRouter();
  const { authConfigured, isLoading, refreshSession } = useSession();

  const [status, setStatus] = useState<CallbackStatus>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const pendingExchangeRef = useRef<{
    key: string;
    promise: Promise<boolean>;
  } | null>(null);
  const completedRef = useRef(false);

  useEffect(() => {
    if (isLoading || !authConfigured) return;

    let active = true;
    const supabase = createBrowserSupabaseClient();
    const params = parseOAuthCallbackParams(window.location.search, window.location.hash);

    const finishSignIn = async () => {
      if (completedRef.current) return;
      completedRef.current = true;

      stripCallbackParamsFromUrl();

      try {
        await fetch('/api/v1/auth/claim-guest', { method: 'POST' });
      } catch {
        // Best-effort guest draft claim; never block OAuth sign-in.
      }

      const signedInUser = await refreshSession();
      if (!active) return;

      const destination = getPostSignInRedirect(
        signedInUser?.role ?? 'customer',
        params.next,
      );
      router.replace(destination);
    };

    const failCallback = (msg: string) => {
      stripCallbackParamsFromUrl();
      if (!active) return;
      setErrorMessage(msg);
      setStatus('error');
    };

    const handleCallback = async () => {
      // 1. Explicit OAuth error returned by Google or Supabase (e.g. user cancelled)
      if (params.errorCode) {
        failCallback(
          isOAuthCancelledError(params.errorCode, params.errorDescription)
            ? t('oauthCancelled')
            : t('oauthCallbackError'),
        );
        return;
      }

      // 2. Check if a session is already active (e.g. auto-exchanged by @supabase/ssr)
      const { data: existing } = await supabase.auth.getSession();
      if (!active) return;
      if (existing.session) {
        await finishSignIn();
        return;
      }

      // 3. Exchange PKCE ?code= for a browser cookie session (deduped for StrictMode)
      if (params.code) {
        const exchangeKey = `code:${params.code}`;
        let exchangePromise: Promise<boolean>;
        if (pendingExchangeRef.current?.key === exchangeKey) {
          exchangePromise = pendingExchangeRef.current.promise;
        } else {
          exchangePromise = supabase.auth
            .exchangeCodeForSession(params.code)
            .then(({ data, error }) => Boolean(!error && data.session))
            .catch(() => false);
          pendingExchangeRef.current = { key: exchangeKey, promise: exchangePromise };
        }

        const exchanged = await exchangePromise;
        if (!active) return;

        if (exchanged) {
          await finishSignIn();
          return;
        }

        const { data: rechecked } = await supabase.auth.getSession();
        if (!active) return;
        if (rechecked.session) {
          await finishSignIn();
          return;
        }

        failCallback(t('oauthCallbackError'));
        return;
      }

      // 4. Fallback for implicit hash tokens (#access_token=...&refresh_token=...)
      if (params.hashAccessToken && params.hashRefreshToken) {
        const hashKey = `hash:${params.hashAccessToken.slice(0, 24)}`;
        let setSessionPromise: Promise<boolean>;
        if (pendingExchangeRef.current?.key === hashKey) {
          setSessionPromise = pendingExchangeRef.current.promise;
        } else {
          setSessionPromise = supabase.auth
            .setSession({
              access_token: params.hashAccessToken,
              refresh_token: params.hashRefreshToken,
            })
            .then(({ data, error }) => Boolean(!error && data.session))
            .catch(() => false);
          pendingExchangeRef.current = { key: hashKey, promise: setSessionPromise };
        }

        const established = await setSessionPromise;
        if (!active) return;
        if (established) {
          await finishSignIn();
          return;
        }
      }

      failCallback(t('oauthCallbackError'));
    };

    void handleCallback();

    return () => {
      active = false;
    };
  }, [authConfigured, isLoading, refreshSession, router, t]);

  const heading =
    status === 'error' ? t('oauthErrorTitle') : t('oauthSigningInTitle');

  return (
    <section className="relative flex min-h-[82vh] items-center justify-center overflow-hidden bg-[#420B13] px-4 py-14 sm:px-6">
      {/* White roses on deep crimson background (matching hero floral atelier) */}
      <img
        src="/assets/editorial/hero-white-roses.webp"
        alt=""
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-80"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 grid grid-cols-4 grid-rows-3"
      >
        {Array.from({ length: 12 }).map((_, i) => (
          <div
            key={i}
            className="atelier-frosted-pane border-b border-r border-[#F4ECDD]/12"
          />
        ))}
      </div>

      {/* Callback Card with Watercolor Botanical Accent */}
      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-[10px] border border-[#F4ECDD]/30 bg-[#FFFDF7]/95 p-8 shadow-[0_28px_70px_rgba(16,4,8,0.5)] backdrop-blur-md">
        <img
          src="/assets/flowers/watercolor-white-calla.webp"
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -right-5 -top-5 h-28 w-28 object-contain opacity-85"
        />

        <p className="text-xs uppercase tracking-[0.24em] text-[#7C5C34]">Atelier</p>
        <h1 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold text-[#221D17]">
          {heading}
        </h1>

        {isLoading ? (
          <p className="mt-4 text-sm text-[#4A4136]">{t('oauthCompleting')}</p>
        ) : !authConfigured ? (
          <div className="mt-6 space-y-3 rounded-[var(--radius-control)] border border-[var(--color-border)] bg-[var(--color-surface-muted)]/45 p-4 text-xs text-[var(--color-text-secondary)]">
            <p className="font-medium text-[var(--color-text-primary)]">{t('unconfiguredTitle')}</p>
            <p>{t('unconfiguredBody')}</p>
            <Link
              href="/my-creations"
              className="inline-block pt-1 text-[var(--color-accent)] underline"
            >
              {t('backToCreations')}
            </Link>
          </div>
        ) : status === 'error' ? (
          <div className="mt-6 space-y-4">
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/5 p-4 text-sm text-[#221D17]"
            >
              <p>{errorMessage ?? t('oauthCallbackError')}</p>
            </div>
            <Link
              href="/auth/sign-in"
              className="block w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7]"
            >
              {t('backToSignIn')}
            </Link>
          </div>
        ) : (
          <div className="mt-6 space-y-3" role="status" aria-live="polite">
            <p className="text-sm text-[#4A4136]">{t('oauthCompleting')}</p>
            <div className="h-1 w-full overflow-hidden rounded-full bg-[#7C5C34]/15">
              <div className="h-full w-1/2 animate-pulse rounded-full bg-[#7C5C34]/60" />
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-14 text-sm">…</div>}>
      <AuthCallbackInner />
    </Suspense>
  );
}
