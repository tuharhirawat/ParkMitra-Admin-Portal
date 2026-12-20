/**
 * Shared status enums and display metadata for Payouts, Refunds, and Bookings.
 * Import these instead of repeating status string literals.
 */

export enum PayoutStatus {
  pending = 'pending',
  onhold = 'onhold',
  paid = 'paid',
}

export enum RefundStatus {
  pending = 'pending',
  refunded = 'refunded',
}

export enum BookingStatus {
  upcoming = 'upcoming',
  active = 'active',
  completed = 'completed',
  cancelled = 'cancelled',
  refunded = 'refunded',
}

export type StatusTone = 'ok' | 'warn' | 'info' | 'bad' | 'neutral';

export interface StatusMeta {
  label: string;
  tone: StatusTone;
}

export function fallback(value?: string | null): StatusMeta {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return { label: 'Unknown', tone: 'neutral' };
  const words = raw
    .replace(/[_-]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const label = words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Unknown';
  return { label, tone: 'neutral' };
}

export const payoutStatusMeta: Record<PayoutStatus, StatusMeta> = {
  [PayoutStatus.pending]: { label: 'Pending', tone: 'info' },
  [PayoutStatus.onhold]: { label: 'On hold', tone: 'warn' },
  [PayoutStatus.paid]: { label: 'Paid', tone: 'ok' },
};

export const refundStatusMeta: Record<RefundStatus, StatusMeta> = {
  [RefundStatus.pending]: { label: 'Pending', tone: 'warn' },
  [RefundStatus.refunded]: { label: 'Refunded', tone: 'ok' },
};

export const bookingStatusMeta: Record<BookingStatus, StatusMeta> = {
  [BookingStatus.upcoming]: { label: 'Upcoming', tone: 'info' },
  [BookingStatus.active]: { label: 'Parked now', tone: 'ok' },
  [BookingStatus.completed]: { label: 'Completed', tone: 'neutral' },
  [BookingStatus.cancelled]: { label: 'Cancelled', tone: 'bad' },
  [BookingStatus.refunded]: { label: 'Refunded', tone: 'warn' },
};

export function statusMeta<T extends string>(
  meta: Record<T, StatusMeta>,
  value: string | null | undefined
): StatusMeta {
  if (typeof value === 'string' && Object.prototype.hasOwnProperty.call(meta, value)) {
    return meta[value as T];
  }
  return fallback(value);
}

export const PAYOUT_STATUS_LIST: readonly PayoutStatus[] = [
  PayoutStatus.pending,
  PayoutStatus.onhold,
  PayoutStatus.paid,
];

export const REFUND_STATUS_LIST: readonly RefundStatus[] = [
  RefundStatus.pending,
  RefundStatus.refunded,
];

export const BOOKING_STATUS_LIST: readonly BookingStatus[] = [
  BookingStatus.active,
  BookingStatus.upcoming,
  BookingStatus.completed,
  BookingStatus.cancelled,
  BookingStatus.refunded,
];
