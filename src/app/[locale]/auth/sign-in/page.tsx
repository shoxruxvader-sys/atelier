'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { useSession } from '@/features/auth/SessionProvider';
import { getPostSignInRedirect } from '@/lib/security/safe-redirect';
import {
  buildPasswordResetRedirectUrl,
  isAuthRateLimitError,
  normalizeResetEmail,
} from '@/lib/security/password-reset';
import { PasswordInput } from '@/components/ui/PasswordInput';

type AuthMode = 'signin' | 'signup' | 'forgot';

function parseAuthMode(param: string | null): AuthMode {
  if (param === 'signup') return 'signup';
  if (param === 'forgot') return 'forgot';
  return 'signin';
}

function SignInInner() {
  const t = useTranslations('auth');
  const locale = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextParam = searchParams.get('next');
  const modeParam = searchParams.get('mode');
  const { user, authConfigured, isLoading, refreshSession } = useSession();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mode, setMode] = useState<AuthMode>(() => parseAuthMode(modeParam));
  const [submitting, setSubmitting] = useState(false);
  const [forgotSent, setForgotSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (modeParam) {
      setMode(parseAuthMode(modeParam));
      setForgotSent(false);
      setError(null);
      setMessage(null);
    }
  }, [modeParam]);

  useEffect(() => {
    if (!isLoading && user) {
      router.replace(getPostSignInRedirect(user.role, nextParam));
    }
  }, [isLoading, nextParam, router, user]);

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setForgotSent(false);
    setError(null);
    setMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);

    try {
      const supabase = createBrowserSupabaseClient();
      if (mode === 'forgot') {
        const normalizedEmail = normalizeResetEmail(email);
        if (!normalizedEmail) {
          setError(t('forgotInvalidEmail'));
          return;
        }
        const redirectTo = buildPasswordResetRedirectUrl(window.location.origin, locale);
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
          normalizedEmail,
          { redirectTo },
        );
        if (resetErr) {
          if (isAuthRateLimitError(resetErr)) {
            setError(t('resetRateLimited'));
          } else {
            setError(t('resetRequestError'));
          }
          return;
        }
        setForgotSent(true);
        setMessage(t('forgotEmailSent'));
      } else if (mode === 'signin') {
        const { error: authErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (authErr) throw authErr;
        await fetch('/api/v1/auth/claim-guest', { method: 'POST' });
        const signedInUser = await refreshSession();
        const dest = getPostSignInRedirect(signedInUser?.role ?? 'customer', nextParam);
        router.push(dest);
      } else {
        const emailRedirectTo =
          typeof window !== 'undefined'
            ? `${window.location.origin}/${locale}/auth/sign-in`
            : undefined;
        const { error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: emailRedirectTo ? { emailRedirectTo } : undefined,
        });
        if (signUpErr) throw signUpErr;
        setMessage(t('signUpCheckEmail'));
      }
    } catch (err) {
      if (mode === 'forgot') {
        setError(isAuthRateLimitError(err) ? t('resetRateLimited') : t('resetRequestError'));
      } else {
        setError(err instanceof Error ? err.message : t('authError'));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'signin'
      ? t('signInTitle')
      : mode === 'signup'
        ? t('signUpTitle')
        : t('forgotTitle');

  const subtitle = mode === 'forgot' ? t('forgotSubtitle') : t('subtitle');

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

      {/* Sign-In Card with Watercolor Botanical Accent */}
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
        <p className="mt-1.5 text-sm text-[#4A4136]">{subtitle}</p>

        {isLoading ? (
          <p className="mt-6 text-sm text-[#4A4136]">…</p>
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
        ) : mode === 'forgot' && forgotSent ? (
          <div className="mt-6 space-y-4">
            <div
              role="status"
              className="rounded-[var(--radius-control)] border border-[#7C5C34]/25 bg-[#F4ECDD]/60 p-4 text-sm text-[#221D17]"
            >
              <p>{message}</p>
            </div>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className="w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7] cursor-pointer"
            >
              {t('backToSignIn')}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="auth-email-input"
                className="block text-xs uppercase tracking-wider text-[#4A4136]"
              >
                {t('emailLabel')}
              </label>
              <input
                id="auth-email-input"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-[var(--radius-control)] border border-[#221D17]/20 bg-white px-3 py-2 text-sm text-[#221D17]"
              />
            </div>

            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-password-input"
                    className="block text-xs uppercase tracking-wider text-[#4A4136]"
                  >
                    {t('passwordLabel')}
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs text-[#7C5C34] underline underline-offset-2 hover:text-[#221D17] cursor-pointer"
                    >
                      {t('forgotPasswordLink')}
                    </button>
                  )}
                </div>
                <PasswordInput
                  id="auth-password-input"
                  required
                  minLength={6}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  wrapperClassName="mt-1"
                  className="w-full rounded-[var(--radius-control)] border border-[#221D17]/20 bg-white px-3 py-2 text-sm text-[#221D17]"
                />
              </div>
            )}

            {error && (
              <p role="alert" className="text-xs text-[var(--color-danger)]">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-xs text-[var(--color-success)]">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-full bg-[#1B2438] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.16em] text-[#FFFDF7] disabled:opacity-40 cursor-pointer"
            >
              {submitting
                ? '…'
                : mode === 'signin'
                  ? t('signInBtn')
                  : mode === 'signup'
                    ? t('signUpBtn')
                    : t('forgotSubmitBtn')}
            </button>

            {mode === 'forgot' ? (
              <button
                type="button"
                onClick={() => switchMode('signin')}
                className="w-full text-center text-xs text-[#4A4136] underline cursor-pointer"
              >
                {t('backToSignIn')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode(mode === 'signin' ? 'signup' : 'signin')}
                className="w-full text-center text-xs text-[#4A4136] underline cursor-pointer"
              >
                {mode === 'signin' ? t('switchToSignUp') : t('switchToSignIn')}
              </button>
            )}
          </form>
        )}
      </div>
    </section>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-md px-4 py-14 text-sm">…</div>}>
      <SignInInner />
    </Suspense>
  );
}
