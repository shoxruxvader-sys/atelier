export const REDACTED_VALUE = '[REDACTED]';
export const REDACTED_LETTER_PATH = '/l/[redacted]';

const SAFE_METADATA_KEYS = new Set([
  'content-type',
  'content-length',
  'content-encoding',
  'content-language',
  'content_type',
  'content_length',
  'request_body_size',
  'response_body_size',
  'http.request.body.size',
  'http.response.body.size',
  'http.request.header.content-type',
  'http.request.header.content-length',
  'http.response.header.content-type',
  'http.response.header.content-length',
]);

const STRIPPED_HEADER_NAMES = new Set([
  'authorization',
  'proxy-authorization',
  'cookie',
  'set-cookie',
  'x-api-key',
  'x-auth-token',
  'x-supabase-auth',
  'x-forwarded-for',
  'x-real-ip',
  'cf-connecting-ip',
  'true-client-ip',
  'forwarded',
]);

const SENSITIVE_KEY_TOKENS = new Set([
  'body',
  'message',
  'wish',
  'wishtext',
  'content',
  'greeting',
  'signature',
  'recipient',
  'recipientname',
  'sender',
  'sendername',
  'password',
  'passcode',
  'passwordhash',
  'passwd',
  'secret',
  'token',
  'sharetoken',
  'guesttoken',
  'guesttokenhash',
  'accesstoken',
  'refreshtoken',
  'unlocktoken',
  'apikey',
  'cookie',
  'cookies',
  'setcookie',
  'authorization',
  'email',
  'useremail',
  'credential',
  'credentials',
  'privatekey',
  'reply',
  'replytext',
  'bridename',
  'groomname',
  'rsvpcontactname',
  'rsvpcontactphone',
  'venueaddress',
  'phone',
  'ipaddress',
  'shareslug',
  'slug',
]);

const SENSITIVE_KEY_SUBSTRINGS = [
  'password',
  'passcode',
  'passwd',
  'secret',
  'token',
  'cookie',
  'authorization',
  'email',
  'wishtext',
  'wish_text',
  'greeting',
  'signature',
  'recipient',
  'sender',
  'apikey',
  'api_key',
  'private_key',
  'privatekey',
  'share_slug',
  'shareslug',
  'letter_body',
  'letterbody',
];

const SENSITIVE_QUERY_KEYS = new Set([
  'token',
  'code',
  'password',
  'passcode',
  'secret',
  'email',
  'key',
  'api_key',
  'apikey',
  'signature',
  'access_token',
  'refresh_token',
  'share_token',
  'guest_token',
  'slug',
]);

const PUBLIC_API_PRIVATE_PATH_RE =
  /\/api\/v1\/public\/(?:letters|birthday)\/[^/?#\s"'`<>]+/gi;

const LETTER_PATH_RE = /\/l\/[^/?#\s"'`<>]+/gi;

const BEARER_TOKEN_RE = /\bBearer\s+[A-Za-z0-9._~+/=-]+/gi;

const INLINE_SECRET_KV_RE =
  /(\b(?:password|passcode|password_hash|token|access_token|refresh_token|share_token|guest_token|secret|api_key|apikey|authorization|cookie|code|email)\s*[=:]\s*)([^&\s#"'`,;}\]]+)/gi;

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

const MAX_SCRUB_DEPTH = 12;

export interface MonitoringRequestLike {
  url?: string;
  method?: string;
  data?: unknown;
  query_string?: string | Record<string, string> | Array<[string, string]>;
  cookies?: Record<string, string>;
  env?: Record<string, string>;
  headers?: Record<string, string>;
}

export interface MonitoringBreadcrumbLike {
  type?: string;
  level?: string;
  event_id?: string;
  category?: string;
  message?: string;
  data?: Record<string, unknown>;
  timestamp?: number;
}

export interface MonitoringExceptionValueLike {
  type?: string;
  value?: string;
  stacktrace?: {
    frames?: Array<{
      vars?: Record<string, unknown>;
    }>;
  };
}

export interface MonitoringEventLike {
  message?: string;
  logentry?: {
    message?: string;
    params?: unknown[];
  };
  transaction?: string;
  request?: MonitoringRequestLike;
  user?: object;
  breadcrumbs?: MonitoringBreadcrumbLike[];
  extra?: object;
  contexts?: object;
  tags?: object;
  exception?: {
    values?: MonitoringExceptionValueLike[];
  };
  spans?: Array<{
    description?: string;
    data?: object;
  }>;
}

export interface MonitoringSpanLike {
  name: string;
  attributes?: object;
  links?: Array<{
    attributes?: object;
  }>;
}

export interface AnalyticsEventLike {
  type: 'pageview' | 'event';
  url: string;
}

function splitKeySegments(key: string): string[] {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function isSensitiveKey(key: string): boolean {
  const lower = key.trim().toLowerCase();
  if (!lower) return false;
  if (SAFE_METADATA_KEYS.has(lower)) return false;

  const compact = lower.replace(/[^a-z0-9]/g, '');
  if (SENSITIVE_KEY_TOKENS.has(lower) || SENSITIVE_KEY_TOKENS.has(compact)) {
    return true;
  }

  for (const sub of SENSITIVE_KEY_SUBSTRINGS) {
    if (lower.includes(sub) || compact.includes(sub.replace(/[^a-z0-9]/g, ''))) {
      return true;
    }
  }

  const segments = splitKeySegments(key);
  return segments.some((seg) => SENSITIVE_KEY_TOKENS.has(seg));
}

export function isStrippedHeader(name: string): boolean {
  const lower = name.trim().toLowerCase();
  if (STRIPPED_HEADER_NAMES.has(lower)) return true;
  return (
    lower.includes('cookie') ||
    lower.includes('authorization') ||
    lower.includes('token') ||
    lower.includes('secret')
  );
}

export function redactPrivatePaths(value: string): string {
  if (!value) return value;
  return value
    .replace(PUBLIC_API_PRIVATE_PATH_RE, REDACTED_LETTER_PATH)
    .replace(LETTER_PATH_RE, REDACTED_LETTER_PATH);
}

function isPrivatePathname(pathname: string): boolean {
  return (
    pathname.includes(REDACTED_LETTER_PATH) ||
    /^\/(?:(?:uz|en|ru)\/)?auth\/reset-password(?:\/|$)/i.test(pathname)
  );
}

export function scrubText(value: string): string {
  if (!value) return value;
  return redactPrivatePaths(value)
    .replace(BEARER_TOKEN_RE, `Bearer ${REDACTED_VALUE}`)
    .replace(INLINE_SECRET_KV_RE, `$1${REDACTED_VALUE}`)
    .replace(EMAIL_RE, REDACTED_VALUE);
}

export function scrubUrl(url: string): string {
  if (!url) return url;
  const trimmed = url.trim();
  const hasOrigin = /^https?:\/\//i.test(trimmed);

  try {
    const parsed = new URL(trimmed, 'https://atelier.local');
    const redactedPath = redactPrivatePaths(parsed.pathname);
    let search = '';

    if (!isPrivatePathname(redactedPath) && parsed.search) {
      const cleanParams = new URLSearchParams();
      parsed.searchParams.forEach((paramVal, paramKey) => {
        if (isSensitiveKey(paramKey) || SENSITIVE_QUERY_KEYS.has(paramKey.toLowerCase())) {
          return;
        }
        cleanParams.append(paramKey, scrubText(paramVal));
      });
      const qs = cleanParams.toString();
      if (qs) {
        search = `?${qs}`;
      }
    }

    if (hasOrigin) {
      return `${parsed.origin}${redactedPath}${search}`;
    }
    return `${redactedPath}${search}`;
  } catch {
    return scrubText(trimmed).split('#')[0];
  }
}

export function sanitizeAnalyticsUrl(url: string): string {
  return scrubUrl(url);
}

export function sanitizeAnalyticsEvent<T extends AnalyticsEventLike>(event: T): T {
  return {
    ...event,
    url: sanitizeAnalyticsUrl(event.url),
  };
}

export function scrubHeaders<T extends string | string[] | undefined>(
  headers: Record<string, T> | undefined,
): Record<string, T> | undefined {
  if (!headers) return undefined;
  const result: Record<string, T> = {};

  for (const [key, value] of Object.entries(headers)) {
    if (isStrippedHeader(key)) {
      continue;
    }
    if (typeof value === 'string') {
      result[key] = scrubText(value) as T;
    } else if (Array.isArray(value)) {
      result[key] = value.map((item) =>
        typeof item === 'string' ? scrubText(item) : item,
      ) as T;
    } else {
      result[key] = value;
    }
  }

  return result;
}

function scrubQueryString(
  query: MonitoringRequestLike['query_string'],
  dropAll: boolean,
): MonitoringRequestLike['query_string'] | undefined {
  if (query === undefined || dropAll) return undefined;

  if (typeof query === 'string') {
    const clean = new URLSearchParams();
    const params = new URLSearchParams(query.startsWith('?') ? query.slice(1) : query);
    params.forEach((value, key) => {
      if (isSensitiveKey(key) || SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) {
        clean.append(key, REDACTED_VALUE);
      } else {
        clean.append(key, scrubText(value));
      }
    });
    return clean.toString();
  }

  if (Array.isArray(query)) {
    return query.map(([key, value]): [string, string] => [
      key,
      isSensitiveKey(key) || SENSITIVE_QUERY_KEYS.has(key.toLowerCase())
        ? REDACTED_VALUE
        : scrubText(value),
    ]);
  }

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(query)) {
    result[key] =
      isSensitiveKey(key) || SENSITIVE_QUERY_KEYS.has(key.toLowerCase())
        ? REDACTED_VALUE
        : scrubText(value);
  }
  return result;
}

function scrubValue(
  value: unknown,
  seen: WeakSet<object>,
  depth: number,
): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return scrubText(value);
  if (typeof value !== 'object') return value;

  if (value instanceof Date || value instanceof RegExp) {
    return value;
  }

  if (depth >= MAX_SCRUB_DEPTH) {
    return REDACTED_VALUE;
  }

  if (seen.has(value)) {
    return '[Circular]';
  }
  seen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item, seen, depth + 1));
  }

  const input = value as Record<string, unknown>;
  const output: Record<string, unknown> = {};
  for (const [key, entry] of Object.entries(input)) {
    if (isSensitiveKey(key)) {
      output[key] = REDACTED_VALUE;
    } else if (
      typeof entry === 'string' &&
      (key === 'url' ||
        key === 'from' ||
        key === 'to' ||
        key === 'referer' ||
        key === 'referrer' ||
        key === 'http.url' ||
        key === 'url.full' ||
        key === 'url.path' ||
        key === 'http.target')
    ) {
      output[key] = scrubUrl(entry);
    } else {
      output[key] = scrubValue(entry, seen, depth + 1);
    }
  }
  return output;
}

function scrubRequest(request: MonitoringRequestLike): MonitoringRequestLike {
  const scrubbed: MonitoringRequestLike = { ...request };

  // Never include request bodies or cookies in monitoring payloads
  delete scrubbed.data;
  delete scrubbed.cookies;

  let isPrivate = false;
  if (typeof scrubbed.url === 'string') {
    scrubbed.url = scrubUrl(scrubbed.url);
    isPrivate = scrubbed.url.includes(REDACTED_LETTER_PATH);
  }

  if (scrubbed.headers) {
    scrubbed.headers = scrubHeaders(scrubbed.headers);
  }

  if (scrubbed.query_string !== undefined) {
    const cleanedQuery = scrubQueryString(scrubbed.query_string, isPrivate);
    if (cleanedQuery === undefined) {
      delete scrubbed.query_string;
    } else {
      scrubbed.query_string = cleanedQuery;
    }
  }

  if (scrubbed.env) {
    const cleanEnv: Record<string, string> = {};
    for (const [key, val] of Object.entries(scrubbed.env)) {
      if (
        isStrippedHeader(key) ||
        isSensitiveKey(key) ||
        key.toUpperCase() === 'REMOTE_ADDR'
      ) {
        continue;
      }
      cleanEnv[key] = scrubText(val);
    }
    scrubbed.env = cleanEnv;
  }

  return scrubbed;
}

function scrubUser(
  user: Record<string, unknown>,
  seen: WeakSet<object>,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};
  const blockedUserKeys = new Set([
    'email',
    'ip_address',
    'ipAddress',
    'username',
    'name',
    'geo',
  ]);

  for (const [key, val] of Object.entries(user)) {
    if (blockedUserKeys.has(key) || isSensitiveKey(key)) {
      continue;
    }
    output[key] = scrubValue(val, seen, 1);
  }
  return output;
}

export function scrubMonitoringBreadcrumb<T extends MonitoringBreadcrumbLike>(
  breadcrumb: T,
): T {
  const seen = new WeakSet<object>();
  const scrubbed: T = { ...breadcrumb };

  if (typeof scrubbed.message === 'string') {
    scrubbed.message = scrubText(scrubbed.message);
  }

  if (scrubbed.data && typeof scrubbed.data === 'object') {
    scrubbed.data = scrubValue(scrubbed.data, seen, 0) as Record<string, unknown>;
  }

  return scrubbed;
}

export function scrubMonitoringEvent<T extends MonitoringEventLike>(event: T): T {
  const seen = new WeakSet<object>();
  const scrubbed: T = { ...event };

  if (typeof scrubbed.message === 'string') {
    scrubbed.message = scrubText(scrubbed.message);
  }

  if (scrubbed.logentry) {
    scrubbed.logentry = {
      ...scrubbed.logentry,
      ...(typeof scrubbed.logentry.message === 'string'
        ? { message: scrubText(scrubbed.logentry.message) }
        : {}),
      ...(Array.isArray(scrubbed.logentry.params)
        ? {
            params: scrubbed.logentry.params.map((item) =>
              scrubValue(item, seen, 1),
            ),
          }
        : {}),
    };
  }

  if (typeof scrubbed.transaction === 'string') {
    scrubbed.transaction = scrubText(scrubbed.transaction);
  }

  if (scrubbed.request) {
    scrubbed.request = scrubRequest(scrubbed.request);
  }

  if (scrubbed.user) {
    scrubbed.user = scrubUser(
      scrubbed.user as Record<string, unknown>,
      seen,
    );
  }

  if (Array.isArray(scrubbed.breadcrumbs)) {
    scrubbed.breadcrumbs = scrubbed.breadcrumbs.map((crumb) =>
      scrubMonitoringBreadcrumb(crumb),
    );
  }

  if (scrubbed.extra) {
    scrubbed.extra = scrubValue(scrubbed.extra, seen, 0) as Record<string, unknown>;
  }

  if (scrubbed.contexts) {
    scrubbed.contexts = scrubValue(scrubbed.contexts, seen, 0) as Record<
      string,
      unknown
    >;
  }

  if (scrubbed.tags) {
    scrubbed.tags = scrubValue(scrubbed.tags, seen, 0) as Record<string, unknown>;
  }

  if (scrubbed.exception?.values) {
    scrubbed.exception = {
      ...scrubbed.exception,
      values: scrubbed.exception.values.map((ex) => {
        const nextEx: MonitoringExceptionValueLike = { ...ex };
        if (typeof nextEx.value === 'string') {
          nextEx.value = scrubText(nextEx.value);
        }
        if (nextEx.stacktrace?.frames) {
          nextEx.stacktrace = {
            ...nextEx.stacktrace,
            frames: nextEx.stacktrace.frames.map((frame) => {
              if (!frame.vars) return frame;
              const nextFrame = { ...frame };
              delete nextFrame.vars;
              return nextFrame;
            }),
          };
        }
        return nextEx;
      }),
    };
  }

  if (Array.isArray(scrubbed.spans)) {
    scrubbed.spans = scrubbed.spans.map((span) => ({
      ...span,
      ...(typeof span.description === 'string'
        ? { description: scrubText(span.description) }
        : {}),
      ...(span.data
        ? { data: scrubValue(span.data, seen, 0) as Record<string, unknown> }
        : {}),
    }));
  }

  return scrubbed;
}

export function scrubMonitoringSpan<T extends MonitoringSpanLike>(span: T): T {
  const seen = new WeakSet<object>();
  const scrubbed: T = {
    ...span,
    name: scrubText(span.name),
  };

  if (scrubbed.attributes) {
    scrubbed.attributes = scrubValue(scrubbed.attributes, seen, 0) as object;
  }

  if (Array.isArray(scrubbed.links)) {
    scrubbed.links = scrubbed.links.map((link) => ({
      ...link,
      ...(link.attributes
        ? {
            attributes: scrubValue(link.attributes, seen, 0) as object,
          }
        : {}),
    }));
  }

  return scrubbed;
}
