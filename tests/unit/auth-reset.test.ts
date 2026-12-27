import { describe, expect, it } from 'vitest';
import {
  RESET_PASSWORD_MAX_LENGTH,
  RESET_PASSWORD_MIN_LENGTH,
  buildPasswordResetRedirectUrl,
  isAuthRateLimitError,
  isExpiredRecoveryError,
  normalizeResetEmail,
  parseRecoveryCallbackParams,
  validateNewPassword,
} from '@/lib/security/password-reset';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('Password reset validation helper', () => {
  it('accepts matching passwords within allowed length bounds', () => {
    expect(validateNewPassword('abcd1234', 'abcd1234')).toEqual({ ok: true });
    expect(validateNewPassword('S!rongP@ssw0rd2026', 'S!rongP@ssw0rd2026')).toEqual({
      ok: true,
    });
    const maxLen = 'a'.repeat(RESET_PASSWORD_MAX_LENGTH);
    expect(validateNewPassword(maxLen, maxLen)).toEqual({ ok: true });
  });

  it('rejects empty, too-short, too-long, and mismatched passwords', () => {
    expect(validateNewPassword('', '')).toEqual({ ok: false, error: 'required' });
    expect(
      validateNewPassword(
        'a'.repeat(RESET_PASSWORD_MIN_LENGTH - 1),
        'a'.repeat(RESET_PASSWORD_MIN_LENGTH - 1),
      ),
    ).toEqual({ ok: false, error: 'too_short' });
    expect(
      validateNewPassword(
        'a'.repeat(RESET_PASSWORD_MAX_LENGTH + 1),
        'a'.repeat(RESET_PASSWORD_MAX_LENGTH + 1),
      ),
    ).toEqual({ ok: false, error: 'too_long' });
    expect(validateNewPassword('correct-pass', 'different-pass')).toEqual({
      ok: false,
      error: 'mismatch',
    });
  });

  it('preserves whitespace when checking password equality', () => {
    expect(validateNewPassword('  passphrase', 'passphrase')).toEqual({
      ok: false,
      error: 'mismatch',
    });
    expect(validateNewPassword('my secret phrase', 'my secret phrase')).toEqual({
      ok: true,
    });
  });
});

describe('Password reset email normalization', () => {
  it('trims valid email addresses', () => {
    expect(normalizeResetEmail('  user@atelier.uz  ')).toBe('user@atelier.uz');
    expect(normalizeResetEmail('name+tag@sub.example.com')).toBe(
      'name+tag@sub.example.com',
    );
  });

  it('rejects empty, malformed, or control-character emails', () => {
    const invalid = [
      '',
      '   ',
      'not-an-email',
      'user@localhost',
      'user @atelier.uz',
      'user@atelier.uz\r\nBcc:evil@example.com',
      `${'a'.repeat(250)}@b.co`,
    ];
    for (const candidate of invalid) {
      expect(normalizeResetEmail(candidate)).toBeNull();
    }
  });
});

describe('Password reset redirect URL builder', () => {
  it('builds localized reset URLs for uz, en, and ru', () => {
    expect(buildPasswordResetRedirectUrl('https://atelier.uz', 'uz')).toBe(
      'https://atelier.uz/uz/auth/reset-password',
    );
    expect(buildPasswordResetRedirectUrl('https://atelier.uz/', 'en')).toBe(
      'https://atelier.uz/en/auth/reset-password',
    );
    expect(buildPasswordResetRedirectUrl('http://localhost:3000/any/path?x=1', 'ru')).toBe(
      'http://localhost:3000/ru/auth/reset-password',
    );
  });

  it('falls back to default locale (uz) for unsupported or traversal locale values', () => {
    expect(buildPasswordResetRedirectUrl('https://atelier.uz', 'fr')).toBe(
      'https://atelier.uz/uz/auth/reset-password',
    );
    expect(buildPasswordResetRedirectUrl('https://atelier.uz', '../admin')).toBe(
      'https://atelier.uz/uz/auth/reset-password',
    );
    expect(buildPasswordResetRedirectUrl('https://atelier.uz', '')).toBe(
      'https://atelier.uz/uz/auth/reset-password',
    );
  });

  it('rejects invalid origins and unsafe URL schemes', () => {
    for (const badOrigin of [
      '',
      '   ',
      'javascript:alert(1)',
      'data:text/html,<h1>x</h1>',
      'ftp://atelier.uz',
      '//evil.com',
    ]) {
      expect(() => buildPasswordResetRedirectUrl(badOrigin, 'uz')).toThrow();
    }
  });
});

describe('Recovery callback parameter parser', () => {
  it('extracts PKCE code from query string', () => {
    expect(parseRecoveryCallbackParams('?code=pkce-code-123', '')).toEqual({
      code: 'pkce-code-123',
      tokenHash: null,
      type: null,
      hasHashAccessToken: false,
      hashAccessToken: null,
      hashRefreshToken: null,
      errorCode: null,
      errorDescription: null,
    });
  });

  it('extracts token_hash and type=recovery from query string', () => {
    expect(
      parseRecoveryCallbackParams('?token_hash=hash-xyz&type=recovery', ''),
    ).toEqual({
      code: null,
      tokenHash: 'hash-xyz',
      type: 'recovery',
      hasHashAccessToken: false,
      hashAccessToken: null,
      hashRefreshToken: null,
      errorCode: null,
      errorDescription: null,
    });
  });

  it('detects implicit hash recovery tokens', () => {
    expect(
      parseRecoveryCallbackParams('', '#access_token=abc&refresh_token=def&type=recovery'),
    ).toEqual({
      code: null,
      tokenHash: null,
      type: 'recovery',
      hasHashAccessToken: true,
      hashAccessToken: 'abc',
      hashRefreshToken: 'def',
      errorCode: null,
      errorDescription: null,
    });
  });

  it('detects expired/denied errors from query or hash', () => {
    expect(
      parseRecoveryCallbackParams(
        '',
        '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired',
      ),
    ).toEqual({
      code: null,
      tokenHash: null,
      type: null,
      hasHashAccessToken: false,
      hashAccessToken: null,
      hashRefreshToken: null,
      errorCode: 'otp_expired',
      errorDescription: 'Email link is invalid or has expired',
    });
  });
});

describe('Recovery error classifiers', () => {
  it('identifies rate-limit errors', () => {
    expect(isAuthRateLimitError({ status: 429, message: 'Too many requests' })).toBe(true);
    expect(
      isAuthRateLimitError({
        message: 'For security purposes, you can only request this after 45 seconds.',
      }),
    ).toBe(true);
    expect(isAuthRateLimitError({ status: 400, message: 'Bad request' })).toBe(false);
  });

  it('identifies expired or invalid recovery session errors', () => {
    expect(isExpiredRecoveryError({ code: 'otp_expired', message: 'Expired' })).toBe(true);
    expect(isExpiredRecoveryError(new Error('Auth session missing!'))).toBe(true);
    expect(
      isExpiredRecoveryError(new Error('both auth code and code verifier should be non-empty')),
    ).toBe(true);
    expect(isExpiredRecoveryError(new Error('Network offline'))).toBe(false);
  });
});

describe('Auth i18n key parity', () => {
  it('matches auth keys across en, uz, and ru', () => {
    expect(Object.keys(uz.auth).sort()).toEqual(Object.keys(en.auth).sort());
    expect(Object.keys(ru.auth).sort()).toEqual(Object.keys(en.auth).sort());
  });
});
