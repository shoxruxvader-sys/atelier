import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  REDACTED_LETTER_PATH,
  REDACTED_VALUE,
  sanitizeAnalyticsEvent,
  sanitizeAnalyticsUrl,
  scrubMonitoringBreadcrumb,
  scrubMonitoringEvent,
  scrubMonitoringSpan,
} from '@/lib/monitoring/sanitize';
import {
  STRICT_SENTRY_DATA_COLLECTION,
  buildSentryInitOptions,
  isAnalyticsFlagEnabled,
  normalizeDsn,
  resolveServerSentryDsn,
} from '@/lib/monitoring/config';

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env = { ...ORIGINAL_ENV };
  delete process.env.SENTRY_DSN;
  delete process.env.NEXT_PUBLIC_SENTRY_DSN;
  delete process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED;
  delete process.env.NEXT_RUNTIME;
});

afterEach(() => {
  process.env = { ...ORIGINAL_ENV };
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('scrubMonitoringEvent', () => {
  it('redacts letter text, personal fields, credentials, and tokens at every nesting depth', () => {
    const event = {
      message:
        'Failed loading /uz/l/my-secret-slug for alice@example.com with Bearer eyJhbGciOiJIUzI1NiJ9',
      transaction: 'GET /api/v1/public/letters/my-secret-slug',
      request: {
        url: 'https://atelier.uz/uz/l/my-secret-slug?passcode=topsecret&ref=wa#seal',
        method: 'POST',
        data: {
          body: 'My deeply private love letter',
          password: 'letter-password-123',
        },
        cookies: {
          atelier_guest: 'guest-cookie-secret',
          sb_access_token: 'jwt-secret',
        },
        query_string: {
          token: 'secret-token-value',
          locale: 'uz',
        },
        headers: {
          Authorization: 'Bearer super-secret-jwt',
          Cookie: 'atelier_guest=guest-cookie-secret',
          'Set-Cookie': 'atelier_unlock=signed-value',
          Referer: 'https://atelier.uz/uz/l/my-secret-slug',
          'content-type': 'application/json',
          'user-agent': 'Mozilla/5.0',
        },
      },
      user: {
        id: 'anon-123',
        email: 'alice@example.com',
        ip_address: '203.0.113.42',
        username: 'alice',
      },
      extra: {
        body: 'Private letter body text',
        message: 'Private wedding note',
        wishText: 'Happy birthday secret wish',
        wish_text: 'Snake case birthday wish',
        content: {
          greeting: 'My dearest',
          body: 'Nested letter body',
          signature: 'Forever yours, Bob',
          recipient: 'Alice',
          sender: 'Bob',
        },
        password: 'plain-password',
        passcode: '987654',
        password_hash: 'salt:scrypt-hash',
        token: 'raw-token',
        share_token: 'birthday-share-token',
        guest_token: 'guest-session-token',
        cookie: 'session=abc',
        authorization: 'Bearer xyz',
        email: 'bob@example.com',
        locale: 'uz',
        occasion: 'birthday',
        status_code: 500,
      },
      contexts: {
        letter: {
          wishText: 'Secret context wish',
          recipientName: 'Malika',
          senderName: 'Jasur',
        },
      },
      tags: {
        locale: 'uz',
        email: 'tag@example.com',
        share_token: 'secret-tag-token',
      },
      exception: {
        values: [
          {
            type: 'Error',
            value:
              'Unlock failed at /api/v1/public/birthday/bday-secret-tok/unlock passcode=my-pass',
            stacktrace: {
              frames: [
                {
                  filename: 'route.ts',
                  vars: { password: 'leaked-local-var' },
                },
              ],
            },
          },
        ],
      },
      breadcrumbs: [
        {
          category: 'fetch',
          message: 'POST /api/v1/public/letters/my-secret-slug/unlock',
          data: {
            url: 'https://atelier.uz/api/v1/public/letters/my-secret-slug/unlock',
            body: 'secret-unlock-body',
            password: 'secret-password',
            request_body_size: 48,
          },
        },
      ],
    };

    const scrubbed = scrubMonitoringEvent(event);
    const serialized = JSON.stringify(scrubbed);

    // Zero private strings survive anywhere in serialized payload
    for (const secret of [
      'my-secret-slug',
      'bday-secret-tok',
      'My deeply private love letter',
      'Private letter body text',
      'Private wedding note',
      'Happy birthday secret wish',
      'Snake case birthday wish',
      'My dearest',
      'Nested letter body',
      'Forever yours, Bob',
      'Alice',
      'Bob',
      'Malika',
      'Jasur',
      'letter-password-123',
      'plain-password',
      '987654',
      'scrypt-hash',
      'raw-token',
      'birthday-share-token',
      'guest-session-token',
      'guest-cookie-secret',
      'super-secret-jwt',
      'eyJhbGciOiJIUzI1NiJ9',
      'alice@example.com',
      'bob@example.com',
      'tag@example.com',
      '203.0.113.42',
      'leaked-local-var',
      'secret-unlock-body',
      'secret-password',
      'my-pass',
      'topsecret',
    ]) {
      expect(serialized).not.toContain(secret);
    }

    // Request data, cookies, and auth/cookie headers are stripped completely
    expect(scrubbed.request?.data).toBeUndefined();
    expect('data' in (scrubbed.request ?? {})).toBe(false);
    expect(scrubbed.request?.cookies).toBeUndefined();
    expect('cookies' in (scrubbed.request ?? {})).toBe(false);
    expect(scrubbed.request?.headers?.Authorization).toBeUndefined();
    expect(scrubbed.request?.headers?.Cookie).toBeUndefined();
    expect(scrubbed.request?.headers?.['Set-Cookie']).toBeUndefined();
    expect(scrubbed.request?.headers?.['content-type']).toBe('application/json');
    expect(scrubbed.request?.headers?.Referer).toBe(
      `https://atelier.uz/uz${REDACTED_LETTER_PATH}`,
    );

    // Private paths normalized cleanly
    expect(scrubbed.request?.url).toBe(`https://atelier.uz/uz${REDACTED_LETTER_PATH}`);
    expect(scrubbed.transaction).toBe(`GET ${REDACTED_LETTER_PATH}`);
    expect(scrubbed.message).toContain(`/uz${REDACTED_LETTER_PATH}`);
    expect(scrubbed.exception?.values?.[0]?.value).toContain(
      `${REDACTED_LETTER_PATH}/unlock`,
    );
    expect(scrubbed.exception?.values?.[0]?.stacktrace?.frames?.[0]?.vars).toBeUndefined();

    // User PII stripped
    expect(scrubbed.user?.email).toBeUndefined();
    expect(scrubbed.user?.ip_address).toBeUndefined();
    expect(scrubbed.user?.username).toBeUndefined();

    // Sensitive keys replaced with [REDACTED], safe diagnostic metadata preserved
    expect(scrubbed.extra?.body).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.message).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.wishText).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.wish_text).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.content).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.password).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.passcode).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.password_hash).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.token).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.share_token).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.guest_token).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.cookie).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.authorization).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.email).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.locale).toBe('uz');
    expect(scrubbed.extra?.occasion).toBe('birthday');
    expect(scrubbed.extra?.status_code).toBe(500);

    // Breadcrumb inside event scrubbed too
    expect(scrubbed.breadcrumbs?.[0]?.data?.url).toBe(
      `https://atelier.uz${REDACTED_LETTER_PATH}/unlock`,
    );
    expect(scrubbed.breadcrumbs?.[0]?.data?.request_body_size).toBe(48);
  });

  it('handles circular references safely without throwing', () => {
    const circular: Record<string, unknown> = { body: 'secret', ok: true };
    circular.self = circular;

    const scrubbed = scrubMonitoringEvent({ extra: circular });
    expect(scrubbed.extra?.body).toBe(REDACTED_VALUE);
    expect(scrubbed.extra?.self).toBe('[Circular]');
  });
});

describe('scrubMonitoringBreadcrumb & scrubMonitoringSpan', () => {
  it('scrubs private letter URLs and sensitive fields from breadcrumbs', () => {
    const crumb = scrubMonitoringBreadcrumb({
      category: 'navigation',
      message: 'Navigated from /uz/l/first-slug to /en/l/second-slug',
      data: {
        from: '/uz/l/first-slug',
        to: 'https://atelier.uz/en/l/second-slug?token=abc#hash',
        url: 'https://atelier.uz/api/v1/public/birthday/secret-bday-token/replies',
        greeting: 'Dear friend',
        signature: 'With love',
        method: 'POST',
        status_code: 200,
      },
    });

    expect(crumb.message).toBe('Navigated from /uz/l/[redacted] to /en/l/[redacted]');
    expect(crumb.data?.from).toBe('/uz/l/[redacted]');
    expect(crumb.data?.to).toBe('https://atelier.uz/en/l/[redacted]');
    expect(crumb.data?.url).toBe('https://atelier.uz/l/[redacted]/replies');
    expect(crumb.data?.greeting).toBe(REDACTED_VALUE);
    expect(crumb.data?.signature).toBe(REDACTED_VALUE);
    expect(crumb.data?.method).toBe('POST');
    expect(crumb.data?.status_code).toBe(200);
  });

  it('scrubs private paths and auth/cookie attributes from streamed spans', () => {
    const span = scrubMonitoringSpan({
      name: 'GET /uz/l/private-slug-42',
      attributes: {
        'url.full': 'https://atelier.uz/uz/l/private-slug-42',
        'url.path': '/api/v1/public/letters/private-slug-42',
        'http.request.header.cookie': 'atelier_guest=secret',
        'http.request.header.authorization': 'Bearer secret-jwt',
        'http.response.status_code': 200,
      },
    });

    expect(span.name).toBe('GET /uz/l/[redacted]');
    expect(span.attributes?.['url.full']).toBe('https://atelier.uz/uz/l/[redacted]');
    expect(span.attributes?.['url.path']).toBe('/l/[redacted]');
    expect(span.attributes?.['http.request.header.cookie']).toBe(REDACTED_VALUE);
    expect(span.attributes?.['http.request.header.authorization']).toBe(REDACTED_VALUE);
    expect(span.attributes?.['http.response.status_code']).toBe(200);
  });
});

describe('sanitizeAnalyticsUrl & sanitizeAnalyticsEvent', () => {
  it('redacts private letter, public API, and auth recovery URLs while preserving public routes', () => {
    expect(sanitizeAnalyticsUrl('/uz/l/secret-slug')).toBe('/uz/l/[redacted]');
    expect(sanitizeAnalyticsUrl('/en/l/secret-slug')).toBe('/en/l/[redacted]');
    expect(sanitizeAnalyticsUrl('/l/secret-slug')).toBe('/l/[redacted]');
    expect(
      sanitizeAnalyticsUrl('https://atelier.uz/uz/l/secret-slug?passcode=123#open'),
    ).toBe('https://atelier.uz/uz/l/[redacted]');
    expect(sanitizeAnalyticsUrl('/api/v1/public/letters/secret-slug')).toBe(
      '/l/[redacted]',
    );
    expect(
      sanitizeAnalyticsUrl('https://atelier.uz/api/v1/public/birthday/tok-999/unlock'),
    ).toBe('https://atelier.uz/l/[redacted]/unlock');
    expect(
      sanitizeAnalyticsUrl(
        'https://atelier.uz/uz/auth/reset-password?code=secret-code#access_token=jwt',
      ),
    ).toBe('https://atelier.uz/uz/auth/reset-password');

    // Public catalog routes stay intact (with sensitive params stripped)
    expect(
      sanitizeAnalyticsUrl(
        'https://atelier.uz/uz/collections/imperial-rose?utm_source=ig&token=secret#top',
      ),
    ).toBe('https://atelier.uz/uz/collections/imperial-rose?utm_source=ig');

    const event = sanitizeAnalyticsEvent({
      type: 'pageview',
      url: 'https://atelier.uz/ru/l/my-private-letter',
    });
    expect(event).toEqual({
      type: 'pageview',
      url: 'https://atelier.uz/ru/l/[redacted]',
    });
  });
});

describe('Monitoring disabled cleanly when env vars are unset', () => {
  it('resolves DSN and analytics flag strictly and safely', () => {
    expect(normalizeDsn(undefined)).toBeNull();
    expect(normalizeDsn('')).toBeNull();
    expect(normalizeDsn('   ')).toBeNull();
    expect(normalizeDsn('not-a-valid-dsn')).toBeNull();
    expect(normalizeDsn('https://key@o123.ingest.sentry.io/456')).toBe(
      'https://key@o123.ingest.sentry.io/456',
    );

    expect(resolveServerSentryDsn(undefined, undefined)).toBeNull();
    expect(
      resolveServerSentryDsn(
        undefined,
        'https://pub@o123.ingest.de.sentry.io/789',
      ),
    ).toBe('https://pub@o123.ingest.de.sentry.io/789');
    expect(
      resolveServerSentryDsn(
        'https://srv@o123.ingest.sentry.io/111',
        'https://pub@o123.ingest.sentry.io/222',
      ),
    ).toBe('https://srv@o123.ingest.sentry.io/111');

    expect(isAnalyticsFlagEnabled(undefined)).toBe(false);
    expect(isAnalyticsFlagEnabled('')).toBe(false);
    expect(isAnalyticsFlagEnabled('false')).toBe(false);
    expect(isAnalyticsFlagEnabled('1')).toBe(false);
    expect(isAnalyticsFlagEnabled('true')).toBe(true);

    const opts = buildSentryInitOptions('https://key@o123.ingest.sentry.io/456');
    expect(opts.enabled).toBe(true);
    expect(opts.tracesSampleRate).toBe(0.1);
    expect(opts.dataCollection).toEqual(STRICT_SENTRY_DATA_COLLECTION);
    expect(opts.dataCollection.userInfo).toBe(false);
    expect(opts.dataCollection.cookies).toBe(false);
    expect(opts.dataCollection.httpHeaders).toBe(false);
    expect(opts.dataCollection.httpBodies).toEqual([]);
    expect(opts.beforeSend).toBe(scrubMonitoringEvent);
    expect(opts.beforeBreadcrumb).toBe(scrubMonitoringBreadcrumb);
    expect(opts.beforeSendSpan).toBe(scrubMonitoringSpan);
  });

  it('keeps instrumentation register() and onRequestError as no-ops when DSN is unset', async () => {
    const initSpy = vi.fn();
    const captureRequestErrorSpy = vi.fn();
    vi.doMock('@sentry/nextjs', () => ({
      init: initSpy,
      captureRequestError: captureRequestErrorSpy,
      captureRouterTransitionStart: vi.fn(),
    }));

    process.env.NEXT_RUNTIME = 'nodejs';
    const instrumentation = await import('@/instrumentation');
    await instrumentation.register();
    await instrumentation.onRequestError(
      new Error('test error'),
      {
        path: '/uz/l/secret-slug',
        method: 'GET',
        headers: { cookie: 'secret=1', authorization: 'Bearer abc' },
      },
      {
        routerKind: 'App Router',
        routePath: '/[locale]/l/[slug]',
        routeType: 'render',
        revalidateReason: undefined,
      },
    );

    expect(initSpy).not.toHaveBeenCalled();
    expect(captureRequestErrorSpy).not.toHaveBeenCalled();
  });

  it('does not initialize Sentry in server, edge, or client config when DSN is absent', async () => {
    const initSpy = vi.fn();
    const captureRouterSpy = vi.fn();
    vi.doMock('@sentry/nextjs', () => ({
      init: initSpy,
      captureRequestError: vi.fn(),
      captureRouterTransitionStart: captureRouterSpy,
    }));

    await import('../../sentry.server.config');
    await import('../../sentry.edge.config');
    const clientInst = await import('@/instrumentation-client');
    clientInst.onRouterTransitionStart('/uz/l/secret-slug', 'push');

    expect(initSpy).not.toHaveBeenCalled();
    expect(captureRouterSpy).not.toHaveBeenCalled();
  });

  it('initializes Sentry with scrubbers when DSN is set and scrubs onRequestError', async () => {
    const initSpy = vi.fn();
    const captureRequestErrorSpy = vi.fn();
    const captureRouterSpy = vi.fn();
    vi.doMock('@sentry/nextjs', () => ({
      init: initSpy,
      captureRequestError: captureRequestErrorSpy,
      captureRouterTransitionStart: captureRouterSpy,
    }));

    process.env.NEXT_PUBLIC_SENTRY_DSN = 'https://key@o123.ingest.sentry.io/456';
    process.env.NEXT_RUNTIME = 'nodejs';

    const instrumentation = await import('@/instrumentation');
    await instrumentation.register();
    expect(initSpy).toHaveBeenCalledTimes(1);
    const initArgs = initSpy.mock.calls[0]?.[0];
    expect(typeof initArgs?.beforeSend).toBe('function');
    expect(typeof initArgs?.beforeBreadcrumb).toBe('function');
    expect(
      initArgs?.beforeSend({ extra: { body: 'secret' }, request: { url: '/uz/l/s1' } }),
    ).toEqual({
      extra: { body: REDACTED_VALUE },
      request: { url: '/uz/l/[redacted]' },
    });
    expect(
      initArgs?.beforeBreadcrumb({ message: 'GET /uz/l/s1', data: { token: 't1' } }),
    ).toEqual({
      message: 'GET /uz/l/[redacted]',
      data: { token: REDACTED_VALUE },
    });

    await instrumentation.onRequestError(
      new Error('boom'),
      {
        path: '/uz/l/secret-slug',
        method: 'GET',
        headers: {
          cookie: 'atelier_guest=secret',
          authorization: 'Bearer jwt',
          'user-agent': 'test-agent',
        },
      },
      {
        routerKind: 'App Router',
        routePath: '/[locale]/l/[slug]',
        routeType: 'render',
        revalidateReason: undefined,
      },
    );

    expect(captureRequestErrorSpy).toHaveBeenCalledTimes(1);
    const forwardedRequest = captureRequestErrorSpy.mock.calls[0]?.[1];
    expect(forwardedRequest.path).toBe('/uz/l/[redacted]');
    expect(forwardedRequest.headers.cookie).toBeUndefined();
    expect(forwardedRequest.headers.authorization).toBeUndefined();
    expect(forwardedRequest.headers['user-agent']).toBe('test-agent');

    const clientInst = await import('@/instrumentation-client');
    clientInst.onRouterTransitionStart('/en/l/another-secret', 'push');
    expect(captureRouterSpy).toHaveBeenCalledWith('/en/l/[redacted]', 'push');
  });

  it('renders nothing from AnalyticsMount when flag is unset and renders scrubbing Analytics when enabled', async () => {
    const { AnalyticsMount } = await import('@/components/monitoring/AnalyticsMount');

    expect(AnalyticsMount()).toBeNull();

    process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED = 'false';
    expect(AnalyticsMount()).toBeNull();

    process.env.NEXT_PUBLIC_VERCEL_ANALYTICS_ENABLED = 'true';
    const element = AnalyticsMount();
    expect(element).not.toBeNull();
    const beforeSend = (
      element as { props?: { beforeSend?: (ev: { type: 'pageview'; url: string }) => { type: 'pageview'; url: string } } }
    )?.props?.beforeSend;
    expect(typeof beforeSend).toBe('function');
    expect(
      beforeSend?.({
        type: 'pageview',
        url: 'https://atelier.uz/uz/l/my-secret-letter',
      }),
    ).toEqual({
      type: 'pageview',
      url: 'https://atelier.uz/uz/l/[redacted]',
    });
  });
});
