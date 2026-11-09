import { AdminUsersQuery, DirectoryUserRole, DirectoryUserStatus } from '../types';

/**
 * Normalizes raw filter inputs into a canonical query object.
 * Pure function:
 * - trims search text; drops empty values and defaults ('any', empty arrays, empty strings);
 * - sorts roles and statuses alphabetically so the same selection always gives the same key;
 * - page is at least 1; min/max bookings as non-negative integers (ignores NaN and negatives);
 * - returns the params object used for both the cache key and the request.
 */
export function normalizeUsersQuery(rawFilters: Partial<AdminUsersQuery> | Record<string, any> = {}): AdminUsersQuery {
  const normalized: AdminUsersQuery = {};

  if (rawFilters.search && typeof rawFilters.search === 'string') {
    const trimmed = rawFilters.search.trim();
    if (trimmed) {
      normalized.search = trimmed;
    }
  }

  if (Array.isArray(rawFilters.roles)) {
    const validRoles = rawFilters.roles.filter((r) => r === 'user' || r === 'host') as DirectoryUserRole[];
    if (validRoles.length > 0) {
      normalized.roles = Array.from(new Set(validRoles)).sort();
    }
  }

  if (Array.isArray(rawFilters.statuses)) {
    const validStatuses = rawFilters.statuses.filter((s) => s === 'active' || s === 'blocked') as DirectoryUserStatus[];
    if (validStatuses.length > 0) {
      normalized.statuses = Array.from(new Set(validStatuses)).sort();
    }
  }

  if (rawFilters.phoneVerified && rawFilters.phoneVerified !== 'any') {
    if (rawFilters.phoneVerified === 'yes' || rawFilters.phoneVerified === 'no') {
      normalized.phoneVerified = rawFilters.phoneVerified;
    }
  }

  if (rawFilters.hasSpots && rawFilters.hasSpots !== 'any') {
    if (rawFilters.hasSpots === 'yes' || rawFilters.hasSpots === 'no') {
      normalized.hasSpots = rawFilters.hasSpots;
    }
  }

  if (rawFilters.joinedFrom && typeof rawFilters.joinedFrom === 'string') {
    const trimmed = rawFilters.joinedFrom.trim();
    if (trimmed) {
      normalized.joinedFrom = trimmed;
    }
  }

  if (rawFilters.joinedTo && typeof rawFilters.joinedTo === 'string') {
    const trimmed = rawFilters.joinedTo.trim();
    if (trimmed) {
      normalized.joinedTo = trimmed;
    }
  }

  if (rawFilters.minBookings !== undefined && rawFilters.minBookings !== null && rawFilters.minBookings !== '') {
    const minVal = Number(rawFilters.minBookings);
    if (!isNaN(minVal) && minVal >= 0) {
      normalized.minBookings = Math.floor(minVal);
    }
  }

  if (rawFilters.maxBookings !== undefined && rawFilters.maxBookings !== null && rawFilters.maxBookings !== '') {
    const maxVal = Number(rawFilters.maxBookings);
    if (!isNaN(maxVal) && maxVal >= 0) {
      normalized.maxBookings = Math.floor(maxVal);
    }
  }

  if (rawFilters.sortBy && typeof rawFilters.sortBy === 'string') {
    const validSortFields = ['name', 'status', 'totalBookings', 'joinedDate'];
    if (validSortFields.includes(rawFilters.sortBy)) {
      normalized.sortBy = rawFilters.sortBy as 'name' | 'status' | 'totalBookings' | 'joinedDate';
    }
  }

  if (rawFilters.sortOrder === 'asc' || rawFilters.sortOrder === 'desc') {
    normalized.sortOrder = rawFilters.sortOrder;
  }

  const pageVal = Number(rawFilters.page);
  normalized.page = !isNaN(pageVal) && pageVal >= 1 ? Math.floor(pageVal) : 1;

  if (rawFilters.limit !== undefined && rawFilters.limit !== null && rawFilters.limit !== '') {
    const limitVal = Number(rawFilters.limit);
    if (!isNaN(limitVal) && limitVal >= 1) {
      normalized.limit = Math.min(50, Math.floor(limitVal));
    }
  }

  return normalized;
}

/**
 * Builds clean URL search params for GET /AdminUsers according to API contract.
 * Omits any parameter that is empty, null, undefined, or 'any'.
 */
export function buildAdminUsersParams(query: AdminUsersQuery): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  if (query.roles && query.roles.length > 0) {
    params.roles = query.roles.join(',');
  }
  if (query.statuses && query.statuses.length > 0) {
    params.statuses = query.statuses.join(',');
  }
  if (query.phoneVerified && query.phoneVerified !== 'any') {
    params.phoneVerified = query.phoneVerified;
  }
  if (query.hasSpots && query.hasSpots !== 'any') {
    params.hasSpots = query.hasSpots;
  }
  if (query.joinedFrom) {
    params.joinedFrom = query.joinedFrom;
  }
  if (query.joinedTo) {
    params.joinedTo = query.joinedTo;
  }
  if (typeof query.minBookings === 'number' && !isNaN(query.minBookings)) {
    params.minBookings = query.minBookings;
  }
  if (typeof query.maxBookings === 'number' && !isNaN(query.maxBookings)) {
    params.maxBookings = query.maxBookings;
  }
  if (query.sortBy) {
    params.sortBy = query.sortBy;
  }
  if (query.sortOrder) {
    params.sortOrder = query.sortOrder;
  }
  if (typeof query.page === 'number' && query.page > 0) {
    params.page = query.page;
  }
  if (typeof query.limit === 'number' && query.limit > 0) {
    params.limit = query.limit;
  }

  return params;
}

/**
 * Formats "HH:mm:ss" or ISO time to user-friendly "HH:mm".
 */
export function formatDisplayTime(timeStr?: string | null): string {
  if (!timeStr) return '--:--';
  if (timeStr.includes('T')) {
    const afterT = timeStr.split('T')[1];
    return afterT ? afterT.slice(0, 5) : '--:--';
  }
  return timeStr.slice(0, 5);
}

/**
 * Maps directory block/unblock API errors to human-friendly messages.
 */
export function formatBlockErrorMessage(err: any): string {
  const code = err?.response?.data?.error || err?.code || '';
  if (code === 'CANNOT_BLOCK_SELF') return "You can't block your own account.";
  if (code === 'SUPER_ADMIN_PROTECTED') return "The Super Admin account can't be blocked.";
  if (code === 'FORBIDDEN_ROLE') return "Only the Super Admin can block or unblock admin accounts.";
  if (code === 'NOT_AN_ADMIN') return "You don't have permission to do this.";

  const serverMsg = err?.response?.data?.message || err?.message;
  if (serverMsg) return serverMsg;
  return 'Failed to update user status.';
}
