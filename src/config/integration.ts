// Add a module here when its real endpoints are connected.
export const INTEGRATED_MODULES = ['auth', 'users', 'bookings', 'spaces', 'banners', 'dashboard', 'settings', 'revenue'] as const;
export type IntegratedModule = (typeof INTEGRATED_MODULES)[number];

/**
 * Determines whether a given module should use real API endpoints or mock fallbacks.
 *
 * Rules:
 * - If VITE_USE_MOCKS === 'true', returns false for every module.
 * - Otherwise returns true only for modules listed in INTEGRATED_MODULES, and false for the rest.
 * - Undefined VITE_USE_MOCKS means "use the real API for the integrated modules".
 */
export function isRealApi(module: string): boolean {
  const useMocks = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env.VITE_USE_MOCKS : undefined;
  if (useMocks === 'true') {
    return false;
  }
  return (INTEGRATED_MODULES as readonly string[]).includes(module);
}

// In development, log the API base URL and module modes once on startup
if (typeof import.meta !== 'undefined' && import.meta.env?.DEV) {
  const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7111/api';
  const allModules = [
    'auth',
    'users',
    'bookings',
    'spaces',
    'revenue',
    'banners',
    'settings',
    'dashboard',
    'locations',
  ] as const;

  const moduleModes: Record<string, 'real' | 'mock'> = {};
  for (const mod of allModules) {
    moduleModes[mod] = isRealApi(mod) ? 'real' : 'mock';
  }

  console.info({
    apiBaseUrl,
    ...moduleModes,
  });
}
