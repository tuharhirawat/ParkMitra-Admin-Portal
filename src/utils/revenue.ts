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
