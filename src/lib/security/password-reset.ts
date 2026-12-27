import type { AppLocale } from '@/i18n/routing';

export const RESET_PASSWORD_MIN_LENGTH = 8;
export const RESET_PASSWORD_MAX_LENGTH = 128;

const SUPPORTED_LOCALES: readonly AppLocale[] = ['uz', 'en', 'ru'];
const DEFAULT_LOCALE: AppLocale = 'uz';
const MAX_EMAIL_LENGTH = 254;
const SIMPLE_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type PasswordResetValidationError =
  | 'required'
  | 'too_short'
  | 'too_long'
  | 'mismatch';

export type PasswordResetValidationResult =
  | { ok: true }
  | { ok: false; error: PasswordResetValidationError };

/**
 * Validates a new password and its confirmation for the password reset flow.
 * Does not trim passwords so intentional whitespace in passphrases is preserved.
 */
export function validateNewPassword(
  newPassword: string,
  confirmPassword: string,
): PasswordResetValidationResult {
  if (!newPassword) {
    return { ok: false, error: 'required' };
  }
  if (newPassword.length < RESET_PASSWORD_MIN_LENGTH) {
    return { ok: false, error: 'too_short' };
  }
  if (newPassword.length > RESET_PASSWORD_MAX_LENGTH) {
    return { ok: false, error: 'too_long' };
  }
  if (newPassword !== confirmPassword) {
    return { ok: false, error: 'mismatch' };
  }
  return { ok: true };
}

/**
 * Normalizes and validates an email address before calling resetPasswordForEmail.
 * Returns the trimmed email string, or null if malformed.
 */
export function normalizeResetEmail(rawEmail: string): string | null {
  if (typeof rawEmail !== 'string') return null;
  const trimmed = rawEmail.trim();
  if (!trimmed || trimmed.length > MAX_EMAIL_LENGTH) return null;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return null;
  if (!SIMPLE_EMAIL_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Builds a strictly same-origin password recovery redirect URL for a supported locale.
 * Rejects non-HTTP(S) origins and coerces unknown locales to Atelier's default locale (`uz`).
 */
export function buildPasswordResetRedirectUrl(
  origin: string,
  locale: string,
): string {
  if (typeof origin !== 'string' || !origin.trim()) {
    throw new Error('A valid http(s) origin is required to build a reset redirect URL.');
  }

  let parsed: URL;
  try {
    parsed = new URL(origin.trim());
  } catch {
    throw new Error('Invalid origin for password reset redirect URL.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Unsupported protocol for password reset redirect URL.');
  }

  const safeLocale: AppLocale = SUPPORTED_LOCALES.includes(locale as AppLocale)
    ? (locale as AppLocale)
    : DEFAULT_LOCALE;

  return `${parsed.origin}/${safeLocale}/auth/reset-password`;
}

export interface RecoveryCallbackParams {
  code: string | null;
  tokenHash: string | null;
  type: string | null;
  hasHashAccessToken: boolean;
  hashAccessToken: string | null;
  hashRefreshToken: string | null;
  errorCode: string | null;
  errorDescription: string | null;
}

/**
 * Extracts Supabase password recovery callback parameters from URL search and hash.
 * Supports PKCE (`?code=`), OTP token hash (`?token_hash=&type=recovery`),
 * implicit hash (`#access_token=&refresh_token=&type=recovery`), and error redirects.
 */
export function parseRecoveryCallbackParams(
  search: string,
  hash: string,
): RecoveryCallbackParams {
  const cleanSearch = search.startsWith('?') ? search.slice(1) : search;
  const cleanHash = hash.startsWith('#') ? hash.slice(1) : hash;

  const queryParams = new URLSearchParams(cleanSearch);
  const hashParams = new URLSearchParams(cleanHash);

  const nonEmpty = (val: string | null): string | null => {
    const trimmed = val?.trim();
    return trimmed ? trimmed : null;
  };

  const hashAccessToken = nonEmpty(hashParams.get('access_token'));
  const hashRefreshToken = nonEmpty(hashParams.get('refresh_token'));

  return {
    code: nonEmpty(queryParams.get('code')),
    tokenHash: nonEmpty(queryParams.get('token_hash')),
    type: nonEmpty(queryParams.get('type')) ?? nonEmpty(hashParams.get('type')),
    hasHashAccessToken: Boolean(hashAccessToken),
    hashAccessToken,
    hashRefreshToken,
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

function readErrorStatusAndMessage(err: unknown): {
  status: number | null;
  code: string;
  message: string;
} {
  if (!err || typeof err !== 'object') {
    return { status: null, code: '', message: typeof err === 'string' ? err : '' };
  }
  const record = err as Record<string, unknown>;
  const status = typeof record.status === 'number' ? record.status : null;
  const code = typeof record.code === 'string' ? record.code : '';
  const message = typeof record.message === 'string' ? record.message : '';
  return { status, code, message };
}

export function isAuthRateLimitError(err: unknown): boolean {
  const { status, code, message } = readErrorStatusAndMessage(err);
  if (status === 429) return true;
  if (/over_email_send_rate_limit|over_request_rate_limit/i.test(code)) return true;
  return /rate limit|too many requests|for security purposes, you can only request this after/i.test(
    message,
  );
}

export function isExpiredRecoveryError(err: unknown): boolean {
  const { code, message } = readErrorStatusAndMessage(err);
  if (/otp_expired|flow_state_expired|flow_state_not_found|bad_code_verifier/i.test(code)) {
    return true;
  }
  return /expired|invalid.*(token|code|link|otp)|code verifier|flow state|auth session missing/i.test(
    message,
  );
}
