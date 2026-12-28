import type { AppLocale } from '@/i18n/routing';
import { sanitizeNextPath } from '@/lib/security/safe-redirect';

const SUPPORTED_LOCALES: readonly AppLocale[] = ['uz', 'en', 'ru'];
const DEFAULT_LOCALE: AppLocale = 'uz';

/**
 * Returns whether the Google OAuth button should be displayed on the sign-in screen.
 * Enabled by default whenever Supabase Auth is configured; hidden cleanly only when
 * `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === 'false'`.
 */
export function isGoogleAuthEnabled(
  envValue: string | undefined = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED,
): boolean {
  return envValue?.trim().toLowerCase() !== 'false';
}

/**
 * Builds a strictly same-origin OAuth callback URL for a supported Atelier locale,
 * optionally forwarding a validated same-site relative `next` path.
 * Never allows open redirects or unsupported URL schemes.
 */
export function buildOAuthCallbackUrl(
  origin: string,
  locale: string,
  nextParam?: string | null,
): string {
  if (typeof origin !== 'string' || !origin.trim()) {
    throw new Error('A valid http(s) origin is required to build an OAuth callback URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(origin.trim());
  } catch {
    throw new Error('Invalid origin for OAuth callback URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported protocol for OAuth callback URL.');
  }

  const safeLocale: AppLocale = SUPPORTED_LOCALES.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : DEFAULT_LOCALE;

  const callbackUrl = new URL(`/${safeLocale}/auth/callback`, parsed.origin);

  const safeNext = sanitizeNextPath(nextParam, '');
  if (safeNext && !/^\/auth\/callback(?:[/?#]|$)/.test(safeNext)) {
    callbackUrl.searchParams.set('next', safeNext);
  }

  return callbackUrl.toString();
}

export interface OAuthCallbackParams {
  code: string | null;
  next: string | null;
  hashAccessToken: string | null;
  hashRefreshToken: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

/**
 * Parses Supabase OAuth redirect parameters from URL query and hash fragments.
 */
export function parseOAuthCallbackParams(
  search: string,
  hash: string,
): OAuthCallbackParams {
  const cleanSearch = search.startsWith('?') ? search.slice(1) : search;
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;

  const queryParams = new URLSearchParams(cleanSearch);
  const hashParams = new URLSearchParams(cleanHash);

  const nonEmpty = (val: string | null): string | null => {
    const trimmed = val?.trim();
    return trimmed ? trimmed : null;
  };

  return {
    code: nonEmpty(queryParams.get('code')),
    next: nonEmpty(queryParams.get('next')),
    hashAccessToken: nonEmpty(hashParams.get('access_token')),
    hashRefreshToken: nonEmpty(hashParams.get('refresh_token')),
    errorCode:
      nonEmpty(queryParams.get('error_code')) ??
      nonEmpty(hashParams.get('error_code')) ??
      nonEmpty(queryParams.get('error')) ??
      nonEmpty(hashParams.get('error')),
    errorDescription:
      nonEmpty(queryParams.get('error_description')) ??
      nonEmpty(hashParams.get('error_description')),
  };
}

function readOAuthErrorText(err: unknown): { code: string; message: string } {
  if (!err || typeof err !== 'object') {
    return { code: '', message: typeof err === 'string' ? err : '' };
  }
  const record = err as Record<string, unknown>;
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message : '';
  return { code, message };
}

/**
 * Identifies Supabase errors indicating the Google OAuth provider is not enabled yet.
 */
export function isOAuthProviderDisabledError(err: unknown): boolean {
  const { code, message } = readOAuthErrorText(err);
  if (/provider_disabled/i.test(code)) return true;
  return /unsupported provider|provider is not enabled/i.test(message);
}

/**
 * Identifies OAuth errors caused by the user cancelling Google consent.
 */
export function isOAuthCancelledError(
  errorCode: string | null,
  errorDescription: string | null,
): boolean {
  const combined = `${errorCode ?? ''} ${errorDescription ?? ''}`;
  return /access_denied|user_cancelled|cancelled|canceled/i.test(combined);
}
