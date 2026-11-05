import {
  HostPayout,
  MonthlyRevenueStats,
  PaginatedResponse,
  ApiResponse,
} from '../types';
import { INITIAL_PAYOUTS, INITIAL_BOOKINGS } from '../data/mockData';
import { computeMonthlyRevenueStats, generateRevenueCSV } from '../utils/revenue';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const PAYOUTS_KEY = 'parkmitra_admin_payouts';
const BOOKINGS_KEY = 'parkmitra_admin_bookings';

function getStoredPayouts(): HostPayout[] {
  try {
    const raw = localStorage.getItem(PAYOUTS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_PAYOUTS;
}

function savePayouts(payouts: HostPayout[]): void {
  localStorage.setItem(PAYOUTS_KEY, JSON.stringify(payouts));
}

export const revenueService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/revenue/stats
   * Request: { month?: string } (e.g. "2026-11" or "ALL")
   * Response: { data: MonthlyRevenueStats }
   */
  async getMonthlyRevenueStats(month: string = '2026-11'): Promise<MonthlyRevenueStats> {
    await delay();
    let bookings = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem(BOOKINGS_KEY);
      if (raw) bookings = JSON.parse(raw);
    } catch {}
    const payouts = getStoredPayouts();
    return computeMonthlyRevenueStats(bookings, payouts, month);
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/revenue/payouts
   * Request: { month?: string, status?: string, page?: number, limit?: number }
   * Response: { data: HostPayout[], page: number, limit: number, total: number, totalPages: number }
   */
  async getPayouts(
    query: { month?: string; status?: string; page?: number; limit?: number } = {}
  ): Promise<PaginatedResponse<HostPayout>> {
    await delay();
    let list = [...getStoredPayouts()];

    if (query.month && query.month !== 'ALL') {
      list = list.filter((p) => p.month === query.month);
    }
    if (query.status && query.status !== 'all') {
      list = list.filter((p) => p.status === query.status);
    }

    const total = list.length;
    const page = query.page || 1;
    const limit = query.limit || 10;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/revenue/payouts/:id/disburse
   * Request: none (Authorization: Bearer <token>)
   * Response: { success: true, payout: HostPayout, transactionRef: string }
   */
  async disbursePayout(id: string): Promise<HostPayout> {
    await delay();
    const list = getStoredPayouts();
    const idx = list.findIndex((p) => p.id === id);
    if (idx === -1) throw new Error('Payout record not found');

    const txRef = 'CMS_NEFT_' + Math.floor(1000000000 + Math.random() * 9000000000);
    const updated: HostPayout = {
      ...list[idx],
      status: 'paid',
      paidAt: new Date().toISOString(),
      transactionRef: txRef,
    };
    list[idx] = updated;
    savePayouts(list);
    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/revenue/payouts/bulk-disburse
   * Request: { month: string }
   * Response: { success: true, count: number, totalAmount: number }
   */
  async disburseAllPendingPayouts(
    month: string
  ): Promise<{ count: number; totalAmount: number }> {
    await delay();
    const list = getStoredPayouts();
    const nowISO = new Date().toISOString();
    let count = 0;
    let totalAmount = 0;

    const updated = list.map((p) => {
      if ((month === 'ALL' || p.month === month) && p.status === 'pending') {
        count += 1;
        totalAmount += p.netPayoutINR;
        return {
          ...p,
          status: 'paid' as const,
          paidAt: nowISO,
          transactionRef: 'CMS_BATCH_' + Math.floor(1000000000 + Math.random() * 9000000000),
        };
      }
      return p;
    });

    savePayouts(updated);
    return { count, totalAmount };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/revenue/export-csv
   * Request: { month: string }
   * Response: CSV String blob
   */
  async exportRevenueCSV(month: string): Promise<string> {
    await delay();
    let bookings = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem(BOOKINGS_KEY);
      if (raw) bookings = JSON.parse(raw);
    } catch {}
    return generateRevenueCSV(bookings, month);
  },
};
