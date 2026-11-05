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
