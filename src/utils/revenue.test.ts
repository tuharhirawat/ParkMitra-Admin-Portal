import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateBookingFinancials,
  formatINR,
  computeMonthlyRevenueStats,
  getRefundForCancellation,
} from './revenue';
import { Booking, HostPayout } from '../types';

test('calculateBookingFinancials calculates commission, GST, and host earnings accurately', () => {
  // 4 hours @ ₹50/hr = ₹200 base
  // 15% commission = ₹30
  // 18% GST on ₹30 = ₹5.4 -> ₹5
  // Host earnings = ₹200 - ₹30 = ₹170
  // Total amount = ₹200 + ₹5 = ₹205
  const result = calculateBookingFinancials(4, 50, 15);
  assert.equal(result.baseAmount, 200);
  assert.equal(result.platformFee, 30);
  assert.equal(result.taxAmount, 5);
  assert.equal(result.hostEarnings, 170);
  assert.equal(result.totalAmount, 205);
});

test('formatINR formats numbers with Rupee symbol and Indian numbering format', () => {
  assert.equal(formatINR(0), '₹0');
  assert.equal(formatINR(1500), '₹1,500');
  assert.equal(formatINR(150000), '₹1,50,000');
});

test('computeMonthlyRevenueStats aggregates bookings and payouts correctly', () => {
  const mockBookings: Booking[] = [
    {
      id: 'BK-001',
      spotId: 'SPOT-1',
      spotTitle: 'Metro Stilt Lot',
      spotArea: 'Koramangala',
      spotCity: 'Bengaluru',
      customerName: 'Aarav Patel',
      customerPhone: '+91 98765 43210',
      customerEmail: 'aarav@example.com',
      vehicleNumber: 'KA 01 AB 1234',
      vehicleModel: 'Hyundai Creta',
      vehicleType: '4_wheeler',
      slotNumber: 'B-04',
      startTime: '2026-11-01T09:00:00Z',
      endTime: '2026-11-01T13:00:00Z',
      bookingType: 'hourly',
      baseAmount: 200,
      taxAmount: 5,
      platformFee: 30,
      hostEarnings: 170,
      totalAmount: 205,
      paymentMethod: 'UPI',
      paymentStatus: 'paid',
      status: 'completed',
      createdAt: '2026-11-01T08:30:00Z',
    },
    {
      id: 'BK-002',
      spotId: 'SPOT-2',
      spotTitle: 'Bandra Business Bay',
      spotArea: 'Bandra West',
      spotCity: 'Mumbai',
      customerName: 'Priya Sharma',
      customerPhone: '+91 98234 56789',
      customerEmail: 'priya@example.com',
      vehicleNumber: 'MH 02 CZ 5678',
      vehicleModel: 'Tata Nexon EV',
      vehicleType: 'ev_charging',
      slotNumber: 'EV-01',
      startTime: '2026-11-01T10:00:00Z',
      endTime: '2026-11-01T14:00:00Z',
      bookingType: 'hourly',
      baseAmount: 320,
      taxAmount: 9,
      platformFee: 48,
      hostEarnings: 272,
      totalAmount: 329,
      paymentMethod: 'Fastag',
      paymentStatus: 'paid',
      status: 'completed',
      createdAt: '2026-11-01T09:15:00Z',
    },
    {
      id: 'BK-003',
      spotId: 'SPOT-1',
      spotTitle: 'Metro Stilt Lot',
      spotArea: 'Koramangala',
      spotCity: 'Bengaluru',
      customerName: 'Vikram Seth',
      customerPhone: '+91 91234 56780',
      customerEmail: 'vikram@example.com',
      vehicleNumber: 'KA 03 MN 9999',
      vehicleModel: 'Honda City',
      vehicleType: '4_wheeler',
      slotNumber: 'B-05',
      startTime: '2026-11-01T14:00:00Z',
      endTime: '2026-11-01T18:00:00Z',
      bookingType: 'hourly',
      baseAmount: 200,
      taxAmount: 5,
      platformFee: 30,
      hostEarnings: 170,
      totalAmount: 205,
      paymentMethod: 'Card',
      paymentStatus: 'refunded',
      status: 'cancelled',
      createdAt: '2026-11-01T11:00:00Z',
    },
  ];

  const mockPayouts: HostPayout[] = [
    {
      id: 'PO-001',
      hostId: 'HOST-1',
      hostName: 'Sunil Rao',
      hostEmail: 'sunil@parkhost.com',
      hostPhone: '+91 98450 12345',
      bankAccountMasked: '•••• •••• 4589',
      ifscCode: 'HDFC0001234',
      upiId: 'sunilrao@okhdfcbank',
      month: '2026-11',
      grossBookingsINR: 200,
      commissionDeductedINR: 30,
      netPayoutINR: 170,
      bookingsCount: 1,
      status: 'paid',
    },
  ];

  const stats = computeMonthlyRevenueStats(mockBookings, mockPayouts, '2026-11');
  // BK-001 (205) + BK-002 (329) = 534 total GBV (BK-003 cancelled)
  assert.equal(stats.grossBookingValueINR, 534);
  assert.equal(stats.platformCommissionINR, 78);
  assert.equal(stats.gstCollectedINR, 14);
  assert.equal(stats.hostPayoutsTotalINR, 442);
  assert.equal(stats.paidPayoutsINR, 170);
  assert.equal(stats.completedBookingsCount, 2);
  assert.equal(stats.totalBookingsCount, 3);
  assert.equal(stats.paymentBreakdown.UPI, 205);
  assert.equal(stats.paymentBreakdown.Fastag, 329);
});

test('calculateBookingFinancials honors settings-driven commission and GST rates', () => {
  // 5 hours @ ₹100/hr = ₹500 base
  // Custom 20% commission = ₹100
  // Custom 28% GST on ₹100 fee = ₹28
  // Host earnings = ₹500 - ₹100 = ₹400
  // Total = ₹500 + ₹28 = ₹528
  const result = calculateBookingFinancials(5, 100, 20, 28);
  assert.equal(result.baseAmount, 500);
  assert.equal(result.platformFee, 100);
  assert.equal(result.taxAmount, 28);
  assert.equal(result.hostEarnings, 400);
  assert.equal(result.totalAmount, 528);
});

test('getRefundForCancellation returns unconfigured stub', () => {
  const stub = getRefundForCancellation({} as Booking);
  assert.equal(stub.amount, 0);
  assert.equal(stub.status, 'not_configured');
});

import {
  getRevenueMonthOptions,
  resolveRevenueMonthFromSearch,
  resolveRevenueTabFromSearch,
  resolvePayoutStatusFromSearch,
  formatRevenuePlainDate,
  formatCompactINR,
  buildFullMonthDailySeries,
  formatAccountNumberGroups,
  isAccountRecentlyUpdated,
  normalizeHostBalancesQuery,
  buildHostBalancesParams,
  normalizePayoutsQuery,
  buildPayoutsParams,
  canActOnRevenue,
  canOpenCompanySettings,
  getPayoutStatusMeta,
  getPaymentMethodLabel,
  getPayoutPaymentTypeLabel,
  validateMarkPaidReference,
  validateMarkPaidNote,
  validatePayoutReason,
  normalizeAdminPayoutsPage,
  normalizeAdminPayoutDetail,
  normalizeAdminPayoutItemsPage,
  normalizeAdminPayoutAccount,
} from './revenue';

test('getRevenueMonthOptions generates 24 IST months starting with current month', () => {
  const fixedNow = new Date('2026-12-12T10:00:00Z');
  const options = getRevenueMonthOptions(fixedNow);
  assert.equal(options.length, 24);
  assert.deepEqual(options[0], { value: '2026-12', label: 'December 2026' });
  assert.deepEqual(options[23], { value: '2025-01', label: 'January 2025' });
});

test('URL search resolvers validate month, tab, and payout status safely', () => {
  const options = getRevenueMonthOptions(new Date('2026-12-12T10:00:00Z'));
  assert.equal(resolveRevenueMonthFromSearch('?month=2025-06', options), '2025-06');
  assert.equal(resolveRevenueMonthFromSearch('?month=2099-01', options), '2026-12');
  assert.equal(resolveRevenueMonthFromSearch('?month=bad', options), '2026-12');

  assert.equal(resolveRevenueTabFromSearch('?tab=ready'), 'ready');
  assert.equal(resolveRevenueTabFromSearch('?tab=payouts'), 'payouts');
  assert.equal(resolveRevenueTabFromSearch('?tab=unknown'), 'revenue');

  assert.equal(resolvePayoutStatusFromSearch('?status=onhold'), 'onhold');
  assert.equal(resolvePayoutStatusFromSearch('?status=pending'), 'pending');
  assert.equal(resolvePayoutStatusFromSearch('?status=bogus'), 'all');
});

test('plain date, compact INR, daily series padding, and account grouping format accurately', () => {
  assert.equal(formatRevenuePlainDate('2026-12-05'), '05/12/2026');
  assert.equal(formatRevenuePlainDate('2026-01-31T00:00:00Z'), '31/01/2026');

  assert.equal(formatCompactINR(0), '₹0');
  assert.equal(formatCompactINR(850), '₹850');
  assert.equal(formatCompactINR(42500), '₹42.5K');
  assert.equal(formatCompactINR(150000), '₹1.5L');
  assert.equal(formatCompactINR(20000000), '₹2Cr');

  const padded = buildFullMonthDailySeries('2026-02', [{ date: '2026-02-14', gbv: 5000, bookings: 12 }]);
  assert.equal(padded.length, 28);
  assert.deepEqual(padded[13], { date: '2026-02-14', gbv: 5000, bookings: 12 });
  assert.deepEqual(padded[0], { date: '2026-02-01', gbv: 0, bookings: 0 });

  assert.equal(formatAccountNumberGroups('123456789012'), '1234 5678 9012');
});

test('isAccountRecentlyUpdated flags accounts changed after payout creation or within 72h', () => {
  const now = new Date('2026-12-12T10:00:00Z');
  // Updated after payout createdAt
  assert.equal(
    isAccountRecentlyUpdated('2026-12-02T10:00:00Z', '2026-12-01T10:00:00Z', now),
    true
  );
  // Updated within 72h even if before payout creation
  assert.equal(
    isAccountRecentlyUpdated('2026-12-10T10:00:00Z', '2026-12-11T10:00:00Z', now),
    true
  );
  // Older than 72h and before payout creation
  assert.equal(
    isAccountRecentlyUpdated('2026-12-01T10:00:00Z', '2026-12-05T10:00:00Z', now),
    false
  );
});

test('host balances and payouts query normalizers omit limit and normalize defaults', () => {
  const hb = normalizeHostBalancesQuery({ search: '  ananya ', sortBy: 'host', sortOrder: 'asc', page: 2, limit: 50 });
  assert.deepEqual(hb, { search: 'ananya', sortBy: 'host', sortOrder: 'asc', page: 2 });
  const hbParams = buildHostBalancesParams(hb);
  assert.equal('limit' in hbParams, false);
  assert.deepEqual(hbParams, { search: 'ananya', sortBy: 'host', sortOrder: 'asc', page: 2 });

  const pq = normalizePayoutsQuery({ status: 'onhold', search: ' PO-12 ', page: 3, limit: 100 });
  assert.deepEqual(pq, { search: 'PO-12', status: 'onhold', page: 3 });
  const pParams = buildPayoutsParams(pq);
  assert.equal('limit' in pParams, false);
  assert.deepEqual(pParams, { search: 'PO-12', status: 'onhold', sortBy: 'createdAt', sortOrder: 'desc', page: 3 });
});

test('role permissions, status meta, and payment labels enforce spec rules', () => {
  assert.equal(canActOnRevenue('superadmin'), true);
  assert.equal(canActOnRevenue('finance'), true);
  assert.equal(canActOnRevenue('admin'), false);
  assert.equal(canActOnRevenue('operations'), false);

  assert.equal(canOpenCompanySettings('superadmin'), true);
  assert.equal(canOpenCompanySettings('admin'), true);
  assert.equal(canOpenCompanySettings('finance'), true);
  assert.equal(canOpenCompanySettings('operations'), false);

  assert.deepEqual(getPayoutStatusMeta('pending'), { label: 'Pending', tone: 'info' });
  assert.deepEqual(getPayoutStatusMeta('onhold'), { label: 'On hold', tone: 'warn' });
  assert.deepEqual(getPayoutStatusMeta('paid'), { label: 'Paid', tone: 'ok' });

  assert.equal(getPaymentMethodLabel('bank_transfer'), 'Bank transfer');
  assert.equal(getPaymentMethodLabel('upi'), 'UPI');
  assert.equal(getPayoutPaymentTypeLabel('reschedule'), 'Time extension');
  assert.equal(getPayoutPaymentTypeLabel('booking'), 'Booking');
});

test('mark paid reference, note, and hold reason validators enforce length & charset', () => {
  assert.ok(validateMarkPaidReference(''));
  assert.ok(validateMarkPaidReference('1234'));
  assert.ok(validateMarkPaidReference('UTR@INVALID!'));
  assert.equal(validateMarkPaidReference('HDFCR520261212/01'), null);
  assert.equal(validateMarkPaidReference('UPI 1234-56_78'), null);

  assert.equal(validateMarkPaidNote('a'.repeat(300)), null);
  assert.ok(validateMarkPaidNote('a'.repeat(301)));

  assert.ok(validatePayoutReason('short'));
  assert.equal(validatePayoutReason('Verified mismatch with host GST invoice.'), null);
  assert.ok(validatePayoutReason('a'.repeat(501)));
});

test('normalizeAdminPayoutsPage maps live reference, payoutTotal, counts.onHold, and counts.pendingAmount', () => {
  const page = normalizeAdminPayoutsPage({
    counts: {
      all: 1,
      pending: 1,
      paid: 0,
      onHold: 0,
      pendingAmount: 217.0,
    },
    data: [
      {
        id: '676ae52f-a618-4abc-86d2-7f213e62f21a',
        reference: 'PO-676AE52F',
        status: 'pending',
        hostId: '2e3da8a7-ed55-4a4d-8385-40fa321f97e9',
        hostName: 'Tushar Hirawat',
        hostMobile: '6303733044',
        linesCount: 1,
        payoutTotal: 217.0,
        throughDate: '2026-12-18',
        createdAt: '2026-12-18T20:10:05.305629Z',
        paidAt: null,
        paymentMethod: null,
        paymentReference: null,
        holdReason: null,
        heldAt: null,
      },
    ],
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });

  assert.equal(page.pendingAmount, 217);
  assert.deepEqual(page.counts, { all: 1, pending: 1, onhold: 0, paid: 0 });
  assert.equal(page.data.length, 1);
  assert.equal(page.data[0].payoutReference, 'PO-676AE52F');
  assert.equal(page.data[0].amount, 217);
  assert.equal(page.data[0].status, 'pending');
});

test('normalizeAdminPayoutDetail maps reference, payoutTotal, and preserves commissionTotal', () => {
  const detail = normalizeAdminPayoutDetail({
    id: '676ae52f-a618-4abc-86d2-7f213e62f21a',
    reference: 'PO-676AE52F',
    status: 'onHold',
    hostId: '2e3da8a7-ed55-4a4d-8385-40fa321f97e9',
    hostName: 'Tushar Hirawat',
    linesCount: 1,
    baseTotal: 275,
    commissionTotal: 58,
    payoutTotal: 217,
    throughDate: '2026-12-18',
    createdAt: '2026-12-18T20:10:05.305629Z',
    createdByName: 'Tushar Hirawat',
  });

  assert.equal(detail.payoutReference, 'PO-676AE52F');
  assert.equal(detail.baseTotal, 275);
  assert.equal(detail.commissionTotal, 58);
  assert.equal(detail.amount, 217);
  assert.equal(detail.status, 'onhold');
});

test('normalizeAdminPayoutItemsPage maps paymentId, basePrice, hostCommission, and hostPayout', () => {
  const itemsPage = normalizeAdminPayoutItemsPage({
    data: [
      {
        paymentId: '73b9bacf-7349-4bf5-915f-45dfd',
        bookingId: 'aa1587a9-0e8e-40ac-bd2d-a269b',
        bookingReference: 'BK-AA1587A9',
        bookingDate: '2026-11-15',
        spaceTitle: 'Puducherry EV Charging Parking',
        spaceCity: 'Puducherry',
        paymentType: 'booking',
        basePrice: 275.0,
        hostCommission: 58.0,
        hostPayout: 217.0,
      },
    ],
    page: 1,
    limit: 20,
    total: 1,
    totalPages: 1,
  });

  assert.equal(itemsPage.data.length, 1);
  const item = itemsPage.data[0];
  assert.equal(item.id, '73b9bacf-7349-4bf5-915f-45dfd');
  assert.equal(item.baseAmount, 275);
  assert.equal(item.commissionAmount, 58);
  assert.equal(item.commissionPercent, null);
  assert.equal(item.hostPayoutAmount, 217);
  assert.equal(item.spaceCity, 'Puducherry');
});

test('normalizeAdminPayoutAccount maps live bank/UPI fields and infers hasAccount', () => {
  const account = normalizeAdminPayoutAccount({
    hostId: '2e3da8a7-ed55-4a4d-8385-40fa321f97e9',
    accountHolder: 'Tushar Hirawat',
    accountNumber: '148100080200221',
    ifsc: 'TMBL0000148',
    upiId: '6303733044@upi',
    panMasked: '••••••475M',
    updatedAt: '2026-12-15T19:12:50.875564Z',
  });

  assert.equal(account.hasAccount, true);
  assert.equal(account.accountHolderName, 'Tushar Hirawat');
  assert.equal(account.accountNumber, '148100080200221');
  assert.equal(account.ifscCode, 'TMBL0000148');
  assert.equal(account.upiId, '6303733044@upi');
  assert.equal(account.panMasked, '••••••475M');
  assert.equal(account.accountUpdatedAt, '2026-12-15T19:12:50.875564Z');
  assert.equal(account.accountType, 'bank');

  const empty = normalizeAdminPayoutAccount({
    hostId: 'empty-host',
    accountHolder: null,
    accountNumber: null,
    ifsc: null,
    upiId: null,
  });
  assert.equal(empty.hasAccount, false);
});

