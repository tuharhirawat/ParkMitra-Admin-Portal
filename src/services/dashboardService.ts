import { Booking, ParkingSpot, AdminDashboard } from '../types';
import { INITIAL_BOOKINGS, INITIAL_SPOTS } from '../data/mockData';
import apiClient from './apiClient';
import { buildAdminDashboardParams, getCurrentIstYearMonth } from '../utils/dashboard';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const BOOKINGS_KEY = 'parkmitra_admin_bookings';
const SPOTS_KEY = 'parkmitra_admin_spots';

function getStoredBookings(): Booking[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_BOOKINGS;
}

function getStoredSpots(): ParkingSpot[] {
  try {
    const raw = localStorage.getItem(SPOTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_SPOTS;
}

export interface DashboardMetrics {
  grossBookingValueINR: number;
  platformCommissionINR: number;
  gstCollectedINR: number;
  activeParkedCount: number;
  totalSlotsNetwork: number;
  pendingSpotsCount: number;
  liveVehicles: Booking[];
  pendingSpots: ParkingSpot[];
  cityVolumes: Record<string, { bookings: number; revenue: number }>;
  paymentDistribution: Record<string, { amount: number; percentage: number }>;
}

export const dashboardService = {
  /**
   * GET /admin/dashboard?month=yyyy-MM (omits month for current IST month)
   * Real API only — errors propagate to the caller without mock fallback.
   */
  async getAdminDashboard(month?: string, signal?: AbortSignal): Promise<AdminDashboard> {
    const currentIstMonth = getCurrentIstYearMonth().key;
    const params = buildAdminDashboardParams(month, currentIstMonth);
    const response = await apiClient.get<AdminDashboard>('/admin/dashboard', {
      params,
      signal,
    });
    return response.data;
  },

  /**
   * Mock-mode overview helper retained for VITE_USE_MOCKS=true compatibility.
   */
  async getDashboardOverview(): Promise<DashboardMetrics> {
    await delay();
    const bookings = getStoredBookings();
    const spots = getStoredSpots();

    const activeBookings = bookings.filter((b) => b.status === 'active');
    const pendingSpots = spots.filter(
      (s) => s.verificationStatus === 'pending' || s.verificationStatus === 'under_review'
    );

    let grossBookingValueINR = 0;
    let platformCommissionINR = 0;
    let gstCollectedINR = 0;
    const cityVolumes: Record<string, { bookings: number; revenue: number }> = {};
    const paymentMap: Record<string, number> = { UPI: 0, Fastag: 0, Card: 0, NetBanking: 0, Wallet: 0 };

    bookings.forEach((b) => {
      if (b.status !== 'cancelled') {
        grossBookingValueINR += b.totalAmount;
        platformCommissionINR += b.platformFee;
        gstCollectedINR += b.taxAmount;

        const city = b.spotCity || 'Other';
        if (!cityVolumes[city]) {
          cityVolumes[city] = { bookings: 0, revenue: 0 };
        }
        cityVolumes[city].bookings += 1;
        cityVolumes[city].revenue += b.totalAmount;

        if (paymentMap[b.paymentMethod] !== undefined) {
          paymentMap[b.paymentMethod] += b.totalAmount;
        }
      }
    });

    const paymentDistribution: Record<string, { amount: number; percentage: number }> = {};
    Object.keys(paymentMap).forEach((method) => {
      const amount = paymentMap[method];
      const percentage = grossBookingValueINR > 0 ? Math.round((amount / grossBookingValueINR) * 100) : 0;
      paymentDistribution[method] = { amount, percentage };
    });

    const totalSlotsNetwork = spots.reduce(
      (acc, s) => acc + s.capacity.fourWheeler + s.capacity.twoWheeler + s.capacity.evCharging,
      0
    );

    return {
      grossBookingValueINR,
      platformCommissionINR,
      gstCollectedINR,
      activeParkedCount: activeBookings.length,
      totalSlotsNetwork,
      pendingSpotsCount: pendingSpots.length,
      liveVehicles: activeBookings.slice(0, 5),
      pendingSpots: pendingSpots.slice(0, 5),
      cityVolumes,
      paymentDistribution,
    };
  },
};
