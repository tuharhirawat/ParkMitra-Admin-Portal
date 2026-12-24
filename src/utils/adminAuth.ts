export const DEFAULT_POST_LOGIN_ROUTE = '/overview';

const DEFAULT_API_BASE_URL = 'https://localhost:7111/api';
const OAUTH_FALLBACK_ERROR_MESSAGE = 'Google sign-in failed. Please try again.';
const MAX_REDIRECT_LENGTH = 500;

/**
 * Strips trailing slashes from an API base URL.
 */
function normalizeApiBaseUrl(raw?: string): string {
  const value = (raw || '').trim();
  const base = value || DEFAULT_API_BASE_URL;
  return base.replace(/\/+$/, '');
}

/**
 * Returns true if the base URL pathname already ends with "/api" (case-insensitive).
 */
function hasTrailingApiSegment(baseUrl: string): boolean {
  try {
    const parsed = new URL(baseUrl, 'http://localhost');
    const cleanPath = parsed.pathname.replace(/\/+$/, '').toLowerCase();
    return cleanPath === '/api' || cleanPath.endsWith('/api');
  } catch {
    const clean = baseUrl.replace(/\/+$/, '').toLowerCase();
    return clean === '/api' || clean.endsWith('/api');
  }
}

/**
 * Resolves a third-party admin auth endpoint path relative to the API baseURL
 * without duplicating the "/api" segment.
 */
export function resolveAdminOAuthApiPath(
  subPath: string,
  baseURL: string = DEFAULT_API_BASE_URL
): string {
  const cleanSubPath = subPath.replace(/^\/+/, '');
  const normalizedBase = normalizeApiBaseUrl(baseURL);
  const prefix = hasTrailingApiSegment(normalizedBase) ? '' : '/api';
  return `${prefix}/admin/thirdpartyauth/${cleanSubPath}`;
}

/**
 * Builds the full browser navigation URL for starting admin third-party OAuth login
 * (e.g. GET /api/admin/thirdpartyauth/google/login), avoiding duplicate "/api/api".
 * Includes ?redirectTo=... only when a return path is provided.
 */
export function buildAdminOAuthLoginUrl(
  provider: 'google' | 'github' | 'apple',
  baseURL: string = DEFAULT_API_BASE_URL,
  redirectTo?: string | null
): string {
  const normalizedBase = normalizeApiBaseUrl(baseURL);
  const relativePath = resolveAdminOAuthApiPath(`${provider}/login`, normalizedBase);
  const url = `${normalizedBase}${relativePath}`;

  if (typeof redirectTo === 'string' && redirectTo.length > 0) {
    return `${url}?redirectTo=${encodeURIComponent(safeRedirect(redirectTo))}`;
  }

  return url;
}

/**
 * Builds the full URL for the admin third-party OAuth error lookup endpoint,
 * avoiding duplicate "/api/api".
 */
export function buildAdminOAuthErrorUrl(
  baseURL: string = DEFAULT_API_BASE_URL
): string {
  const normalizedBase = normalizeApiBaseUrl(baseURL);
  const relativePath = resolveAdminOAuthApiPath('error', normalizedBase);
  return `${normalizedBase}${relativePath}`;
}

/**
 * Returns the user-safe fallback message when OAuth error details cannot be retrieved.
 */
export function getOAuthFallbackErrorMessage(): string {
  return OAUTH_FALLBACK_ERROR_MESSAGE;
}

/**
 * Validates a redirect path strictly: returns it only when it starts with "/",
 * does not start with "//", contains no backslash or control characters, and is
 * at most 500 characters; otherwise returns "/overview".
 * Never reads window.location.
 */
export function safeRedirect(path: string | null | undefined): string {
  if (typeof path !== 'string') return DEFAULT_POST_LOGIN_ROUTE;
  if (path.length === 0 || path.length > MAX_REDIRECT_LENGTH) {
    return DEFAULT_POST_LOGIN_ROUTE;
  }
  if (!path.startsWith('/') || path.startsWith('//')) {
    return DEFAULT_POST_LOGIN_ROUTE;
  }
  if (path.includes('\\') || /[\u0000-\u001F\u007F]/.test(path)) {
    return DEFAULT_POST_LOGIN_ROUTE;
  }
  return path;
}

/**
 * Builds the /login URL, attaching a safe redirectTo query parameter only when
 * the return path represents a non-auth, non-root destination.
 */
export function getLoginUrlWithRedirect(returnPath?: string | null): string {
  if (typeof returnPath !== 'string' || !returnPath) return '/login';
  const safePath = safeRedirect(returnPath);
  const pathname = safePath.split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (
    pathname === '/' ||
    pathname === '/login' ||
    pathname === '/auth/callback'
  ) {
    return '/login';
  }
  return `/login?redirectTo=${encodeURIComponent(safePath)}`;
}

/**
 * Removes a query parameter from the current browser URL without reloading the page.
 */
export function removeQueryParamFromUrl(paramName: string): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  if (!url.searchParams.has(paramName)) return;
  url.searchParams.delete(paramName);
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  window.history.replaceState({}, '', nextUrl);
}
