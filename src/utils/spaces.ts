import {
  AdminChecklistItem,
  AdminChecklistState,
  AdminRole,
  AdminSpaceChecklistEntry,
  AdminSpaceSortBy,
  AdminSpaceStatus,
  AdminSpacesQuery,
  UpdateAdminSpaceVerificationRequest,
} from '../types';

export const VALID_SPACE_STATUSES: readonly AdminSpaceStatus[] = [
  'pending',
  'live',
  'disabled',
  'rejected',
];

export const VALID_SPACE_SORT_FIELDS: readonly AdminSpaceSortBy[] = [
  'createdAt',
  'title',
  'host',
  'city',
  'price',
  'status',
];

export const DEFAULT_SPACE_SORT_BY: AdminSpaceSortBy = 'createdAt';
export const DEFAULT_SPACE_SORT_ORDER: 'asc' | 'desc' = 'desc';

export const SPACE_REASON_MIN_LENGTH = 10;
export const SPACE_REASON_MAX_LENGTH = 500;
export const CHECKLIST_REMARK_MAX_LENGTH = 300;
export const CHECKLIST_LABEL_MIN_LENGTH = 3;
export const CHECKLIST_LABEL_MAX_LENGTH = 200;
export const CHECKLIST_DESC_MAX_LENGTH = 500;

/**
 * Returns default initial sort direction for a given Parking Spaces sort field.
 */
export function getInitialSortOrderForSpaceField(field: AdminSpaceSortBy): 'asc' | 'desc' {
  if (field === 'createdAt' || field === 'price') {
    return 'desc';
  }
  return 'asc';
}

/**
 * Normalizes raw filter inputs into a canonical query object for cache keys & API requests.
 * Pure function:
 * - trims search text and city;
 * - drops empty strings, 'all', invalid enums, and default sort values (createdAt desc);
 * - ensures page >= 1 (page size is fixed at 20 on the server; client never sends limit);
 * - guarantees identical selections produce the exact same object & key.
 */
export function normalizeSpacesQuery(
  rawFilters: Partial<AdminSpacesQuery> | Record<string, any> = {}
): AdminSpacesQuery {
  const normalized: AdminSpacesQuery = {};

  if (rawFilters.search && typeof rawFilters.search === 'string') {
    const trimmed = rawFilters.search.trim();
    if (trimmed) {
      normalized.search = trimmed;
    }
  }

  if (
    rawFilters.status &&
    typeof rawFilters.status === 'string' &&
    rawFilters.status !== 'all' &&
    (VALID_SPACE_STATUSES as readonly string[]).includes(rawFilters.status)
  ) {
    normalized.status = rawFilters.status as AdminSpaceStatus;
  }

  if (rawFilters.city && typeof rawFilters.city === 'string') {
    const trimmedCity = rawFilters.city.trim();
    if (trimmedCity && trimmedCity.toLowerCase() !== 'all') {
      normalized.city = trimmedCity;
    }
  }

  const rawSortBy =
    typeof rawFilters.sortBy === 'string' &&
    (VALID_SPACE_SORT_FIELDS as readonly string[]).includes(rawFilters.sortBy)
      ? (rawFilters.sortBy as AdminSpaceSortBy)
      : DEFAULT_SPACE_SORT_BY;

  const rawSortOrder: 'asc' | 'desc' =
    rawFilters.sortOrder === 'asc' || rawFilters.sortOrder === 'desc'
      ? rawFilters.sortOrder
      : DEFAULT_SPACE_SORT_ORDER;

  if (rawSortBy !== DEFAULT_SPACE_SORT_BY || rawSortOrder !== DEFAULT_SPACE_SORT_ORDER) {
    if (rawSortBy !== DEFAULT_SPACE_SORT_BY) {
      normalized.sortBy = rawSortBy;
    }
    if (rawSortOrder !== DEFAULT_SPACE_SORT_ORDER) {
      normalized.sortOrder = rawSortOrder;
    }
  }

  const pageVal = Number(rawFilters.page);
  normalized.page = !isNaN(pageVal) && pageVal >= 1 ? Math.floor(pageVal) : 1;

  return normalized;
}

/**
 * Builds clean query params for GET /admin/parking-spaces.
 * Omits empty, undefined, and 'all' parameters; resolves canonical defaults for sort/page.
 * Page size (20 rows) is fixed on the server; client never sends limit.
 */
export function buildAdminSpacesParams(
  query: AdminSpacesQuery
): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  if (query.status && query.status !== 'all') {
    params.status = query.status;
  }
  if (query.city && query.city.trim() && query.city.trim().toLowerCase() !== 'all') {
    params.city = query.city.trim();
  }

  params.sortBy = query.sortBy || DEFAULT_SPACE_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_SPACE_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;

  return params;
}

/**
 * Formats car & bike bay counts, omitting a zero count.
 * Examples:
 * - (12, 20) -> "12 car bays · 20 bike bays"
 * - (8, 0) -> "8 car bays"
 * - (0, 15) -> "15 bike bays"
 * - (0, 0) -> "0 bays"
 */
export function formatSpaceCapacity(carSlots: number, bikeSlots: number): string {
  const parts: string[] = [];
  if (carSlots > 0) {
    parts.push(`${carSlots} car ${carSlots === 1 ? 'bay' : 'bays'}`);
  }
  if (bikeSlots > 0) {
    parts.push(`${bikeSlots} bike ${bikeSlots === 1 ? 'bay' : 'bays'}`);
  }
  return parts.length > 0 ? parts.join(' · ') : '0 bays';
}

export interface ChecklistDraftItem {
  state: AdminChecklistState;
  remark: string;
}

export type ChecklistDraftMap = Record<string, ChecklistDraftItem>;

/**
 * Builds an initial local draft map from the server checklist entries.
 */
export function buildChecklistDraft(checklist: AdminSpaceChecklistEntry[]): ChecklistDraftMap {
  const draft: ChecklistDraftMap = {};
  for (const entry of checklist) {
    draft[entry.itemId] = {
      state: entry.state || 'pending',
      remark: entry.remark || '',
    };
  }
  return draft;
}

/**
 * Computes mandatory verification progress across active checklist items using the draft (or server entries).
 */
export function getSpaceMandatoryProgress(
  checklist: AdminSpaceChecklistEntry[],
  draft?: ChecklistDraftMap
): {
  verifiedMandatory: number;
  totalMandatory: number;
  allMandatoryVerified: boolean;
} {
  const activeMandatory = checklist.filter((item) => item.active && item.mandatory);
  let verifiedMandatory = 0;

  for (const item of activeMandatory) {
    const state = draft?.[item.itemId]?.state ?? item.state;
    if (state === 'verified') {
      verifiedMandatory += 1;
    }
  }

  return {
    verifiedMandatory,
    totalMandatory: activeMandatory.length,
    allMandatoryVerified: verifiedMandatory === activeMandatory.length,
  };
}

/**
 * Returns labels of checklist items set to 'na' without a valid non-empty remark (1..300 chars).
 */
export function getChecklistValidationErrors(
  checklist: AdminSpaceChecklistEntry[],
  draft: ChecklistDraftMap
): string[] {
  const errors: string[] = [];

  for (const item of checklist) {
    if (!item.active) continue;
    const current = draft[item.itemId];
    if (!current) continue;

    const trimmedRemark = (current.remark || '').trim();
    if (current.state === 'na' && !trimmedRemark) {
      errors.push(`"${item.label}" requires a remark when marked N/A.`);
    } else if (trimmedRemark.length > CHECKLIST_REMARK_MAX_LENGTH) {
      errors.push(
        `"${item.label}" remark must not exceed ${CHECKLIST_REMARK_MAX_LENGTH} characters.`
      );
    }
  }

  return errors;
}

/**
 * Returns ONLY checklist items whose state or trimmed remark differs from the server state.
 */
export function getChangedChecklistItems(
  originalChecklist: AdminSpaceChecklistEntry[],
  draft: ChecklistDraftMap
): UpdateAdminSpaceVerificationRequest['items'] {
  const changed: UpdateAdminSpaceVerificationRequest['items'] = [];

  for (const item of originalChecklist) {
    if (!item.active) continue;
    const next = draft[item.itemId];
    if (!next) continue;

    const origState = item.state || 'pending';
    const origRemark = (item.remark || '').trim();
    const nextRemark = (next.remark || '').trim();

    if (next.state !== origState || nextRemark !== origRemark) {
      changed.push({
        itemId: item.itemId,
        state: next.state,
        remark: nextRemark ? nextRemark : null,
      });
    }
  }

  return changed;
}

/**
 * Role matrix helpers for Parking Spaces actions.
 */
export function canEditSpaceVerification(
  role: AdminRole | null | undefined,
  status: AdminSpaceStatus | undefined
): boolean {
  if (status !== 'pending') return false;
  return role === 'superadmin' || role === 'admin' || role === 'fieldofficer';
}

export function canToggleSpaceAvailability(
  role: AdminRole | null | undefined,
  status: AdminSpaceStatus | undefined
): boolean {
  if (status !== 'live' && status !== 'disabled') return false;
  return (
    role === 'superadmin' ||
    role === 'admin' ||
    role === 'operations' ||
    role === 'fieldofficer'
  );
}

export function canManageChecklistItems(role: AdminRole | null | undefined): boolean {
  return role === 'superadmin' || role === 'admin' || role === 'operations';
}

/**
 * Formats an ISO-8601 UTC timestamp as a readable IST date (e.g. "12/11/2026").
 */
export function formatSpaceIstDate(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '-';
  const trimmed = isoStr.trim();
  if (!trimmed) return '-';
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTimezone ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

/**
 * Formats an ISO-8601 UTC timestamp in IST with time (e.g. "12/11/2026, 14:30 IST").
 */
export function formatSpaceIstDateTime(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '-';
  const trimmed = isoStr.trim();
  if (!trimmed) return '-';
  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTimezone ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} IST`;
}

/**
 * Extracts structured backend error code from an Axios or service error.
 */
export function extractSpaceErrorCode(err: any): string {
  return String(
    err?.response?.data?.errorCode ||
      err?.response?.data?.error ||
      err?.code ||
      ''
  ).trim();
}

export type SpaceErrorContext =
  | 'list'
  | 'detail'
  | 'verification'
  | 'review'
  | 'availability'
  | 'checklist';

/**
 * Maps Parking Spaces & Checklist API errors to clear user-facing messages.
 */
export function formatSpaceErrorMessage(
  err: any,
  context: SpaceErrorContext = 'list'
): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractSpaceErrorCode(err);
  const serverMsg =
    typeof err?.response?.data?.message === 'string'
      ? err.response.data.message.trim()
      : typeof err?.message === 'string'
      ? err.message.trim()
      : '';

  if (code === 'SPACE_NOT_FOUND' || (status === 404 && context !== 'checklist')) {
    return 'This parking space no longer exists';
  }
  if (code === 'ITEM_NOT_FOUND' || (status === 404 && context === 'checklist')) {
    return serverMsg || 'Checklist item no longer exists';
  }
  if (code === 'SPACE_NOT_PENDING') {
    return 'This space is no longer pending review. Refreshing...';
  }
  if (code === 'SPACE_NOT_APPROVED') {
    return 'Only approved spaces can be disabled or enabled. Refreshing...';
  }
  if (code === 'MANDATORY_ITEMS_PENDING') {
    return (
      serverMsg ||
      'All mandatory verification checklist items must be marked Verified before approving.'
    );
  }
  if (code === 'INVALID_ACTION' || code === 'INVALID_INPUT') {
    return serverMsg || 'Invalid input provided. Please review your entries.';
  }
  if (code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN' || status === 403) {
    if (context === 'list') {
      return "You don't have permission to view parking spaces";
    }
    return "Your role can't do this";
  }

  if (serverMsg) return serverMsg;
  if (context === 'detail') return 'Unable to load parking space details.';
  if (context === 'checklist') return 'Unable to load verification checklist.';
  return 'Failed to load parking spaces. Please try again.';
}

/**
 * Groups checklist entries or items by category while preserving order.
 */
export function groupChecklistByCategory<T extends { category: string }>(
  items: T[]
): [string, T[]][] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const category = item.category?.trim() || 'General';
    const existing = groups.get(category);
    if (existing) {
      existing.push(item);
    } else {
      groups.set(category, [item]);
    }
  }
  return Array.from(groups.entries());
}

export function sortAdminChecklistItems(items: AdminChecklistItem[]): AdminChecklistItem[] {
  return [...items].sort((a, b) => a.order - b.order);
}

export type SpaceDetailTab = 'verification' | 'reviews';

/**
 * Pending spaces default to Verification; approved/disabled/rejected spaces default to Reviews.
 */
export function getDefaultSpaceDetailTab(status?: AdminSpaceStatus): SpaceDetailTab {
  if (status === 'pending' || !status) {
    return 'verification';
  }
  return 'reviews';
}

export function getReviewerInitial(name?: string | null): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  return trimmed ? trimmed.charAt(0).toUpperCase() : '?';
}

export function getRatingBarPercentage(count: number, totalCount: number): number {
  if (!Number.isFinite(count) || !Number.isFinite(totalCount) || totalCount <= 0 || count <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (count / totalCount) * 100));
}

export function formatReviewCountLabel(count: number): string {
  const safe = Number.isFinite(count) && count > 0 ? Math.floor(count) : 0;
  return `${safe} ${safe === 1 ? 'review' : 'reviews'}`;
}

/**
 * Maps GET /admin/reviews/{id} errors to exact user-facing copy.
 */
export function formatSpaceReviewsErrorMessage(err: any): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractSpaceErrorCode(err);

  if (code === 'SPACE_NOT_FOUND' || status === 404) {
    return 'This parking space no longer exists';
  }
  if (code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN' || status === 403) {
    return "You don't have permission to view reviews";
  }
  return 'Unable to load reviews. Please try again.';
}

