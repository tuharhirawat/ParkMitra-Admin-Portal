import apiClient from './apiClient';
import {
  HostPayout,
  MonthlyRevenueStats,
  PaginatedResponse,
  AdminRevenueOverview,
  AdminStatement,
  AdminHostBalanceLinesQuery,
  AdminHostBalanceLinesPage,
  AdminHostBalancesQuery,
  AdminHostBalancesPage,
  AdminPayoutsQuery,
  AdminPayoutsPage,
  AdminPayoutDetail,
  AdminPayoutItemsPage,
  AdminPayoutAccount,
  AdminCreatePayoutRequest,
  AdminCreatePayoutResponse,
  AdminMarkPayoutPaidRequest,
  AdminHoldPayoutRequest,
  AdminRefundItem,
  AdminRefundsPage,
  AdminRefundsQuery,
  AdminMarkRefundedRequest,
} from '../types';
import { INITIAL_PAYOUTS, INITIAL_BOOKINGS } from '../data/mockData';
import {
  buildHostBalanceLinesParams,
  buildHostBalancesParams,
  buildPayoutsParams,
  buildRefundsParams,
  computeMonthlyRevenueStats,
  generateRevenueCSV,
  getCurrentIstDateString,
  normalizeAdminHostBalanceLinesPage,
  normalizeAdminPayoutAccount,
  normalizeAdminPayoutDetail,
  normalizeAdminPayoutItemsPage,
  normalizeAdminPayoutsPage,
} from '../utils/revenue';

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

async function parseAndRethrowBlobError(err: any): Promise<never> {
  if (err?.response?.data instanceof Blob) {
    try {
      const text = await err.response.data.text();
      const parsed = JSON.parse(text);
      err.response.data = parsed;
    } catch {
      // keep original error if response body is not JSON
    }
  }
  throw err;
}

function triggerBlobDownload(blobData: BlobPart, filename: string, mimeType: string): void {
  const blob = blobData instanceof Blob ? blobData : new Blob([blobData], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}

export const revenueService = {
  // -------------------------------------------------------------------------
  // Mock methods (used only when isRealApi('revenue') === false)
  // -------------------------------------------------------------------------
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

  async exportRevenueCSV(month: string): Promise<string> {
    await delay();
    let bookings = INITIAL_BOOKINGS;
    try {
      const raw = localStorage.getItem(BOOKINGS_KEY);
      if (raw) bookings = JSON.parse(raw);
    } catch {}
    return generateRevenueCSV(bookings, month);
  },

  // -------------------------------------------------------------------------
  // Real Backend API methods (/admin/revenue/* & /admin/payouts/*)
  // -------------------------------------------------------------------------
  async getRevenueOverview(month?: string, signal?: AbortSignal): Promise<AdminRevenueOverview> {
    const response = await apiClient.get<AdminRevenueOverview>('/admin/revenue/overview', {
      params: month ? { month } : undefined,
      signal,
    });
    return response.data;
  },

  async getRevenueStatement(month?: string, signal?: AbortSignal): Promise<AdminStatement> {
    const response = await apiClient.get<AdminStatement>('/admin/revenue/statement', {
      params: month ? { month } : undefined,
      signal,
    });
    return response.data;
  },

  async downloadRevenueCsv(month: string, signal?: AbortSignal): Promise<void> {
    try {
      const response = await apiClient.get<Blob>('/admin/revenue/export', {
        params: month ? { month } : undefined,
        responseType: 'blob',
        signal,
      });
      const filename = `parkmitra-revenue-${month || getCurrentIstDateString().slice(0, 7)}.csv`;
      triggerBlobDownload(response.data, filename, 'text/csv;charset=utf-8;');
    } catch (err) {
      await parseAndRethrowBlobError(err);
    }
  },

  async getHostBalances(
    query: AdminHostBalancesQuery = {},
    signal?: AbortSignal
  ): Promise<AdminHostBalancesPage> {
    const response = await apiClient.get<AdminHostBalancesPage>('/admin/payouts/host-balances', {
      params: buildHostBalancesParams(query),
      signal,
    });
    return response.data;
  },

  async getHostBalanceLines(
    hostId: string,
    query: AdminHostBalanceLinesQuery = {},
    signal?: AbortSignal
  ): Promise<AdminHostBalanceLinesPage> {
    const response = await apiClient.get(
      `/admin/payouts/host-balances/${encodeURIComponent(hostId)}/lines`,
      {
        params: buildHostBalanceLinesParams(query),
        signal,
      }
    );
    return normalizeAdminHostBalanceLinesPage(response.data);
  },

  async getAdminPayouts(
    query: AdminPayoutsQuery = {},
    signal?: AbortSignal
  ): Promise<AdminPayoutsPage> {
    const response = await apiClient.get('/admin/payouts', {
      params: buildPayoutsParams(query),
      signal,
    });
    return normalizeAdminPayoutsPage(response.data);
  },

  async getAdminPayoutById(id: string, signal?: AbortSignal): Promise<AdminPayoutDetail> {
    const response = await apiClient.get(
      `/admin/payouts/${encodeURIComponent(id)}`,
      { signal }
    );
    return normalizeAdminPayoutDetail(response.data);
  },

  async getAdminPayoutItems(
    id: string,
    page: number = 1,
    signal?: AbortSignal
  ): Promise<AdminPayoutItemsPage> {
    const response = await apiClient.get(
      `/admin/payouts/${encodeURIComponent(id)}/items`,
      {
        params: { page },
        signal,
      }
    );
    return normalizeAdminPayoutItemsPage(response.data);
  },

  async getAdminPayoutAccount(id: string, signal?: AbortSignal): Promise<AdminPayoutAccount> {
    const response = await apiClient.get(
      `/admin/payouts/${encodeURIComponent(id)}/account`,
      { signal }
    );
    return normalizeAdminPayoutAccount(response.data);
  },

  async createPayouts(body: AdminCreatePayoutRequest): Promise<AdminCreatePayoutResponse> {
    const response = await apiClient.post<AdminCreatePayoutResponse>('/admin/payouts/create', body);
    return response.data;
  },

  async markPayoutPaid(
    id: string,
    body: AdminMarkPayoutPaidRequest
  ): Promise<AdminPayoutDetail> {
    const response = await apiClient.post(
      `/admin/payouts/${encodeURIComponent(id)}/mark-paid`,
      body
    );
    return normalizeAdminPayoutDetail(response.data);
  },

  async holdPayout(id: string, body: AdminHoldPayoutRequest): Promise<AdminPayoutDetail> {
    const response = await apiClient.post(
      `/admin/payouts/${encodeURIComponent(id)}/hold`,
      body
    );
    return normalizeAdminPayoutDetail(response.data);
  },

  async releasePayout(id: string): Promise<AdminPayoutDetail> {
    const response = await apiClient.post(
      `/admin/payouts/${encodeURIComponent(id)}/release`
    );
    return normalizeAdminPayoutDetail(response.data);
  },

  async getAdminRefunds(
    query: AdminRefundsQuery = {},
    signal?: AbortSignal
  ): Promise<AdminRefundsPage> {
    const response = await apiClient.get<AdminRefundsPage>('/admin/refunds', {
      params: buildRefundsParams(query),
      signal,
    });
    return response.data;
  },

  async markRefunded(
    paymentId: string,
    body: AdminMarkRefundedRequest
  ): Promise<AdminRefundItem> {
    const response = await apiClient.post<AdminRefundItem>(
      `/admin/refunds/${encodeURIComponent(paymentId)}/mark-refunded`,
      body
    );
    return response.data;
  },

  async downloadPendingPayoutsCsv(signal?: AbortSignal): Promise<void> {
    try {
      const response = await apiClient.get<Blob>('/admin/payouts/export', {
        responseType: 'blob',
        signal,
      });
      const filename = `parkmitra-pending-payouts-${getCurrentIstDateString()}.csv`;
      triggerBlobDownload(response.data, filename, 'text/csv;charset=utf-8;');
    } catch (err) {
      await parseAndRethrowBlobError(err);
    }
  },
};

