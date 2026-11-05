import { AuditLog, PaginatedResponse } from '../types';
import { INITIAL_AUDIT_LOGS } from '../data/mockData';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const AUDIT_KEY = 'parkmitra_admin_audit';

function getStoredLogs(): AuditLog[] {
  try {
    const raw = localStorage.getItem(AUDIT_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_AUDIT_LOGS;
}

function saveLogs(logs: AuditLog[]): void {
  localStorage.setItem(AUDIT_KEY, JSON.stringify(logs));
}

export const auditService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/audit-logs
   * Request: { page?: number, limit?: number, targetType?: string, search?: string }
   * Response: { data: AuditLog[], page: number, limit: number, total: number, totalPages: number }
   */
  async getAuditLogs(
    query: { page?: number; limit?: number; targetType?: string; search?: string } = {}
  ): Promise<PaginatedResponse<AuditLog>> {
    await delay();
    let list = [...getStoredLogs()];

    if (query.targetType && query.targetType !== 'all') {
      list = list.filter((l) => l.targetType === query.targetType);
    }

    if (query.search) {
      const q = query.search.trim().toLowerCase();
      list = list.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.adminName.toLowerCase().includes(q) ||
          l.targetId.toLowerCase().includes(q) ||
          l.details.toLowerCase().includes(q)
      );
    }

    const total = list.length;
    const page = query.page || 1;
    const limit = query.limit || 20;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/audit-logs
   * Request: Omit<AuditLog, 'id' | 'timestamp'>
   * Response: { success: true, log: AuditLog }
   */
  async addAuditLog(entry: {
    action: string;
    targetType: 'spot' | 'booking' | 'payout' | 'system';
    targetId: string;
    details: string;
    adminName?: string;
  }): Promise<AuditLog> {
    await delay(100);
    const list = getStoredLogs();
    const newLog: AuditLog = {
      id: 'LOG-' + Math.floor(1000 + Math.random() * 9000),
      timestamp: new Date().toISOString(),
      action: entry.action,
      adminName: entry.adminName || 'Admin Console',
      targetType: entry.targetType,
      targetId: entry.targetId,
      details: entry.details,
    };
    list.unshift(newLog);
    saveLogs(list.slice(0, 200)); // retain last 200
    return newLog;
  },
};
