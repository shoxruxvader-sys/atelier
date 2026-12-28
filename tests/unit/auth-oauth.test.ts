import { describe, expect, it } from 'vitest';
import {
  buildOAuthCallbackUrl,
  isGoogleAuthEnabled,
  isOAuthCancelledError,
  isOAuthProviderDisabledError,
  parseOAuthCallbackParams,
} from '@/lib/security/oauth-helpers';
import en from '../../messages/en.json';
import uz from '../../messages/uz.json';
import ru from '../../messages/ru.json';

describe('OAuth callback URL builder', () => {
  it('builds localized callback URLs without next param when absent', () => {
    expect(buildOAuthCallbackUrl('https://atelier.uz', 'uz')).toBe(
      'https://atelier.uz/uz/auth/callback',
    );
    expect(buildOAuthCallbackUrl('https://atelier.uz/', 'en', null)).toBe(
      'https://atelier.uz/en/auth/callback',
    );
    expect(buildOAuthCallbackUrl('http://localhost:3000/any/path?foo=1', 'ru', '')).toBe(
      'http://localhost:3000/ru/auth/callback',
    );
  });

  it('preserves valid same-site relative next paths and normalizes locale prefixes', () => {
    expect(buildOAuthCallbackUrl('https://atelier.uz', 'uz', '/admin')).toBe(
      'https://atelier.uz/uz/auth/callback?next=%2Fadmin',
    );
    expect(buildOAuthCallbackUrl('https://atelier.uz', 'en', '/uz/admin')).toBe(
      'https://atelier.uz/en/auth/callback?next=%2Fadmin',
    );
    expect(
      buildOAuthCallbackUrl('https://atelier.uz', 'ru', '/create/content?draftId=abc'),
    ).toBe(
      'https://atelier.uz/ru/auth/callback?next=%2Fcreate%2Fcontent%3FdraftId%3Dabc',
    );
  });

  it('strips open-redirect and malicious next payloads', () => {
    const malicious = [
      '//evil.com',
      '///evil.com',
      'https://evil.com/admin',
      'http://evil.com',
      '/\\evil.com',
      '/%5cevil.com',
      'javascript:alert(1)',
      '/javascript:alert(1)',
      'data:text/html,<h1>x</h1>',
      '/admin\r\nSet-Cookie: a=1',
      'admin',
    ];
    for (const badNext of malicious) {
      expect(buildOAuthCallbackUrl('https://atelier.uz', 'uz', badNext)).toBe(
        'https://atelier.uz/uz/auth/callback',
      );
    }
  });

  it('omits self-referential /auth/callback next paths to prevent redirect loops', () => {
    expect(buildOAuthCallbackUrl('https://atelier.uz', 'uz', '/auth/callback')).toBe(
      'https://atelier.uz/uz/auth/callback',
    );
    expect(
      buildOAuthCallbackUrl('https://atelier.uz', 'en', '/en/auth/callback?code=123'),
    ).toBe('https://atelier.uz/en/auth/callback');
  });

  it('normalizes unsupported or traversal locale values to default locale (uz)', () => {
    expect(buildOAuthCallbackUrl('https://atelier.uz', 'fr', '/my-creations')).toBe(
      'https://atelier.uz/uz/auth/callback?next=%2Fmy-creations',
    );
    expect(buildOAuthCallbackUrl('https://atelier.uz', '../admin')).toBe(
      'https://atelier.uz/uz/auth/callback',
    );
    expect(buildOAuthCallbackUrl('https://atelier.uz', '')).toBe(
      'https://atelier.uz/uz/auth/callback',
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
      expect(() => buildOAuthCallbackUrl(badOrigin, 'uz')).toThrow();
    }
  });
});

describe('Google OAuth feature flag and callback helpers', () => {
  it('enables Google OAuth unless explicitly set to false', () => {
    expect(isGoogleAuthEnabled(undefined)).toBe(true);
    expect(isGoogleAuthEnabled('')).toBe(true);
    expect(isGoogleAuthEnabled('true')).toBe(true);
    expect(isGoogleAuthEnabled('false')).toBe(false);
    expect(isGoogleAuthEnabled('  FALSE  ')).toBe(false);
  });

  it('parses PKCE code, next target, hash tokens, and OAuth errors', () => {
    expect(parseOAuthCallbackParams('?code=oauth-123&next=%2Fadmin', '')).toEqual({
      code: 'oauth-123',
      next: '/admin',
      hashAccessToken: null,
      hashRefreshToken: null,
      errorCode: null,
      errorDescription: null,
    });

    expect(
      parseOAuthCallbackParams(
        '?error=access_denied&error_description=User+cancelled+login',
        '',
      ),
    ).toEqual({
      code: null,
      next: null,
      hashAccessToken: null,
      hashRefreshToken: null,
      errorCode: 'access_denied',
      errorDescription: 'User cancelled login',
    });

    expect(
      parseOAuthCallbackParams('', '#access_token=tok&refresh_token=ref'),
    ).toEqual({
      code: null,
      next: null,
      hashAccessToken: 'tok',
      hashRefreshToken: 'ref',
      errorCode: null,
      errorDescription: null,
    });
  });

  it('classifies disabled provider and cancelled OAuth errors', () => {
    expect(
      isOAuthProviderDisabledError({
        message: 'Unsupported provider: provider is not enabled',
      }),
    ).toBe(true);
    expect(isOAuthProviderDisabledError({ code: 'provider_disabled' })).toBe(true);
    expect(isOAuthProviderDisabledError(new Error('Network error'))).toBe(false);

    expect(isOAuthCancelledError('access_denied', null)).toBe(true);
    expect(isOAuthCancelledError('server_error', 'Unexpected failure')).toBe(false);
  });
});

describe('Auth i18n key parity', () => {
  it('matches auth keys across en, uz, and ru', () => {
    expect(Object.keys(uz.auth).sort()).toEqual(Object.keys(en.auth).sort());
    expect(Object.keys(ru.auth).sort()).toEqual(Object.keys(en.auth).sort());
  });
});
