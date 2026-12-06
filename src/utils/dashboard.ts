export interface DashboardMonthOption {
  value: string; // "yyyy-MM"
  label: string; // e.g. "December 2026"
}

/**
 * Extracts the current year and 1-based month in IST (Asia/Kolkata)
 * regardless of the browser or host OS timezone.
 */
export function getCurrentIstYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
  key: string;
} {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  }).formatToParts(now);

  const yearPart = parts.find((p) => p.type === 'year')?.value;
  const monthPart = parts.find((p) => p.type === 'month')?.value;

  const year = Number(yearPart) || now.getUTCFullYear();
  const month = Number(monthPart) || now.getUTCMonth() + 1;
  const key = `${year}-${String(month).padStart(2, '0')}`;

  return { year, month, key };
}

/**
 * Formats a "yyyy-MM" key into a human label like "December 2026" using Intl in Asia/Kolkata.
 */
export function formatDashboardMonthLabel(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return monthKey || '';
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return monthKey;

  // Midday UTC on the 15th guarantees identical calendar month/year in Asia/Kolkata
  const anchor = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    month: 'long',
    year: 'numeric',
  }).format(anchor);
}

/**
 * Builds the 12 selectable months (current IST month plus previous 11) in Asia/Kolkata.
 */
export function getDashboardMonthOptions(now: Date = new Date()): DashboardMonthOption[] {
  const { year, month } = getCurrentIstYearMonth(now);
  const options: DashboardMonthOption[] = [];

  for (let offset = 0; offset < 12; offset++) {
    const anchor = new Date(Date.UTC(year, month - 1 - offset, 15, 12, 0, 0));
    const y = anchor.getUTCFullYear();
    const m = anchor.getUTCMonth() + 1;
    const value = `${y}-${String(m).padStart(2, '0')}`;
    const label = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      month: 'long',
      year: 'numeric',
    }).format(anchor);

    options.push({ value, label });
  }

  return options;
}

/**
 * Validates ?month=yyyy-MM against the allowed 12 IST months.
 * Invalid, future, or out-of-range values fall back to the current IST month.
 */
export function resolveDashboardMonthFromSearch(
  search: string,
  options: readonly DashboardMonthOption[]
): string {
  const fallback = options[0]?.value || getCurrentIstYearMonth().key;
  if (!search) return fallback;

  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawMonth = (params.get('month') || '').trim();
  if (!rawMonth) return fallback;

  return options.some((opt) => opt.value === rawMonth) ? rawMonth : fallback;
}

/**
 * Builds query params for GET /admin/dashboard.
 * Omits `month` when requesting the current IST month.
 */
export function buildAdminDashboardParams(
  month: string | undefined,
  currentIstMonth: string
): Record<string, string> {
  const trimmed = (month || '').trim();
  if (!trimmed || trimmed === currentIstMonth) {
    return {};
  }
  return { month: trimmed };
}

/**
 * Formats an ISO-8601 UTC timestamp to IST time for "Updated {time IST}".
 */
export function formatDashboardIstTime(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '-';
  const trimmed = isoStr.trim();
  if (!trimmed) return '-';

  const hasTimezone = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTimezone ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} IST`;
}

/**
 * Formats an ISO-8601 UTC timestamp as a readable IST date (e.g. "02 Dec 2026").
 */
export function formatDashboardIstDate(isoStr?: string | null): string {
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
 * Formats MoM GBV growth percentage into explicit words + direction (never colour-only).
 */
export function formatDashboardGrowth(
  gbvGrowthPercent: number | null | undefined
): { text: string; direction: 'up' | 'down' | 'flat' | 'none' } {
  if (
    gbvGrowthPercent === null ||
    gbvGrowthPercent === undefined ||
    typeof gbvGrowthPercent !== 'number' ||
    Number.isNaN(gbvGrowthPercent)
  ) {
    return {
      text: 'No data for the previous month',
      direction: 'none',
    };
  }

  const rounded = Math.round(gbvGrowthPercent * 10) / 10;
  const absText = Number.isInteger(rounded) ? Math.abs(rounded).toFixed(0) : Math.abs(rounded).toFixed(1);

  if (rounded > 0) {
    return {
      text: `+${absText}% vs previous month`,
      direction: 'up',
    };
  }

  if (rounded < 0) {
    return {
      text: `-${absText}% vs previous month`,
      direction: 'down',
    };
  }

  return {
    text: '0% vs previous month',
    direction: 'flat',
  };
}

/**
 * Formats "{city} · {carSlots} car bays · {bikeSlots} bike bays" while omitting zero counts.
 */
export function formatSpaceBaysSummary(
  city: string,
  carSlots: number,
  bikeSlots: number
): string {
  const parts: string[] = [];
  if (city && city.trim()) {
    parts.push(city.trim());
  }
  if (carSlots > 0) {
    parts.push(`${carSlots} car bays`);
  }
  if (bikeSlots > 0) {
    parts.push(`${bikeSlots} bike bays`);
  }
  return parts.join(' · ');
}

/**
 * Computes city bar width percentage relative to the largest GBV city row.
 */
export function computeCityBarPercent(gbv: number, maxGbv: number): number {
  if (maxGbv <= 0 || gbv <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((gbv / maxGbv) * 100)));
}

/**
 * Computes clamped bay occupancy percentage (0–100) for circular utilization ring.
 */
export function computeOccupancyPercent(occupiedCount: number, totalBays: number): number {
  if (totalBays <= 0 || occupiedCount <= 0) return 0;
  return Math.min(100, Math.max(0, Math.round((occupiedCount / totalBays) * 100)));
}

/**
 * Maps GET /admin/dashboard API errors into user-facing copy.
 */
export function formatDashboardErrorMessage(err: any): {
  message: string;
  isForbidden: boolean;
} {
  const status = err?.response?.status ?? err?.status;
  const code = String(
    err?.response?.data?.errorCode ||
      err?.response?.data?.error ||
      err?.code ||
      ''
  ).trim();

  if (status === 403 || code === 'FORBIDDEN_ROLE' || code === 'NOT_AN_ADMIN') {
    return {
      message: "You don't have permission to view the overview",
      isForbidden: true,
    };
  }

  const serverMsg = err?.response?.data?.message || err?.message;
  if (serverMsg && typeof serverMsg === 'string') {
    return { message: serverMsg, isForbidden: false };
  }

  return {
    message: 'Failed to load overview data. Please try again.',
    isForbidden: false,
  };
}
