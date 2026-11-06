import { AdminTab } from '../types';

export const ADMIN_ROUTES: Record<AdminTab, string> = {
  overview: '/overview',
  bookings: '/bookings',
  'spot-verification': '/spot-verification',
  'spots-directory': '/spots-directory',
  users: '/users',
  banners: '/banners',
  'revenue-reports': '/revenue-reports',
  'audit-logs': '/audit-logs',
  settings: '/settings',
  design: '/design',
};

export const ROUTE_TO_TAB: Record<string, AdminTab> = {
  '/overview': 'overview',
  '/bookings': 'bookings',
  '/spot-verification': 'spot-verification',
  '/spots-directory': 'spots-directory',
  '/users': 'users',
  '/banners': 'banners',
  '/revenue-reports': 'revenue-reports',
  '/audit-logs': 'audit-logs',
  '/settings': 'settings',
  '/design': 'design',
};

export const VALID_TABS: AdminTab[] = [
  'overview',
  'bookings',
  'spot-verification',
  'spots-directory',
  'users',
  'banners',
  'revenue-reports',
  'audit-logs',
  'settings',
  'design',
];

export const VALID_ROUTES = [
  '/',
  '/login',
  '/overview',
  '/bookings',
  '/spot-verification',
  '/spots-directory',
  '/users',
  '/banners',
  '/revenue-reports',
  '/audit-logs',
  '/settings',
  '/design',
] as const;

export const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Operations Overview',
  bookings: 'User Bookings',
  'spot-verification': 'Spot Verification Queue',
  'spots-directory': 'Parking Inventory Directory',
  users: 'User & Driver Directory',
  banners: 'Promotional Banners',
  'revenue-reports': 'Revenue & Financial Reports',
  'audit-logs': 'Audit Logs & Trail',
  settings: 'Platform Settings',
  design: 'Design System Audit',
};

/**
 * Normalizes a pathname by stripping trailing slashes (except root '/').
 */
export function normalizePath(pathname: string): string {
  if (!pathname) return '/';
  const clean = pathname.replace(/\/+$/, '') || '/';
  return clean;
}

/**
 * Checks whether a pathname corresponds to an existing, valid Admin Portal route.
 */
export function isValidRoute(pathname: string): boolean {
  const clean = normalizePath(pathname);
  return (VALID_ROUTES as readonly string[]).includes(clean);
}

/**
 * Maps a window.location.pathname string to its corresponding AdminTab.
 * Returns null if the pathname does not match an admin portal screen.
 */
export function getTabFromPath(pathname: string): AdminTab | null {
  if (!pathname) return null;
  const clean = normalizePath(pathname);
  return ROUTE_TO_TAB[clean] || null;
}
