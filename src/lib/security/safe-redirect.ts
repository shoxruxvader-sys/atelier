import type { AppRole } from '@/lib/security/roles';

const LOCALE_PREFIX_RE = /^\/(?:en|uz|ru)(?=\/|$)/;

/**
 * Validates that a `next` redirect target is a strictly same-site relative path
 * starting with a single `/`. Rejects protocol-relative URLs (`//`), absolute URLs,
 * backslashes, control characters, and `javascript:` / `data:` schemes.
 */
export function sanitizeNextPath(
  next: string | null | undefined,
  fallback: string,
): string {
  if (!next || typeof next !== 'string') return fallback;
  const trimmed = next.trim();
  if (!trimmed) return fallback;
  if (!trimmed.startsWith('/')) return fallback;
  if (trimmed.startsWith('//')) return fallback;
  if (trimmed.includes('\\') || /%5c/i.test(trimmed)) return fallback;
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) return fallback;
  if (/^\/[a-z][a-z0-9+.-]*:/i.test(trimmed)) return fallback;

  try {
    const parsed = new URL(trimmed, 'https://atelier.local');
    if (parsed.origin !== 'https://atelier.local') return fallback;
    if (!parsed.pathname.startsWith('/') || parsed.pathname.startsWith('//')) {
      return fallback;
    }
    const normalizedPath = parsed.pathname.replace(LOCALE_PREFIX_RE, '') || '/';
    return `${normalizedPath}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

export function getPostSignInRedirect(
  role: AppRole,
  next?: string | null,
): string {
  const defaultTarget = role === 'admin' ? '/admin' : '/my-creations';
  return sanitizeNextPath(next, defaultTarget);
}
