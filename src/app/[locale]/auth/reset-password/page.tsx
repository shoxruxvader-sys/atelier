'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { useSession } from '@/features/auth/SessionProvider';
import { PasswordInput } from '@/components/ui/PasswordInput';
import {
  RESET_PASSWORD_MIN_LENGTH,
  isAuthRateLimitError,
  isExpiredRecoveryError,
  parseRecoveryCallbackParams,
  validateNewPassword,
  type PasswordResetValidationError,
} from '@/lib/security/password-reset';

type ResetStatus = 'verifying' | 'ready' | 'success' | 'expired';

function stripCallbackParamsFromUrl() {
  if (typeof window === 'undefined') return;
  if (window.location.search || window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname);
  }
}

function ResetPasswordInner() {
  const t = useTranslations('auth');
  const { authConfigured, isLoading, refreshSession } = useSession();

  const [status, setStatus] = useState<ResetStatus>('verifying');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const statusRef = useRef<ResetStatus>('verifying');
  const pendingExchangeRef = useRef<{
    key: string;
    promise: Promise<boolean>;
  } | null>(null);

  const updateStatus = (next: ResetStatus) => {
    statusRef.current = next;
    setStatus(next);
  };

  useEffect(() => {
    if (isLoading || !authConfigured) return;

    let active = true;
    let hashWaitTimer: ReturnType<typeof setTimeout> | null = null;
    const supabase = createBrowserSupabaseClient();
    const params = parseRecoveryCallbackParams(window.location.search, window.location.hash);

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active || statusRef.current === 'success') return;
      if (event === 'PASSWORD_RECOVERY') {
        stripCallbackParamsFromUrl();
        updateStatus('ready');
      } else if (
        (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') &&
        session &&
        !params.errorCode &&
        statusRef.current === 'verifying'
      ) {
        stripCallbackParamsFromUrl();
        updateStatus('ready');
      }
    });

    const resolveRecoverySession = async () => {
      // 1. Explicit error returned by Supabase redirect (e.g. otp_expired)
      if (params.errorCode) {
        stripCallbackParamsFromUrl();
        if (active) updateStatus('expired');
        return;
      }

      // 2. PKCE code exchange (?code=...)
      if (params.code) {
        const { data: existing } = await supabase.auth.getSession();
        if (existing.session) {
          stripCallbackParamsFromUrl();
          if (active) updateStatus('ready');
          return;
        }

        const exchangeKey = `code:${params.code}`;
        let exchangePromise: Promise<boolean>;
        if (pendingExchangeRef.current?.key === exchangeKey) {
          exchangePromise = pendingExchangeRef.current.promise;
        } else {
          exchangePromise = supabase.auth
            .exchangeCodeForSession(params.code)
            .then(({ data, error: exchangeErr }) => Boolean(!exchangeErr && data.session))
            .catch(() => false);
          pendingExchangeRef.current = { key: exchangeKey, promise: exchangePromise };
        }

        const exchanged = await exchangePromise;
        if (!active) return;

        if (exchanged) {
          stripCallbackParamsFromUrl();
          updateStatus('ready');
          return;
        }

        const { data: rechecked } = await supabase.auth.getSession();
        if (!active) return;
        if (rechecked.session) {
          stripCallbackParamsFromUrl();
          updateStatus('ready');
        } else {
          stripCallbackParamsFromUrl();
          updateStatus('expired');
        }
        return;
      }

      // 3. Token-hash recovery link (?token_hash=...&type=recovery)
      if (params.tokenHash && params.type === 'recovery') {
        const { data: existing } = await supabase.auth.getSession();
        if (existing.session) {
          stripCallbackParamsFromUrl();
          if (active) updateStatus('ready');
          return;
        }

        const verifyKey = `otp:${params.tokenHash}`;
        let verifyPromise: Promise<boolean>;
        if (pendingExchangeRef.current?.key === verifyKey) {
          verifyPromise = pendingExchangeRef.current.promise;
        } else {
          verifyPromise = supabase.auth
            .verifyOtp({ token_hash: params.tokenHash, type: 'recovery' })
            .then(({ data, error: verifyErr }) => Boolean(!verifyErr && data.session))
            .catch(() => false);
          pendingExchangeRef.current = { key: verifyKey, promise: verifyPromise };
        }

        const verified = await verifyPromise;
        if (!active) return;

        stripCallbackParamsFromUrl();
        updateStatus(verified ? 'ready' : 'expired');
        return;
      }

      // 4. Existing session or implicit hash tokens (#access_token=...&refresh_token=...&type=recovery)
      const { data } = await supabase.auth.getSession();
      if (!active) return;

      if (data.session) {
        stripCallbackParamsFromUrl();
        updateStatus('ready');
        return;
      }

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
            .then(({ data: sessionData, error: setErr }) =>
              Boolean(!setErr && sessionData.session),
            )
            .catch(() => false);
          pendingExchangeRef.current = { key: hashKey, promise: setSessionPromise };
        }

        const established = await setSessionPromise;
        if (!active) return;

        stripCallbackParamsFromUrl();
        updateStatus(established ? 'ready' : 'expired');
        return;
      }

      if (params.hasHashAccessToken) {
        hashWaitTimer = setTimeout(async () => {
          if (!active || statusRef.current !== 'verifying') return;
          const { data: afterHash } = await supabase.auth.getSession();
          if (!active || statusRef.current !== 'verifying') return;
          stripCallbackParamsFromUrl();
          updateStatus(afterHash.session ? 'ready' : 'expired');
        }, 1200);
        return;
      }

      updateStatus('expired');
    };

    void resolveRecoverySession();

    return () => {
      active = false;
      if (hashWaitTimer) clearTimeout(hashWaitTimer);
      subscription.unsubscribe();
    };
  }, [authConfigured, isLoading]);

  const mapValidationError = (code: PasswordResetValidationError): string => {
    switch (code) {
      case 'required':
        return t('resetPasswordRequired');
      case 'too_short':
        return t('resetPasswordTooShort');
      case 'too_long':
        return t('resetPasswordTooLong');
      case 'mismatch':
        return t('resetPasswordMismatch');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateNewPassword(newPassword, confirmPassword);
    if (!validation.ok) {
      setError(mapValidationError(validation.error));
      return;
    }

    setSubmitting(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error: updateErr } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (updateErr) {
        if (isExpiredRecoveryError(updateErr)) {
          updateStatus('expired');
          return;
        }
        if (isAuthRateLimitError(updateErr)) {
          setError(t('resetRateLimited'));
          return;
        }
        setError(t('resetUpdateError'));
        return;
      }

      setNewPassword('');
      setConfirmPassword('');

      try {
        await supabase.auth.signOut();
      } catch {
        // Password is already updated; ignore sign-out cleanup failures.
      }
      await refreshSession();
      updateStatus('success');
    } catch (err) {
      if (isExpiredRecoveryError(err)) {
        updateStatus('expired');
      } else if (isAuthRateLimitError(err)) {
        setError(t('resetRateLimited'));
      } else {
        setError(t('resetUpdateError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    status === 'success'
      ? t('resetSuccessTitle')
      : status === 'expired'
        ? t('resetExpiredTitle')
        : t('resetTitle');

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

      {/* Password Reset Card with Watercolor Botanical Accent */}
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
        {status !== 'success' && status !== 'expired' && (
          <p className="mt-1.5 text-sm text-[#4A4136]">{t('resetSubtitle')}</p>
        )}

        {isLoading ? (
          <p className="mt-6 text-sm text-[#4A4136]">{t('resetVerifying')}</p>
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
        ) : status === 'verifying' ? (
          <p className="mt-6 text-sm text-[#4A4136]">{t('resetVerifying')}</p>
        ) : status === 'expired' ? (
          <div className="mt-6 space-y-4">
            <div
              role="alert"
              className="rounded-[var(--radius-control)] border border-[var(--color-danger)]/25 bg-[var(--color-danger)]/5 p-4 text-sm text-[#221D17]"
            >
              <p>{t('resetExpiredBody')}</p>
            </div>
            <Link
              href="/auth/sign-in?mode=forgot"
              className="block w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7]"
            >
              {t('resetRequestNewLink')}
            </Link>
            <Link
              href="/auth/sign-in"
              className="block w-full text-center text-xs text-[#4A4136] underline"
            >
              {t('backToSignIn')}
            </Link>
          </div>
        ) : status === 'success' ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="rounded-[var(--radius-control)] border border-[#7C5C34]/25 bg-[#F4ECDD]/60 p-4 text-sm text-[#221D17]"
            >
              <p>{t('resetSuccessBody')}</p>
            </div>
            <Link
              href="/auth/sign-in"
              className="block w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-center text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7]"
            >
              {t('backToSignIn')}
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="reset-new-password"
                className="block text-xs uppercase tracking-wider text-[#4A4136]"
              >
                {t('newPasswordLabel')}
              </label>
              <PasswordInput
                id="reset-new-password"
                required
                minLength={RESET_PASSWORD_MIN_LENGTH}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                wrapperClassName="mt-1"
                className="w-full rounded-[var(--radius-control)] border border-[#221D17]/20 bg-white px-3 py-2 text-sm text-[#221D17]"
              />
              <p className="mt-1 text-xs text-[#4A4136]/80">{t('resetPasswordHint')}</p>
            </div>

            <div>
              <label
                htmlFor="reset-confirm-password"
                className="block text-xs uppercase tracking-wider text-[#4A4136]"
              >
                {t('confirmPasswordLabel')}
              </label>
              <PasswordInput
                id="reset-confirm-password"
                required
                minLength={RESET_PASSWORD_MIN_LENGTH}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                wrapperClassName="mt-1"
                className="w-full rounded-[var(--radius-control)] border border-[#221D17]/20 bg-white px-3 py-2 text-sm text-[#221D17]"
              />
            </div>

            {error && (
              <p role="alert" className="text-xs text-[var(--color-danger)]">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7] disabled:opacity-40 cursor-pointer"
            >
              {submitting ? '…' : t('resetSubmitBtn')}
            </button>

            <Link
              href="/auth/sign-in"
              className="block w-full text-center text-xs text-[#4A4136] underline"
            >
              {t('backToSignIn')}
            </Link>
          </form>
        )}
      </div>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-14 text-sm">…</div>}>
      <ResetPasswordInner />
    </Suspense>
  );
}
