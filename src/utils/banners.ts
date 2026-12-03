import {
  AdminBanner,
  AdminBannerForm,
  AdminBannerSortBy,
  AdminBannerStatus,
  AdminBannerType,
  AdminBannerUpsertRequest,
  AdminBannersQuery,
} from '../types';

export const BANNER_UPLOAD_ENABLED = false;
export const BANNER_RECOMMENDED_HINT = 'Recommended 1600x900 (16:9)';
export const BANNER_PROPAGATION_HINT = 'Customers may see changes within about 3 minutes.';
export const BANNER_MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB
export const BANNER_ALLOWED_UPLOAD_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const BANNER_TITLE_MIN_LENGTH = 3;
export const BANNER_TITLE_MAX_LENGTH = 200;
export const BANNER_ALT_MIN_LENGTH = 3;
export const BANNER_ALT_MAX_LENGTH = 200;
export const BANNER_ORDER_MIN = 0;
export const BANNER_ORDER_MAX = 9999;

export const LINK_URL_ERROR_MESSAGE = 'Use a path like /search or a full https:// address';

export const VALID_BANNER_TYPES: readonly AdminBannerType[] = [
  'offer',
  'announcement',
  'maintenance',
];

export const VALID_BANNER_STATUSES: readonly AdminBannerStatus[] = [
  'live',
  'scheduled',
  'hidden',
  'expired',
];

export const VALID_BANNER_SORT_FIELDS: readonly AdminBannerSortBy[] = [
  'createdAt',
  'title',
  'type',
  'order',
  'startDate',
  'endDate',
  'status',
];

export const DEFAULT_BANNER_SORT_BY: AdminBannerSortBy = 'createdAt';
export const DEFAULT_BANNER_SORT_ORDER: 'asc' | 'desc' = 'desc';

const IST_OFFSET_MINUTES = 5 * 60 + 30; // UTC+05:30, no DST
const IST_OFFSET_MS = IST_OFFSET_MINUTES * 60 * 1000;

/**
 * Returns a sensible initial sort order when switching the sort field.
 */
export function getInitialSortOrderForBannerField(field: AdminBannerSortBy): 'asc' | 'desc' {
  if (field === 'createdAt') {
    return 'desc';
  }
  return 'asc';
}

/**
 * Normalizes raw query inputs into a stable AdminBannersQuery cache key.
 * - trims search text;
 * - drops empty values, 'all', invalid enums, and defaults (createdAt desc);
 * - never includes limit (server fixes page size at 20);
 * - guarantees identical filter selections serialize identically.
 */
export function normalizeBannersQuery(
  rawFilters: Partial<AdminBannersQuery> | Record<string, any> = {}
): AdminBannersQuery {
  const normalized: AdminBannersQuery = {};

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
    (VALID_BANNER_STATUSES as readonly string[]).includes(rawFilters.status)
  ) {
    normalized.status = rawFilters.status as AdminBannerStatus;
  }

  const rawSortBy =
    typeof rawFilters.sortBy === 'string' &&
    (VALID_BANNER_SORT_FIELDS as readonly string[]).includes(rawFilters.sortBy)
      ? (rawFilters.sortBy as AdminBannerSortBy)
      : DEFAULT_BANNER_SORT_BY;

  const rawSortOrder: 'asc' | 'desc' =
    rawFilters.sortOrder === 'asc' || rawFilters.sortOrder === 'desc'
      ? rawFilters.sortOrder
      : DEFAULT_BANNER_SORT_ORDER;

  if (rawSortBy !== DEFAULT_BANNER_SORT_BY || rawSortOrder !== DEFAULT_BANNER_SORT_ORDER) {
    if (rawSortBy !== DEFAULT_BANNER_SORT_BY) {
      normalized.sortBy = rawSortBy;
    }
    if (rawSortOrder !== DEFAULT_BANNER_SORT_ORDER) {
      normalized.sortOrder = rawSortOrder;
    }
  }

  const pageVal = Number(rawFilters.page);
  normalized.page = !isNaN(pageVal) && pageVal >= 1 ? Math.floor(pageVal) : 1;

  return normalized;
}

/**
 * Builds query params for GET /admin/banners. Never sends `limit`.
 */
export function buildAdminBannersParams(
  query: AdminBannersQuery
): Record<string, string | number> {
  const params: Record<string, string | number> = {};

  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  if (query.status && query.status !== 'all') {
    params.status = query.status;
  }

  params.sortBy = query.sortBy || DEFAULT_BANNER_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_BANNER_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;

  return params;
}

/**
 * Converts an IST wall-clock datetime-local string ("yyyy-MM-ddTHH:mm" or with ":ss")
 * into an ISO-8601 UTC string ("yyyy-MM-ddTHH:mm:ss.sssZ").
 * Independent of the browser or host OS timezone. IST is always UTC+05:30.
 */
export function istInputToUtcIso(istInput: string | null | undefined): string | null {
  if (!istInput || typeof istInput !== 'string') return null;
  const trimmed = istInput.trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] ? Number(match[6]) : 0;

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31 ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59 ||
    second < 0 ||
    second > 59
  ) {
    return null;
  }

  const istAsUtcMs = Date.UTC(year, month - 1, day, hour, minute, second, 0);
  const check = new Date(istAsUtcMs);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  return new Date(istAsUtcMs - IST_OFFSET_MS).toISOString();
}

/**
 * Converts an ISO-8601 UTC string into an IST datetime-local input string ("yyyy-MM-ddTHH:mm").
 * Independent of the browser or host OS timezone. IST is always UTC+05:30.
 */
export function utcIsoToIstInput(utcIso: string | null | undefined): string {
  if (!utcIso || typeof utcIso !== 'string') return '';
  const trimmed = utcIso.trim();
  if (!trimmed) return '';

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const parsed = new Date(hasTimezone ? trimmed : `${trimmed}Z`);
  if (isNaN(parsed.getTime())) return '';

  const istDate = new Date(parsed.getTime() + IST_OFFSET_MS);
  const pad = (n: number) => String(n).padStart(2, '0');

  const y = istDate.getUTCFullYear();
  const m = pad(istDate.getUTCMonth() + 1);
  const d = pad(istDate.getUTCDate());
  const h = pad(istDate.getUTCHours());
  const min = pad(istDate.getUTCMinutes());

  return `${y}-${m}-${d}T${h}:${min}`;
}

/**
 * Formats an ISO-8601 UTC timestamp in IST with time explicitly labeled "IST".
 * Example: "02 Dec 2026, 14:30 IST"
 */
export function formatBannerIstDateTime(isoStr: string | null | undefined): string {
  if (!isoStr || typeof isoStr !== 'string') return '-';
  const trimmed = isoStr.trim();
  if (!trimmed) return '-';

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTimezone ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} IST`;
}

/**
 * Formats an ISO-8601 UTC timestamp as a readable IST date + time for attribution.
 */
export function formatBannerIstDate(isoStr: string | null | undefined): string {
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
 * Normalizes raw banner type from backend responses into canonical AdminBannerType.
 */
export function normalizeBannerType(raw?: string | null): AdminBannerType {
  const lower = (raw || '').trim().toLowerCase();
  if (lower === 'announcement') return 'announcement';
  if (lower === 'maintenance' || lower === 'maintenance_notice' || lower === 'maintenancenotice') {
    return 'maintenance';
  }
  return 'offer';
}

export function formatBannerTypeLabel(raw?: string | null): string {
  const type = normalizeBannerType(raw);
  switch (type) {
    case 'announcement':
      return 'Announcement';
    case 'maintenance':
      return 'Maintenance notice';
    case 'offer':
    default:
      return 'Offer';
  }
}

/**
 * Validates optional banner click-through link URL.
 * Allows empty string, internal path starting with "/" (not "//" or "/\"),
 * or full "https://" URL. Never accepts javascript:, http://, or //host.
 */
export function validateBannerLinkUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  if (/[\s\u0000-\u001f]/.test(trimmed)) {
    return LINK_URL_ERROR_MESSAGE;
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
      return LINK_URL_ERROR_MESSAGE;
    }
    return null;
  }

  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === 'https:' && parsed.hostname.length > 0) {
        return null;
      }
    } catch {
      return LINK_URL_ERROR_MESSAGE;
    }
  }

  return LINK_URL_ERROR_MESSAGE;
}

/**
 * Validates required Image URL for Offer and Announcement banners (https:// only).
 */
export function validateHttpsImageUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) {
    return 'Image URL is required.';
  }
  if (/[\s\u0000-\u001f]/.test(trimmed) || !trimmed.startsWith('https://')) {
    return 'Enter a valid https:// image URL.';
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' && parsed.hostname.length > 0) {
      return null;
    }
  } catch {
    return 'Enter a valid https:// image URL.';
  }
  return 'Enter a valid https:// image URL.';
}

/**
 * Validates a file chosen for banner upload (JPG, PNG, or WebP, max 2 MB).
 */
export function validateBannerUploadFile(file: File): string | null {
  if (!BANNER_ALLOWED_UPLOAD_TYPES.includes(file.type)) {
    return 'Invalid file format. Upload JPG, PNG, or WebP images only.';
  }
  if (file.size > BANNER_MAX_UPLOAD_BYTES) {
    return 'File size exceeds the 2 MB limit.';
  }
  return null;
}

export interface BannerScheduleValidationResult {
  startError: string | null;
  endError: string | null;
  startUtcIso: string | undefined;
  endUtcIso: string | null;
}

/**
 * Validates Starts (optional IST datetime-local) and Ends (required IST datetime-local).
 * Ends must be in the future and strictly after Starts (or now if Starts is blank).
 */
export function validateBannerSchedule(
  startInput: string,
  endInput: string,
  nowMs: number = Date.now()
): BannerScheduleValidationResult {
  let startError: string | null = null;
  let endError: string | null = null;
  let startUtcIso: string | undefined = undefined;
  let endUtcIso: string | null = null;

  const trimmedStart = (startInput || '').trim();
  if (trimmedStart) {
    const parsedStart = istInputToUtcIso(trimmedStart);
    if (!parsedStart) {
      startError = 'Enter a valid start date and time in IST.';
    } else {
      startUtcIso = parsedStart;
    }
  }

  const trimmedEnd = (endInput || '').trim();
  if (!trimmedEnd) {
    endError = 'End date and time is required.';
  } else {
    const parsedEnd = istInputToUtcIso(trimmedEnd);
    if (!parsedEnd) {
      endError = 'Enter a valid end date and time in IST.';
    } else {
      const endMs = Date.parse(parsedEnd);
      if (endMs <= nowMs) {
        endError = 'End date and time must be in the future (IST).';
      } else if (startUtcIso && endMs <= Date.parse(startUtcIso)) {
        endError = 'End date and time must be after the start time.';
      } else {
        endUtcIso = parsedEnd;
      }
    }
  }

  return { startError, endError, startUtcIso, endUtcIso };
}

export interface BannerFormValidationErrors {
  title?: string;
  imageUrl?: string;
  altText?: string;
  linkUrl?: string;
  displayOrder?: string;
  startDate?: string;
  endDate?: string;
}

/**
 * Validates the complete AdminBannerForm.
 */
export function validateAdminBannerForm(
  form: AdminBannerForm,
  nowMs: number = Date.now()
): BannerFormValidationErrors {
  const errors: BannerFormValidationErrors = {};
  const trimmedTitle = (form.title || '').trim();
  if (trimmedTitle.length < BANNER_TITLE_MIN_LENGTH || trimmedTitle.length > BANNER_TITLE_MAX_LENGTH) {
    errors.title = `Title must be between ${BANNER_TITLE_MIN_LENGTH} and ${BANNER_TITLE_MAX_LENGTH} characters.`;
  }

  if (form.bannerType !== 'maintenance') {
    const imgErr = validateHttpsImageUrl(form.imageUrl);
    if (imgErr) {
      errors.imageUrl = imgErr;
    }

    const trimmedAlt = (form.altText || '').trim();
    if (trimmedAlt.length < BANNER_ALT_MIN_LENGTH || trimmedAlt.length > BANNER_ALT_MAX_LENGTH) {
      errors.altText = `Alt text must be between ${BANNER_ALT_MIN_LENGTH} and ${BANNER_ALT_MAX_LENGTH} characters.`;
    }
  }

  const linkErr = validateBannerLinkUrl(form.linkUrl);
  if (linkErr) {
    errors.linkUrl = linkErr;
  }

  if (
    !Number.isInteger(form.displayOrder) ||
    form.displayOrder < BANNER_ORDER_MIN ||
    form.displayOrder > BANNER_ORDER_MAX
  ) {
    errors.displayOrder = `Display order must be a whole number between ${BANNER_ORDER_MIN} and ${BANNER_ORDER_MAX}.`;
  }

  const schedule = validateBannerSchedule(form.startDate, form.endDate, nowMs);
  if (schedule.startError) {
    errors.startDate = schedule.startError;
  }
  if (schedule.endError) {
    errors.endDate = schedule.endError;
  }

  return errors;
}

/**
 * Builds the AdminBannerUpsertRequest body for POST / PUT /admin/banners.
 * Omits startDate when empty so the backend defaults to now.
 */
export function buildBannerUpsertRequest(form: AdminBannerForm): AdminBannerUpsertRequest {
  const startUtc = form.startDate.trim() ? istInputToUtcIso(form.startDate) : null;
  const endUtc = istInputToUtcIso(form.endDate) || '';
  const isMaintenance = form.bannerType === 'maintenance';
  const trimmedLink = form.linkUrl.trim();
  const clampedOrder = Math.min(
    BANNER_ORDER_MAX,
    Math.max(BANNER_ORDER_MIN, Math.trunc(Number(form.displayOrder) || 0))
  );

  const payload: AdminBannerUpsertRequest = {
    title: form.title.trim(),
    bannerType: form.bannerType,
    altText: isMaintenance ? null : form.altText.trim(),
    imageUrl: isMaintenance ? null : form.imageUrl.trim(),
    linkUrl: trimmedLink ? trimmedLink : null,
    displayOrder: clampedOrder,
    isActive: Boolean(form.isActive),
    endDate: endUtc,
  };

  if (startUtc) {
    payload.startDate = startUtc;
  }

  return payload;
}

/**
 * Converts an AdminBanner item into initial AdminBannerForm values for edit/view/duplicate.
 */
export function bannerToFormValues(
  banner: AdminBanner,
  mode: 'edit' | 'view' | 'duplicate'
): AdminBannerForm {
  const isDuplicate = mode === 'duplicate';
  return {
    bannerType: normalizeBannerType(banner.bannerType),
    title: banner.title || '',
    imageUrl: banner.imageUrl || '',
    altText: banner.altText || '',
    linkUrl: banner.linkUrl || '',
    displayOrder: Number.isFinite(banner.displayOrder) ? banner.displayOrder : 0,
    startDate: isDuplicate ? '' : utcIsoToIstInput(banner.startDate),
    endDate: isDuplicate ? '' : utcIsoToIstInput(banner.endDate),
    isActive: banner.isActive,
  };
}

/**
 * Extracts structured backend error code from an Axios or service error.
 */
export function extractBannerErrorCode(err: any): string {
  return String(
    err?.response?.data?.errorCode ||
      err?.response?.data?.error ||
      err?.code ||
      ''
  ).trim();
}

export type BannerErrorContext = 'list' | 'save' | 'status' | 'upload';

/**
 * Maps Banners API errors to exact user-facing messages.
 */
export function formatBannerErrorMessage(
  err: any,
  context: BannerErrorContext = 'list'
): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractBannerErrorCode(err);
  const serverMsg =
    typeof err?.response?.data?.message === 'string'
      ? err.response.data.message.trim()
      : typeof err?.message === 'string'
      ? err.message.trim()
      : '';

  if (code === 'BANNER_NOT_FOUND' || status === 404) {
    return 'This banner no longer exists';
  }
  if (code === 'BANNER_EXPIRED' || status === 409) {
    return "This banner has expired and can't be changed. Use Duplicate to create a new one.";
  }
  if (code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN' || status === 403) {
    return "You don't have permission to manage banners";
  }
  if (code === 'INVALID_INPUT' || status === 400) {
    return serverMsg || 'Invalid banner details. Please check your entries.';
  }

  if (serverMsg) return serverMsg;
  if (context === 'save') return 'Unable to save banner. Please try again.';
  if (context === 'status') return 'Unable to update banner visibility. Please try again.';
  if (context === 'upload') return 'Unable to upload banner image. Please try again.';
  return 'Failed to load banners. Please try again.';
}
