import {
  AdminBookingsQuery,
  AdminBookingSortBy,
  AdminBookingStatus,
  AdminBookingVehicleType,
} from '../types';

export const VALID_BOOKING_STATUSES: readonly AdminBookingStatus[] = [
  'upcoming',
  'active',
  'completed',
  'cancelled',
];

export const VALID_BOOKING_VEHICLE_TYPES: readonly AdminBookingVehicleType[] = [
  'car',
  'bike',
];

export const VALID_BOOKING_SORT_FIELDS: readonly AdminBookingSortBy[] = [
  'createdAt',
  'driver',
  'vehicle',
  'space',
  'owner',
  'city',
  'slot',
  'startTime',
  'amount',
  'status',
];

export const DEFAULT_BOOKING_SORT_BY: AdminBookingSortBy = 'startTime';
export const DEFAULT_BOOKING_SORT_ORDER: 'asc' | 'desc' = 'desc';

export function isValidBookingDateString(val: unknown): val is string {
  if (typeof val !== 'string') return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

/**
 * Returns the initial sort direction when switching to a column/field.
 * - startTime, amount, createdAt start descending
 * - driver, vehicle, space, owner, city, slot, status start ascending
 */
export function getInitialSortOrderForBookingField(field: AdminBookingSortBy): 'asc' | 'desc' {
  if (field === 'startTime' || field === 'amount' || field === 'createdAt') {
    return 'desc';
  }
  return 'asc';
}

/**
 * Computes next sort state when clicking a sortable column header or dropdown.
 */
export function getNextBookingSort(
  currentSortBy: AdminBookingSortBy,
  currentSortOrder: 'asc' | 'desc',
  targetField: AdminBookingSortBy
): { sortBy: AdminBookingSortBy; sortOrder: 'asc' | 'desc' } {
  if (currentSortBy === targetField) {
    return {
      sortBy: targetField,
      sortOrder: currentSortOrder === 'asc' ? 'desc' : 'asc',
    };
  }
  return {
    sortBy: targetField,
    sortOrder: getInitialSortOrderForBookingField(targetField),
  };
}

/**
 * Normalizes raw filter inputs into a canonical query object for cache keys & requests.
 * Pure function:
 * - trims search text and city;
 * - drops empty strings, 'all', invalid enums, and default sort values (startTime desc);
 * - ensures page >= 1 (page size is fixed at 20 on the server);
 * - guarantees identical selections produce the exact same object & key.
 */
export function normalizeBookingsQuery(
  rawFilters: Partial<AdminBookingsQuery> | Record<string, any> = {}
): AdminBookingsQuery {
  const normalized: AdminBookingsQuery = {};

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
    (VALID_BOOKING_STATUSES as readonly string[]).includes(rawFilters.status)
  ) {
    normalized.status = rawFilters.status as AdminBookingStatus;
  }

  if (rawFilters.city && typeof rawFilters.city === 'string') {
    const trimmedCity = rawFilters.city.trim();
    if (trimmedCity && trimmedCity.toLowerCase() !== 'all') {
      normalized.city = trimmedCity;
    }
  }

  if (
    rawFilters.vehicleType &&
    typeof rawFilters.vehicleType === 'string' &&
    rawFilters.vehicleType !== 'all' &&
    (VALID_BOOKING_VEHICLE_TYPES as readonly string[]).includes(rawFilters.vehicleType)
  ) {
    normalized.vehicleType = rawFilters.vehicleType as AdminBookingVehicleType;
  }

  if (isValidBookingDateString(rawFilters.dateFrom)) {
    normalized.dateFrom = rawFilters.dateFrom.trim();
  }

  if (isValidBookingDateString(rawFilters.dateTo)) {
    normalized.dateTo = rawFilters.dateTo.trim();
  }

  const rawSortBy =
    typeof rawFilters.sortBy === 'string' &&
    (VALID_BOOKING_SORT_FIELDS as readonly string[]).includes(rawFilters.sortBy)
      ? (rawFilters.sortBy as AdminBookingSortBy)
      : DEFAULT_BOOKING_SORT_BY;

  const rawSortOrder: 'asc' | 'desc' =
    rawFilters.sortOrder === 'asc' || rawFilters.sortOrder === 'desc'
      ? rawFilters.sortOrder
      : DEFAULT_BOOKING_SORT_ORDER;

  if (rawSortBy !== DEFAULT_BOOKING_SORT_BY || rawSortOrder !== DEFAULT_BOOKING_SORT_ORDER) {
    if (rawSortBy !== DEFAULT_BOOKING_SORT_BY) {
      normalized.sortBy = rawSortBy;
    }
    if (rawSortOrder !== DEFAULT_BOOKING_SORT_ORDER) {
      normalized.sortOrder = rawSortOrder;
    }
  }

  const pageVal = Number(rawFilters.page);
  normalized.page = !isNaN(pageVal) && pageVal >= 1 ? Math.floor(pageVal) : 1;

  return normalized;
}

/**
 * Builds clean URL query params for GET /admin/bookings.
 * Omits empty, undefined, and 'all' parameters; resolves canonical defaults for sort/page.
 * Page size (20 rows) is fixed on the server; client never sends limit.
 */
export function buildAdminBookingsParams(
  query: AdminBookingsQuery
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
  if (query.vehicleType && query.vehicleType !== 'all') {
    params.vehicleType = query.vehicleType;
  }
  if (query.dateFrom && isValidBookingDateString(query.dateFrom)) {
    params.dateFrom = query.dateFrom.trim();
  }
  if (query.dateTo && isValidBookingDateString(query.dateTo)) {
    params.dateTo = query.dateTo.trim();
  }

  params.sortBy = query.sortBy || DEFAULT_BOOKING_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_BOOKING_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;

  return params;
}

/**
 * Formats parking space local wall-clock date ("yyyy-MM-dd") as "dd/MM/yyyy"
 * strictly via string manipulation without Date/timezone conversion.
 */
export function formatWallClockDate(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return '-';
  const datePart = (dateStr.includes('T') ? dateStr.split('T')[0] : dateStr).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return datePart || '-';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Formats parking space local wall-clock time ("HH:mm:ss" or "HH:mm") as "HH:mm"
 * strictly via string manipulation without Date/timezone conversion.
 */
export function formatWallClockTime(timeStr?: string | null): string {
  if (!timeStr || typeof timeStr !== 'string') return '-';
  const rawTime = (timeStr.includes('T') ? timeStr.split('T')[1] : timeStr).trim();
  const match = /^(\d{2}):(\d{2})/.exec(rawTime);
  if (!match) return rawTime || '-';
  return `${match[1]}:${match[2]}`;
}

function parseWallClockMinutes(timeStr?: string | null): number | null {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const rawTime = (timeStr.includes('T') ? timeStr.split('T')[1] : timeStr).trim();
  const match = /^(\d{2}):(\d{2})/.exec(rawTime);
  if (!match) return null;
  const hours = Number(match[1]);
  const mins = Number(match[2]);
  if (isNaN(hours) || isNaN(mins)) return null;
  return hours * 60 + mins;
}

/**
 * Formats duration in minutes (or calculates from wall-clock startTime/endTime) as e.g. "2h 30m".
 */
export function formatDurationMinutes(
  durationMinutes?: number | null,
  startTime?: string | null,
  endTime?: string | null
): string {
  let mins = typeof durationMinutes === 'number' && !isNaN(durationMinutes) && durationMinutes > 0
    ? Math.round(durationMinutes)
    : null;

  if (mins === null && startTime && endTime) {
    const startMins = parseWallClockMinutes(startTime);
    const endMins = parseWallClockMinutes(endTime);
    if (startMins !== null && endMins !== null) {
      mins = endMins > startMins ? endMins - startMins : endMins + 24 * 60 - startMins;
    }
  }

  if (mins === null || mins <= 0) return '-';

  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours > 0 && rem > 0) return `${hours}h ${rem}m`;
  if (hours > 0) return `${hours}h`;
  return `${rem}m`;
}

/**
 * Formats a UTC ISO timestamp in IST (Asia/Kolkata).
 */
export function formatUtcToIst(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '-';
  const trimmed = isoStr.trim();
  if (!trimmed) return '-';

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const normalizedIso = hasTimezone ? trimmed : `${trimmed}Z`;
  const date = new Date(normalizedIso);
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
export function extractBookingErrorCode(err: any): string {
  return String(
    err?.response?.data?.errorCode ||
      err?.response?.data?.error ||
      err?.code ||
      ''
  ).trim();
}

/**
 * Maps booking list / detail API errors to user-facing messages.
 */
export function formatBookingErrorMessage(err: any): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractBookingErrorCode(err);

  if (status === 403 || code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN') {
    return "You don't have permission to view bookings";
  }
  if (status === 404 || code === 'BOOKING_NOT_FOUND') {
    return 'Booking not found.';
  }

  const serverMsg = err?.response?.data?.message || err?.message;
  if (serverMsg && typeof serverMsg === 'string') return serverMsg;
  return 'Failed to load bookings. Please try again.';
}

/**
 * Maps POST /admin/bookings and verification error codes to plain user-facing messages.
 */
export function formatCreateBookingErrorMessage(err: any): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractBookingErrorCode(err);

  switch (code) {
    case 'USER_NOT_FOUND':
      return 'Selected user account could not be found.';
    case 'USER_BLOCKED':
      return 'This user account is blocked and cannot create new bookings.';
    case 'SPACE_NOT_AVAILABLE':
      return 'This parking facility is currently unavailable for bookings.';
    case 'SPACE_OWNED_BY_USER':
      return 'A host cannot book their own parking space.';
    case 'VEHICLE_NOT_FOUND':
      return 'Selected vehicle could not be found.';
    case 'VEHICLE_TYPE_NOT_SUPPORTED':
      return 'Selected vehicle type is not supported at this parking facility.';
    case 'INVALID_DURATION':
      return 'Invalid booking duration. Bookings must be at least 30 minutes and end by 23:59.';
    case 'PAST_TIME_NOT_ALLOWED':
      return 'Cannot create a booking in the past for this facility timezone.';
    case 'SLOT_REQUIRED':
      return 'Please select an available parking slot.';
    case 'SLOT_INVALID':
      return 'The selected parking slot is invalid for this facility or vehicle type.';
    case 'VEHICLE_CONFLICT':
      return 'This vehicle already has an overlapping booking in the selected time window.';
    case 'SLOT_CONFLICT':
      return 'The selected parking slot was just booked for this time window. Please pick another slot.';
    case 'BOOKING_FAILED':
      return 'Unable to create booking right now. Please check the details and try again.';
    default:
      break;
  }

  if (status === 404) return 'Requested user, facility, or vehicle was not found.';
  if (status === 409) return 'A slot or vehicle conflict occurred. Please select another slot or time.';

  const serverMsg = err?.response?.data?.message || err?.message;
  if (serverMsg && typeof serverMsg === 'string') return serverMsg;
  return 'Unable to create booking. Please try again.';
}

/**
 * Maps POST /admin/bookings/{id}/cancel error codes to plain user-facing messages.
 */
export function formatCancelBookingErrorMessage(err: any): string {
  const status = err?.response?.status ?? err?.status;
  const code = extractBookingErrorCode(err);

  if (code === 'BOOKING_NOT_CANCELLABLE' || status === 409) {
    return 'This booking can no longer be cancelled (it may have already ended or been cancelled)';
  }
  if (code === 'BOOKING_NOT_FOUND' || status === 404) {
    return 'Booking not found.';
  }
  if (code === 'INVALID_INPUT') {
    return 'Please enter a reason of at least 10 characters';
  }
  if (status === 403 || code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN') {
    return "You don't have permission to cancel bookings.";
  }

  const serverMsg = err?.response?.data?.message || err?.message;
  if (serverMsg && typeof serverMsg === 'string') return serverMsg;
  return 'Failed to cancel booking. Please try again.';
}

/**
 * Masks mobile numbers in lookup results while keeping leading country/prefix & last 2 digits.
 */
export function maskMobileNumber(mobile?: string | null): string {
  if (!mobile) return '-';
  const clean = mobile.replace(/\s+/g, '');
  if (clean.length >= 10) {
    return `${clean.slice(0, 5)} ••••${clean.slice(-2)}`;
  }
  return mobile;
}

