import { Booking, HostPayout, MonthlyRevenueStats, PaymentMethod, PricingSettings } from '../types';

export const DEFAULT_PRICING_SETTINGS: PricingSettings = {
  defaultCommissionPercent: 15,
  gstPercent: 18,
};

/**
 * Calculates financial breakdown for a booking.
 * Platform fee is calculated based on commission percentage (default 15%).
 * GST is on the platform service fee only.
 */
export function calculateBookingFinancials(
  baseHoursOrDays: number,
  rate: number,
  commissionPercent: number = DEFAULT_PRICING_SETTINGS.defaultCommissionPercent,
  customGstPercent?: number
): {
  baseAmount: number;
  platformFee: number;
  taxAmount: number;
  hostEarnings: number;
  totalAmount: number;
} {
  const gstPercent = customGstPercent ?? DEFAULT_PRICING_SETTINGS.gstPercent;
  const baseAmount = Math.round(baseHoursOrDays * rate);
  const rawPlatformFee = (baseAmount * commissionPercent) / 100;
  const platformFee = Math.round(rawPlatformFee);
  // GST % on platform service fee
  const taxAmount = Math.round((platformFee * gstPercent) / 100);
  const hostEarnings = baseAmount - platformFee;
  const totalAmount = baseAmount + taxAmount;

  return {
    baseAmount,
    platformFee,
    taxAmount,
    hostEarnings,
    totalAmount,
  };
}

/**
 * TODO(API): The customer backend / payment gateway owns cancellation refund calculation.
 * Admin portal stubs zero refund for administrative cancellations until connected to backend refund service.
 */
export function getRefundForCancellation(_booking: Booking): {
  amount: number;
  status: 'not_configured' | 'pending' | 'completed';
} {
  return { amount: 0, status: 'not_configured' };
}

/**
 * Format currency with Indian rupee symbol and standard Indian lakh/crore formatting
 */
export function formatINR(val: number): string {
  if (isNaN(val)) return '₹0';
  return '₹' + val.toLocaleString('en-IN');
}

/**
 * Aggregates monthly revenue stats for ParkMitra platform
 */
export function computeMonthlyRevenueStats(
  bookings: Booking[],
  payouts: HostPayout[],
  targetMonth: string // "YYYY-MM" or "ALL"
): MonthlyRevenueStats {
  const filteredBookings = targetMonth === 'ALL'
    ? bookings
    : bookings.filter((b) => b.createdAt.startsWith(targetMonth));

  const filteredPayouts = targetMonth === 'ALL'
    ? payouts
    : payouts.filter((p) => p.month === targetMonth);

  let grossBookingValueINR = 0;
  let platformCommissionINR = 0;
  let gstCollectedINR = 0;
  let hostPayoutsTotalINR = 0;
  let completedBookingsCount = 0;

  const paymentBreakdown: Record<PaymentMethod, number> = {
    UPI: 0,
    Fastag: 0,
    Card: 0,
    NetBanking: 0,
    Wallet: 0,
    demo: 0,
  };

  const cityBreakdown: Record<string, { bookings: number; revenue: number }> = {};
  const categoryBreakdown = {
    hourly: 0,
    daily: 0,
    monthly_pass: 0,
  };

  for (const b of filteredBookings) {
    if (b.status !== 'cancelled') {
      grossBookingValueINR += b.totalAmount;
      platformCommissionINR += b.platformFee;
      gstCollectedINR += b.taxAmount;
      hostPayoutsTotalINR += b.hostEarnings;
    }

    if (b.status === 'completed') {
      completedBookingsCount++;
    }

    // Payment method breakdown
    if (paymentBreakdown[b.paymentMethod] !== undefined) {
      paymentBreakdown[b.paymentMethod] += b.totalAmount;
    }

    // City breakdown
    if (!cityBreakdown[b.spotCity]) {
      cityBreakdown[b.spotCity] = { bookings: 0, revenue: 0 };
    }
    cityBreakdown[b.spotCity].bookings++;
    cityBreakdown[b.spotCity].revenue += b.totalAmount;

    // Category breakdown
    if (categoryBreakdown[b.bookingType] !== undefined) {
      categoryBreakdown[b.bookingType] += b.totalAmount;
    }
  }

  const paidPayoutsINR = filteredPayouts
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.netPayoutINR, 0);

  const pendingPayoutsINR = filteredPayouts
    .filter((p) => p.status === 'pending' || p.status === 'processing')
    .reduce((sum, p) => sum + p.netPayoutINR, 0);

  const totalBookingsCount = filteredBookings.length;
  const averageBookingValueINR = totalBookingsCount > 0
    ? Math.round(grossBookingValueINR / totalBookingsCount)
    : 0;

  return {
    month: targetMonth,
    grossBookingValueINR,
    platformCommissionINR,
    gstCollectedINR,
    hostPayoutsTotalINR,
    paidPayoutsINR,
    pendingPayoutsINR,
    totalBookingsCount,
    completedBookingsCount,
    activeSpotsCount: new Set(filteredBookings.map((b) => b.spotId)).size,
    averageBookingValueINR,
    paymentBreakdown,
    cityBreakdown,
    categoryBreakdown,
  };
}

/**
 * Generates CSV content string for booking transactions
 */
export function generateRevenueCSV(bookings: Booking[], monthTitle: string): string {
  const headers = [
    'Booking ID',
    'Date',
    'Customer Name',
    'Vehicle Number',
    'Vehicle Type',
    'Spot Title',
    'City',
    'Booking Type',
    'Gross Amount (INR)',
    'Platform Fee (INR)',
    'GST 18% (INR)',
    'Host Net (INR)',
    'Payment Method',
    'Status'
  ];

  const rows = bookings.map((b) => [
    `"${b.id}"`,
    `"${b.createdAt.slice(0, 10)}"`,
    `"${b.customerName}"`,
    `"${b.vehicleNumber}"`,
    `"${b.vehicleType}"`,
    `"${b.spotTitle.replace(/"/g, '""')}"`,
    `"${b.spotCity}"`,
    `"${b.bookingType}"`,
    b.totalAmount,
    b.platformFee,
    b.taxAmount,
    b.hostEarnings,
    `"${b.paymentMethod}"`,
    `"${b.status}"`
  ]);

  return [
    `# ParkMitra Platform Revenue Report - ${monthTitle}`,
    `# Generated At: ${new Date().toISOString()}`,
    headers.join(','),
    ...rows.map((r) => r.join(','))
  ].join('\n');
}

// ---------------------------------------------------------------------------
// Real-Mode Revenue & Payouts Pure Helpers
// ---------------------------------------------------------------------------

import {
  AdminHostBalanceLine,
  AdminHostBalanceLinesPage,
  AdminHostBalanceLinesQuery,
  AdminHostBalancesQuery,
  AdminHostBalancesSortBy,
  AdminPayoutAccount,
  AdminPayoutCounts,
  AdminPayoutDetail,
  AdminPayoutItem,
  AdminPayoutItemsPage,
  AdminPayoutListItem,
  AdminPayoutPaymentMethod,
  AdminPayoutSortBy,
  AdminPayoutStatus,
  AdminPayoutsPage,
  AdminPayoutsQuery,
  AdminRefundSortBy,
  AdminRefundStatus,
  AdminRefundsQuery,
  AdminRevenueDay,
  AdminRole,
} from '../types';
import {
  PAYOUT_STATUS_LIST,
  PayoutStatus,
  REFUND_STATUS_LIST,
  RefundStatus,
  StatusTone,
  payoutStatusMeta,
  refundStatusMeta,
  statusMeta,
} from '../constants/statuses';
import { getCurrentIstYearMonth, formatDashboardMonthLabel } from './dashboard';

export type RevenueTab = 'revenue' | 'ready' | 'payouts' | 'refunds';

export const VALID_REVENUE_TABS: readonly RevenueTab[] = ['revenue', 'ready', 'payouts', 'refunds'];

export const VALID_PAYOUT_STATUSES: readonly AdminPayoutStatus[] = PAYOUT_STATUS_LIST;

export const VALID_REFUND_STATUSES: readonly AdminRefundStatus[] = REFUND_STATUS_LIST;

export const VALID_REFUND_SORT_FIELDS: readonly AdminRefundSortBy[] = [
  'requestedAt',
  'amount',
  'customer',
  'status',
];

export const DEFAULT_REFUND_SORT_BY: AdminRefundSortBy = 'requestedAt';
export const DEFAULT_REFUND_SORT_ORDER: 'asc' | 'desc' = 'asc';

export const VALID_HOST_BALANCES_SORT_FIELDS: readonly AdminHostBalancesSortBy[] = [
  'payout',
  'host',
  'lines',
  'oldest',
];

export const DEFAULT_HOST_BALANCES_SORT_BY: AdminHostBalancesSortBy = 'payout';
export const DEFAULT_HOST_BALANCES_SORT_ORDER: 'asc' | 'desc' = 'desc';

export const VALID_PAYOUT_SORT_FIELDS: readonly AdminPayoutSortBy[] = [
  'createdAt',
  'host',
  'amount',
  'status',
  'paidAt',
];

export const DEFAULT_PAYOUT_SORT_BY: AdminPayoutSortBy = 'createdAt';
export const DEFAULT_PAYOUT_SORT_ORDER: 'asc' | 'desc' = 'desc';

export interface RevenueMonthOption {
  value: string; // "yyyy-MM"
  label: string; // e.g. "December 2026"
}

/**
 * Builds the 24 selectable months (current IST month plus previous 23) in Asia/Kolkata.
 */
export function getRevenueMonthOptions(now: Date = new Date()): RevenueMonthOption[] {
  const { year, month } = getCurrentIstYearMonth(now);
  const options: RevenueMonthOption[] = [];

  for (let offset = 0; offset < 24; offset++) {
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

export function resolveRevenueMonthFromSearch(
  search: string,
  options: readonly RevenueMonthOption[]
): string {
  const fallback = options[0]?.value || getCurrentIstYearMonth().key;
  if (!search) return fallback;

  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const rawMonth = (params.get('month') || '').trim();
  if (!rawMonth) return fallback;

  return options.some((opt) => opt.value === rawMonth) ? rawMonth : fallback;
}

export function resolveRevenueTabFromSearch(search: string): RevenueTab {
  if (!search) return 'revenue';
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = (params.get('tab') || '').trim().toLowerCase();
  if ((VALID_REVENUE_TABS as readonly string[]).includes(raw)) {
    return raw as RevenueTab;
  }
  return 'revenue';
}

export function resolvePayoutStatusFromSearch(search: string): AdminPayoutStatus | 'all' {
  if (!search) return 'all';
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = (params.get('status') || '').trim().toLowerCase();
  if ((VALID_PAYOUT_STATUSES as readonly string[]).includes(raw)) {
    return raw as AdminPayoutStatus;
  }
  return 'all';
}

export function resolveRefundStatusFromSearch(search: string): AdminRefundStatus | 'all' {
  if (!search) return 'all';
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = (params.get('status') || '').trim().toLowerCase();
  if ((VALID_REFUND_STATUSES as readonly string[]).includes(raw)) {
    return raw as AdminRefundStatus;
  }
  return 'all';
}

export function formatRevenueMonthLabel(monthKey: string): string {
  return formatDashboardMonthLabel(monthKey);
}

/**
 * Returns today's date in IST ("yyyy-MM-dd").
 */
export function getCurrentIstDateString(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find((p) => p.type === 'year')?.value || String(now.getUTCFullYear());
  const month = parts.find((p) => p.type === 'month')?.value || String(now.getUTCMonth() + 1).padStart(2, '0');
  const day = parts.find((p) => p.type === 'day')?.value || String(now.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Formats a plain calendar date ("yyyy-MM-dd") as "dd/MM/yyyy" strictly via string manipulation.
 * Never converts timezones.
 */
export function formatRevenuePlainDate(dateStr?: string | null): string {
  if (!dateStr || typeof dateStr !== 'string') return '-';
  const datePart = (dateStr.includes('T') ? dateStr.split('T')[0] : dateStr).trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return datePart || '-';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

/**
 * Formats a UTC ISO timestamp in IST ("dd/MM/yyyy, HH:mm IST").
 */
export function formatRevenueIstDateTime(isoStr?: string | null): string {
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
 * Formats compact Indian Rupee values for the daily chart Y axis (0, K, L, Cr).
 */
export function formatCompactINR(val: number): string {
  if (!Number.isFinite(val) || val === 0) return '₹0';
  const sign = val < 0 ? '-' : '';
  const abs = Math.abs(val);

  if (abs >= 1e7) {
    const cr = abs / 1e7;
    return `${sign}₹${Number.isInteger(cr) ? cr : cr.toFixed(1).replace(/\.0$/, '')}Cr`;
  }
  if (abs >= 1e5) {
    const l = abs / 1e5;
    return `${sign}₹${Number.isInteger(l) ? l : l.toFixed(1).replace(/\.0$/, '')}L`;
  }
  if (abs >= 1e3) {
    const k = abs / 1e3;
    return `${sign}₹${Number.isInteger(k) ? k : k.toFixed(1).replace(/\.0$/, '')}K`;
  }
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

/**
 * Ensures all calendar days 01..daysInMonth exist for the given "yyyy-MM" month.
 */
export function buildFullMonthDailySeries(
  monthKey: string,
  daily: readonly AdminRevenueDay[] = []
): AdminRevenueDay[] {
  const match = /^(\d{4})-(\d{2})$/.exec((monthKey || '').trim());
  if (!match) return [...daily];
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return [...daily];

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const byDate = new Map<string, AdminRevenueDay>();
  for (const item of daily) {
    if (item && item.date) {
      byDate.set(item.date.slice(0, 10), item);
    }
  }

  const result: AdminRevenueDay[] = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const existing = byDate.get(dateStr);
    result.push(
      existing
        ? { date: dateStr, gbv: existing.gbv ?? 0, bookings: existing.bookings ?? 0 }
        : { date: dateStr, gbv: 0, bookings: 0 }
    );
  }
  return result;
}

/**
 * Groups an account number string in chunks of 4 characters separated by spaces.
 */
export function formatAccountNumberGroups(accountNumber?: string | null): string {
  if (!accountNumber) return '-';
  const clean = accountNumber.replace(/\s+/g, '');
  if (!clean) return '-';
  return clean.replace(/(.{4})/g, '$1 ').trim();
}

/**
 * Returns true when payout account details were updated after the payout was created,
 * or within the last 72 hours.
 */
export function isAccountRecentlyUpdated(
  accountUpdatedAt?: string | null,
  payoutCreatedAt?: string | null,
  now: Date = new Date()
): boolean {
  if (!accountUpdatedAt || typeof accountUpdatedAt !== 'string') return false;
  const trimmedUpdated = accountUpdatedAt.trim();
  if (!trimmedUpdated) return false;
  const updatedDate = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmedUpdated) ? trimmedUpdated : `${trimmedUpdated}Z`);
  if (isNaN(updatedDate.getTime())) return false;

  if (payoutCreatedAt && typeof payoutCreatedAt === 'string') {
    const trimmedCreated = payoutCreatedAt.trim();
    const createdDate = new Date(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmedCreated) ? trimmedCreated : `${trimmedCreated}Z`);
    if (!isNaN(createdDate.getTime()) && updatedDate.getTime() > createdDate.getTime()) {
      return true;
    }
  }

  const diffMs = now.getTime() - updatedDate.getTime();
  return diffMs <= 72 * 60 * 60 * 1000;
}

export function getInitialSortOrderForHostBalancesField(
  field: AdminHostBalancesSortBy
): 'asc' | 'desc' {
  if (field === 'payout' || field === 'lines') return 'desc';
  return 'asc';
}

export function getInitialSortOrderForPayoutField(
  field: AdminPayoutSortBy
): 'asc' | 'desc' {
  if (field === 'createdAt' || field === 'amount' || field === 'paidAt') return 'desc';
  return 'asc';
}

export function normalizeHostBalancesQuery(
  raw: Partial<AdminHostBalancesQuery> | Record<string, any> = {}
): AdminHostBalancesQuery {
  const normalized: AdminHostBalancesQuery = {};

  if (raw.search && typeof raw.search === 'string') {
    const trimmed = raw.search.trim();
    if (trimmed) normalized.search = trimmed;
  }

  const sortBy =
    typeof raw.sortBy === 'string' &&
    (VALID_HOST_BALANCES_SORT_FIELDS as readonly string[]).includes(raw.sortBy)
      ? (raw.sortBy as AdminHostBalancesSortBy)
      : DEFAULT_HOST_BALANCES_SORT_BY;

  const sortOrder: 'asc' | 'desc' =
    raw.sortOrder === 'asc' || raw.sortOrder === 'desc'
      ? raw.sortOrder
      : DEFAULT_HOST_BALANCES_SORT_ORDER;

  if (sortBy !== DEFAULT_HOST_BALANCES_SORT_BY) {
    normalized.sortBy = sortBy;
  }
  if (sortOrder !== DEFAULT_HOST_BALANCES_SORT_ORDER) {
    normalized.sortOrder = sortOrder;
  }

  const pageNum = Number(raw.page);
  normalized.page = !isNaN(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;

  return normalized;
}

/**
 * Builds query params for GET /admin/payouts/host-balances.
 * Server fixes page size at 20: never sends limit.
 */
export function buildHostBalancesParams(
  query: AdminHostBalancesQuery
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  params.sortBy = query.sortBy || DEFAULT_HOST_BALANCES_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_HOST_BALANCES_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;
  return params;
}

export function normalizePayoutsQuery(
  raw: Partial<AdminPayoutsQuery> | Record<string, any> = {}
): AdminPayoutsQuery {
  const normalized: AdminPayoutsQuery = {};

  if (raw.search && typeof raw.search === 'string') {
    const trimmed = raw.search.trim();
    if (trimmed) normalized.search = trimmed;
  }

  if (
    raw.status &&
    typeof raw.status === 'string' &&
    raw.status !== 'all' &&
    (VALID_PAYOUT_STATUSES as readonly string[]).includes(raw.status)
  ) {
    normalized.status = raw.status as AdminPayoutStatus;
  }

  const sortBy =
    typeof raw.sortBy === 'string' &&
    (VALID_PAYOUT_SORT_FIELDS as readonly string[]).includes(raw.sortBy)
      ? (raw.sortBy as AdminPayoutSortBy)
      : DEFAULT_PAYOUT_SORT_BY;

  const sortOrder: 'asc' | 'desc' =
    raw.sortOrder === 'asc' || raw.sortOrder === 'desc'
      ? raw.sortOrder
      : DEFAULT_PAYOUT_SORT_ORDER;

  if (sortBy !== DEFAULT_PAYOUT_SORT_BY) {
    normalized.sortBy = sortBy;
  }
  if (sortOrder !== DEFAULT_PAYOUT_SORT_ORDER) {
    normalized.sortOrder = sortOrder;
  }

  const pageNum = Number(raw.page);
  normalized.page = !isNaN(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;

  return normalized;
}

/**
 * Builds query params for GET /admin/payouts.
 * Server fixes page size at 20: never sends limit.
 */
export function buildPayoutsParams(
  query: AdminPayoutsQuery
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  if (query.status && (VALID_PAYOUT_STATUSES as readonly string[]).includes(query.status)) {
    params.status = query.status;
  }
  params.sortBy = query.sortBy || DEFAULT_PAYOUT_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_PAYOUT_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;
  return params;
}

export function canActOnRevenue(role: AdminRole | string | null | undefined): boolean {
  return role === 'superadmin' || role === 'finance';
}

export function canOpenCompanySettings(role: AdminRole | string | null | undefined): boolean {
  return role === 'superadmin' || role === 'admin' || role === 'finance';
}

export function getPayoutStatusMeta(status: AdminPayoutStatus | string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  return statusMeta(payoutStatusMeta, status);
}

export function getRefundStatusMeta(status: AdminRefundStatus | string | null | undefined): {
  label: string;
  tone: StatusTone;
} {
  return statusMeta(refundStatusMeta, status);
}

export function getPaymentMethodLabel(method?: AdminPayoutPaymentMethod | string | null): string {
  switch (method) {
    case 'bank_transfer':
      return 'Bank transfer';
    case 'upi':
      return 'UPI';
    case 'other':
      return 'Other';
    default:
      return method ? String(method) : '-';
  }
}

export function getPayoutPaymentTypeLabel(paymentType?: string | null): string {
  if (paymentType === 'reschedule') return 'Time extension';
  return 'Booking';
}

const REFERENCE_ALLOWED_REGEX = /^[A-Za-z0-9\-_/\s]+$/;

export function validateMarkPaidReference(reference: string): string | null {
  const trimmed = reference.trim();
  if (!trimmed) {
    return 'Enter the bank UTR or UPI reference.';
  }
  if (trimmed.length < 5 || trimmed.length > 64) {
    return 'Reference must be between 5 and 64 characters.';
  }
  if (!REFERENCE_ALLOWED_REGEX.test(trimmed)) {
    return 'Only letters, numbers, spaces, -, _, and / are allowed.';
  }
  return null;
}

export function validateMarkPaidNote(note: string): string | null {
  if (note.length > 300) {
    return 'Note must be 300 characters or fewer.';
  }
  return null;
}

export function validatePayoutReason(reason: string): string | null {
  const trimmed = reason.trim();
  if (trimmed.length < 10) {
    return 'Enter a reason of at least 10 characters.';
  }
  if (trimmed.length > 500) {
    return 'Reason must be 500 characters or fewer.';
  }
  return null;
}



// ---------------------------------------------------------------------------
// Real-Mode Payout Response Normalizers
// ---------------------------------------------------------------------------

function toFiniteNumber(value: unknown, fallback: number = 0): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : fallback;
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return fallback;
}

function toOptionalFiniteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function trimOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function normalizePayoutStatus(value: unknown): AdminPayoutStatus {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (raw === 'onHold' || raw === PayoutStatus.onhold) return PayoutStatus.onhold;
  if (raw === PayoutStatus.paid) return PayoutStatus.paid;
  if (raw === PayoutStatus.pending) return PayoutStatus.pending;
  // Pass unknown server statuses through so statusMeta() renders fallback safely
  return raw as AdminPayoutStatus;
}

/**
 * Normalizes a payout list row from GET /admin/payouts.
 * Live API sends `reference` and `payoutTotal` (instead of `payoutReference` and `amount`).
 */
export function normalizeAdminPayoutListItem(raw: any): AdminPayoutListItem {
  const cancelledBookingsCount = toFiniteNumber(raw?.cancelledBookingsCount);
  return {
    id: String(raw?.id ?? ''),
    payoutReference: String(raw?.reference ?? raw?.payoutReference ?? ''),
    hostId: String(raw?.hostId ?? ''),
    hostName: String(raw?.hostName ?? ''),
    hostMobile: trimOrNull(raw?.hostMobile),
    hostEmail: trimOrNull(raw?.hostEmail),
    throughDate: String(raw?.throughDate ?? ''),
    linesCount: toFiniteNumber(raw?.linesCount),
    baseTotal: toFiniteNumber(raw?.baseTotal ?? raw?.basePrice ?? raw?.baseAmount),
    commissionTotal: toFiniteNumber(
      raw?.commissionTotal ?? raw?.hostCommission ?? raw?.commissionAmount
    ),
    amount: toFiniteNumber(raw?.payoutTotal ?? raw?.amount ?? raw?.hostPayout),
    status: normalizePayoutStatus(raw?.status),
    holdReason: trimOrNull(raw?.holdReason),
    paymentMethod: trimOrNull(raw?.paymentMethod),
    paymentReference: trimOrNull(raw?.paymentReference),
    paymentNote: trimOrNull(raw?.paymentNote),
    hasCancelledBookings: Boolean(raw?.hasCancelledBookings) || cancelledBookingsCount > 0,
    cancelledBookingsCount,
    createdAt: String(raw?.createdAt ?? ''),
    createdByName: trimOrNull(raw?.createdByName),
    paidAt: trimOrNull(raw?.paidAt),
    paidByName: trimOrNull(raw?.paidByName),
  };
}

/**
 * Normalizes the paginated response from GET /admin/payouts.
 * Live API sends `counts.onHold` and `counts.pendingAmount`.
 */
export function normalizeAdminPayoutsPage(raw: any): AdminPayoutsPage {
  const rawCounts = raw?.counts ?? {};
  const counts: AdminPayoutCounts = {
    all: toFiniteNumber(rawCounts.all),
    pending: toFiniteNumber(rawCounts.pending),
    onhold: toFiniteNumber(rawCounts.onHold ?? rawCounts.onhold),
    paid: toFiniteNumber(rawCounts.paid),
  };
  return {
    data: Array.isArray(raw?.data) ? raw.data.map(normalizeAdminPayoutListItem) : [],
    counts,
    pendingAmount: toFiniteNumber(rawCounts.pendingAmount ?? raw?.pendingAmount),
    page: Math.max(1, Math.floor(toFiniteNumber(raw?.page, 1))),
    total: toFiniteNumber(raw?.total),
    totalPages: Math.max(1, Math.floor(toFiniteNumber(raw?.totalPages, 1))),
  };
}

/**
 * Normalizes payout detail from GET /admin/payouts/:id and payout mutations.
 */
export function normalizeAdminPayoutDetail(raw: any): AdminPayoutDetail {
  const base = normalizeAdminPayoutListItem(raw);
  return {
    ...base,
    heldAt: trimOrNull(raw?.heldAt),
    heldByName: trimOrNull(raw?.heldByName),
    releaseNote: trimOrNull(raw?.releaseNote),
    releasedAt: trimOrNull(raw?.releasedAt),
    releasedByName: trimOrNull(raw?.releasedByName),
    hasPayoutAccount:
      typeof raw?.hasPayoutAccount === 'boolean' ? raw.hasPayoutAccount : undefined,
    accountUpdatedAt: trimOrNull(raw?.accountUpdatedAt ?? raw?.updatedAt),
  };
}

/**
 * Normalizes a payment line from GET /admin/payouts/:id/items.
 * Live API sends `paymentId`, `basePrice`, `hostCommission`, and `hostPayout`.
 */
export function normalizeAdminPayoutItem(raw: any): AdminPayoutItem {
  return {
    id: String(raw?.paymentId ?? raw?.id ?? ''),
    paymentType: String(raw?.paymentType ?? 'booking'),
    bookingId: String(raw?.bookingId ?? ''),
    bookingReference: String(raw?.bookingReference ?? ''),
    bookingDate: String(raw?.bookingDate ?? ''),
    spaceTitle: String(raw?.spaceTitle ?? ''),
    spaceCity: trimOrNull(raw?.spaceCity),
    baseAmount: toFiniteNumber(raw?.basePrice ?? raw?.baseAmount),
    commissionPercent: toOptionalFiniteNumber(raw?.commissionPercent),
    commissionAmount: toFiniteNumber(raw?.hostCommission ?? raw?.commissionAmount),
    hostPayoutAmount: toFiniteNumber(raw?.hostPayout ?? raw?.hostPayoutAmount),
    isBookingCancelled: Boolean(raw?.isBookingCancelled),
    createdAt: String(raw?.createdAt ?? ''),
  };
}

/**
 * Normalizes the paginated response from GET /admin/payouts/:id/items.
 */
export function normalizeAdminPayoutItemsPage(raw: any): AdminPayoutItemsPage {
  return {
    data: Array.isArray(raw?.data) ? raw.data.map(normalizeAdminPayoutItem) : [],
    page: Math.max(1, Math.floor(toFiniteNumber(raw?.page, 1))),
    total: toFiniteNumber(raw?.total),
    totalPages: Math.max(1, Math.floor(toFiniteNumber(raw?.totalPages, 1))),
  };
}

/**
 * Normalizes host payout bank/UPI account from GET /admin/payouts/:id/account.
 * Live API sends `accountHolder`, `ifsc`, `panMasked`, and `updatedAt`, with no `hasAccount` flag.
 */
export function normalizeAdminPayoutAccount(raw: any): AdminPayoutAccount {
  const accountHolderName = trimOrNull(raw?.accountHolder ?? raw?.accountHolderName);
  const bankName = trimOrNull(raw?.bankName);
  const accountNumber = trimOrNull(raw?.accountNumber);
  const ifscCode = trimOrNull(raw?.ifsc ?? raw?.ifscCode);
  const upiId = trimOrNull(raw?.upiId);
  const panMasked = trimOrNull(raw?.panMasked);
  const accountUpdatedAt = trimOrNull(raw?.updatedAt ?? raw?.accountUpdatedAt);
  const hasAnyDetail = Boolean(
    accountHolderName || bankName || accountNumber || ifscCode || upiId
  );

  return {
    payoutId: String(raw?.payoutId ?? ''),
    payoutReference: String(raw?.payoutReference ?? raw?.reference ?? ''),
    hostId: String(raw?.hostId ?? ''),
    hostName: String(raw?.hostName ?? accountHolderName ?? ''),
    hasAccount: typeof raw?.hasAccount === 'boolean' ? raw.hasAccount : hasAnyDetail,
    accountType: trimOrNull(raw?.accountType) ?? (accountNumber ? 'bank' : upiId ? 'upi' : null),
    accountHolderName,
    bankName,
    accountNumber,
    ifscCode,
    upiId,
    panMasked,
    accountUpdatedAt,
  };
}

/**
 * Builds query params for GET /admin/payouts/host-balances/{hostId}/lines.
 * Server fixes page size at 20: never sends limit. Omit throughDate to use eligibleThroughDate.
 */
export function buildHostBalanceLinesParams(
  query: AdminHostBalanceLinesQuery = {}
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query.throughDate && /^\d{4}-\d{2}-\d{2}$/.test(query.throughDate.trim())) {
    params.throughDate = query.throughDate.trim();
  }
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;
  return params;
}

/**
 * Normalizes a ready-to-pay booking line from GET /admin/payouts/host-balances/{hostId}/lines.
 */
export function normalizeAdminHostBalanceLine(raw: any): AdminHostBalanceLine {
  return {
    paymentId: String(raw?.paymentId ?? raw?.id ?? ''),
    bookingId: String(raw?.bookingId ?? ''),
    bookingReference: String(raw?.bookingReference ?? ''),
    bookingDate: String(raw?.bookingDate ?? ''),
    spaceTitle: String(raw?.spaceTitle ?? ''),
    spaceCity: trimOrNull(raw?.spaceCity),
    paymentType: String(raw?.paymentType ?? 'booking'),
    basePrice: toFiniteNumber(raw?.basePrice ?? raw?.baseAmount),
    hostCommission: toFiniteNumber(raw?.hostCommission ?? raw?.commissionAmount),
    hostPayout: toFiniteNumber(raw?.hostPayout ?? raw?.hostPayoutAmount),
  };
}

/**
 * Normalizes paginated host balance lines for the Payout Builder.
 */
export function normalizeAdminHostBalanceLinesPage(raw: any): AdminHostBalanceLinesPage {
  const data = Array.isArray(raw?.data) ? raw.data.map(normalizeAdminHostBalanceLine) : [];
  const total = toFiniteNumber(raw?.total, data.length);
  return {
    data,
    page: Math.max(1, Math.floor(toFiniteNumber(raw?.page, 1))),
    limit: Math.max(1, Math.floor(toFiniteNumber(raw?.limit, 20))),
    total,
    totalPages: Math.max(1, Math.floor(toFiniteNumber(raw?.totalPages, 1))),
    totalLines: toFiniteNumber(raw?.totalLines, total),
    totalPayout: toFiniteNumber(raw?.totalPayout),
    throughDate: String(raw?.throughDate ?? ''),
    eligibleThroughDate: String(raw?.eligibleThroughDate ?? raw?.throughDate ?? ''),
  };
}

// ---------------------------------------------------------------------------
// Real-Mode Refunds Helpers
// ---------------------------------------------------------------------------

export function getInitialSortOrderForRefundField(
  field: AdminRefundSortBy
): 'asc' | 'desc' {
  if (field === 'amount') return 'desc';
  return 'asc';
}

export function normalizeRefundsQuery(
  raw: Partial<AdminRefundsQuery> | Record<string, any> = {}
): AdminRefundsQuery {
  const normalized: AdminRefundsQuery = {};

  if (raw.search && typeof raw.search === 'string') {
    const trimmed = raw.search.trim();
    if (trimmed) normalized.search = trimmed;
  }

  if (
    raw.status &&
    typeof raw.status === 'string' &&
    raw.status !== 'all' &&
    (VALID_REFUND_STATUSES as readonly string[]).includes(raw.status)
  ) {
    normalized.status = raw.status as AdminRefundStatus;
  }

  const sortBy =
    typeof raw.sortBy === 'string' &&
    (VALID_REFUND_SORT_FIELDS as readonly string[]).includes(raw.sortBy)
      ? (raw.sortBy as AdminRefundSortBy)
      : DEFAULT_REFUND_SORT_BY;

  const sortOrder: 'asc' | 'desc' =
    raw.sortOrder === 'asc' || raw.sortOrder === 'desc'
      ? raw.sortOrder
      : DEFAULT_REFUND_SORT_ORDER;

  if (sortBy !== DEFAULT_REFUND_SORT_BY) {
    normalized.sortBy = sortBy;
  }
  if (sortOrder !== DEFAULT_REFUND_SORT_ORDER) {
    normalized.sortOrder = sortOrder;
  }

  const pageNum = Number(raw.page);
  normalized.page = !isNaN(pageNum) && pageNum >= 1 ? Math.floor(pageNum) : 1;

  return normalized;
}

/**
 * Builds query params for GET /admin/refunds.
 * Server fixes page size at 20: never sends limit.
 */
export function buildRefundsParams(
  query: AdminRefundsQuery
): Record<string, string | number> {
  const params: Record<string, string | number> = {};
  if (query.search && query.search.trim()) {
    params.search = query.search.trim();
  }
  if (query.status && (VALID_REFUND_STATUSES as readonly string[]).includes(query.status)) {
    params.status = query.status;
  }
  params.sortBy = query.sortBy || DEFAULT_REFUND_SORT_BY;
  params.sortOrder = query.sortOrder || DEFAULT_REFUND_SORT_ORDER;
  params.page = typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;
  return params;
}

export function validateMarkRefundedReference(reference: string): string | null {
  const trimmed = reference.trim();
  if (!trimmed) {
    return 'Enter the Razorpay refund ID.';
  }
  if (trimmed.length < 5 || trimmed.length > 64) {
    return 'Refund ID must be between 5 and 64 characters.';
  }
  if (!REFERENCE_ALLOWED_REGEX.test(trimmed)) {
    return 'Only letters, numbers, spaces, -, _, and / are allowed.';
  }
  return null;
}





