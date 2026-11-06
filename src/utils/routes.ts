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

/**
 * Maps a window.location.pathname string to its corresponding AdminTab.
 * Returns null if the pathname does not match an admin portal screen.
 */
export function getTabFromPath(pathname: string): AdminTab | null {
  if (!pathname) return null;
  const clean = pathname.replace(/\/+$/, '') || '/';
  return ROUTE_TO_TAB[clean] || null;
}
