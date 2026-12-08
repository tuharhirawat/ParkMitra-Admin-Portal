import {
  PricingSettings,
  CompanyDetails,
  AdminUser,
  AddAdminRequest,
  UpdateAdminRoleRequest,
  CommissionHistoryRecord,
  AdminPricing,
  UpdateAdminPricingRequest,
  AdminPricingHistoryPage,
  AdminCompany,
  UpdateAdminCompanyRequest,
  AdminTeamPage,
  AdminProfile,
  ChangeAdminPasswordRequest,
} from '../types';
import {
  INITIAL_COMPANY_DETAILS,
  INITIAL_TEAM,
} from '../data/mockData';
import { DEFAULT_PRICING_SETTINGS } from '../utils/revenue';
import { usersService } from './usersService';
import apiClient from './apiClient';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));

const PRICING_KEY = 'parkmitra_admin_pricing_settings';
const COMPANY_KEY = 'parkmitra_admin_company_details';
const TEAM_KEY = 'parkmitra_admin_team';
const COMMISSION_HISTORY_KEY = 'parkmitra_admin_commission_history';

const INITIAL_COMMISSION_HISTORY: CommissionHistoryRecord[] = [
  {
    id: 'CMS-HIST-01',
    oldValue: 12.0,
    newValue: 15.0,
    changedBy: 'Kunal Verma (Head of Operations & Technology)',
    timestamp: '2026-09-01T10:00:00Z',
    reason: 'Initial platform standard tariff commission adjustment',
  },
];

export const settingsService = {
  // -------------------------------------------------------------------------
  // Real Backend API Endpoints (/admin/settings/*)
  // -------------------------------------------------------------------------

  async getRealPricing(signal?: AbortSignal): Promise<AdminPricing> {
    const response = await apiClient.get<AdminPricing>('/admin/settings/pricing', {
      signal,
    });
    return response.data;
  },

  async updateRealPricing(payload: UpdateAdminPricingRequest): Promise<AdminPricing> {
    const response = await apiClient.put<AdminPricing>('/admin/settings/pricing', payload);
    return response.data;
  },

  async getRealPricingHistory(
    page: number = 1,
    signal?: AbortSignal
  ): Promise<AdminPricingHistoryPage> {
    const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
    const response = await apiClient.get<AdminPricingHistoryPage>(
      '/admin/settings/pricing/history',
      {
        params: { page: safePage },
        signal,
      }
    );
    return response.data;
  },

  async getRealCompany(signal?: AbortSignal): Promise<AdminCompany> {
    const response = await apiClient.get<AdminCompany>('/admin/settings/company', {
      signal,
    });
    return response.data;
  },

  async updateRealCompany(payload: UpdateAdminCompanyRequest): Promise<AdminCompany> {
    const response = await apiClient.put<AdminCompany>('/admin/settings/company', payload);
    return response.data;
  },

  async getRealLocationStates(signal?: AbortSignal): Promise<string[]> {
    const response = await apiClient.get<string[]>('/admin/settings/locations/states', {
      signal,
    });
    return response.data;
  },

  async getRealLocationCities(state: string, signal?: AbortSignal): Promise<string[]> {
    const response = await apiClient.get<string[]>('/admin/settings/locations/cities', {
      params: { state },
      signal,
    });
    return response.data;
  },

  async getRealTeam(page: number = 1, signal?: AbortSignal): Promise<AdminTeamPage> {
    const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
    const response = await apiClient.get<AdminTeamPage>('/admin/settings/team', {
      params: { page: safePage },
      signal,
    });
    return response.data;
  },

  async updateRealTeamRole(
    userId: string,
    role: string
  ): Promise<{ success: boolean }> {
    const response = await apiClient.put<{ success: boolean }>(
      `/admin/settings/team/${encodeURIComponent(userId)}/role`,
      { role }
    );
    return response.data;
  },

  async removeRealTeamMember(userId: string): Promise<{ success: boolean }> {
    const response = await apiClient.delete<{ success: boolean }>(
      `/admin/settings/team/${encodeURIComponent(userId)}`
    );
    return response.data;
  },

  async getRealProfile(signal?: AbortSignal): Promise<AdminProfile> {
    const response = await apiClient.get<AdminProfile>('/admin/settings/profile', {
      signal,
    });
    return response.data;
  },

  async updateRealProfile(fullName: string): Promise<AdminProfile> {
    const response = await apiClient.put<AdminProfile>('/admin/settings/profile', {
      fullName,
    });
    return response.data;
  },

  async changeRealPassword(
    payload: ChangeAdminPasswordRequest
  ): Promise<{ success: boolean }> {
    const response = await apiClient.post<{ success: boolean }>(
      '/admin/settings/profile/change-password',
      payload
    );
    return response.data;
  },

  // -------------------------------------------------------------------------
  // Mock-Mode Helpers (used when VITE_USE_MOCKS=true)
  // -------------------------------------------------------------------------

  async getPricingSettings(): Promise<PricingSettings> {
    await delay();
    try {
      const raw = localStorage.getItem(PRICING_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return DEFAULT_PRICING_SETTINGS;
  },

  async updatePricingSettings(
    settings: PricingSettings,
    _adminName: string = 'Admin'
  ): Promise<PricingSettings> {
    await delay();
    localStorage.setItem(PRICING_KEY, JSON.stringify(settings));

    return settings;
  },

  async getCommissionHistory(): Promise<CommissionHistoryRecord[]> {
    await delay();
    try {
      const raw = localStorage.getItem(COMMISSION_HISTORY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_COMMISSION_HISTORY;
  },

  async recordCommissionChange(
    oldValue: number,
    newValue: number,
    changedBy: string,
    reason?: string
  ): Promise<CommissionHistoryRecord> {
    const history = await this.getCommissionHistory();
    const newRecord: CommissionHistoryRecord = {
      id: `CMS-HIST-${String(Date.now()).slice(-6)}`,
      oldValue,
      newValue,
      changedBy,
      timestamp: new Date().toISOString(),
      reason,
    };
    const updated = [newRecord, ...history];
    localStorage.setItem(COMMISSION_HISTORY_KEY, JSON.stringify(updated));
    return newRecord;
  },

  async getCompanyDetails(): Promise<CompanyDetails> {
    await delay();
    try {
      const raw = localStorage.getItem(COMPANY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_COMPANY_DETAILS;
  },

  async updateCompanyDetails(
    details: CompanyDetails,
    _adminName: string = 'Admin'
  ): Promise<CompanyDetails> {
    await delay();
    localStorage.setItem(COMPANY_KEY, JSON.stringify(details));

    return details;
  },

  async getTeamMembers(): Promise<AdminUser[]> {
    await delay();
    try {
      const raw = localStorage.getItem(TEAM_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_TEAM;
  },

  async addTeamMember(
    data: AddAdminRequest,
    _adminName: string = 'Admin'
  ): Promise<AdminUser> {
    await delay();

    if ((data.role as any) === 'superadmin' || (data.role as any) === 'super_admin') {
      const err: any = new Error(
        'SUPER_ADMIN_PROTECTED: Super Admin role cannot be created, assigned, or transferred.'
      );
      err.code = 'SUPER_ADMIN_PROTECTED';
      err.status = 403;
      throw err;
    }

    const team = await this.getTeamMembers();
    const existing = team.find(
      (m) => (m.userId || m.id) === data.userId || m.email.toLowerCase() === data.userId.toLowerCase()
    );
    if (existing) {
      throw new Error('This user is already an administrator in the team roster.');
    }

    const user = await usersService.getUserById(data.userId);
    if (!user) {
      throw new Error('User not found. Only existing ParkMitra users can be added as administrators.');
    }

    if (user.status === 'blocked') {
      throw new Error('Blocked ParkMitra users cannot be assigned administrative roles.');
    }

    const titles: Record<string, string> = {
      admin: 'Administrator',
      operations: 'Operations Officer',
      fieldofficer: 'Field Compliance Inspector',
      finance: 'Finance & Accounts Associate',
      moderator: 'Content Moderator',
      support: 'Support Specialist',
    };

    const newMember: AdminUser = {
      userId: user.id,
      fullName: user.name,
      email: user.email,
      mobileNumber: user.mobile,
      role: data.role,
      id: user.id,
      name: user.name,
      phone: user.mobile,
      title: titles[data.role] || 'Operations Lead',
      status: 'active',
    };

    const updated = [...team, newMember];
    localStorage.setItem(TEAM_KEY, JSON.stringify(updated));

    return newMember;
  },

  async updateTeamMemberRole(
    userId: string,
    data: UpdateAdminRoleRequest,
    _adminName: string = 'Admin'
  ): Promise<AdminUser> {
    await delay();
    const team = await this.getTeamMembers();
    const idx = team.findIndex((m) => (m.userId || m.id) === userId);
    if (idx === -1) throw new Error('Team member not found.');

    const current = team[idx];

    if (current.role === 'superadmin' || (current.role as any) === 'super_admin') {
      const err: any = new Error(
        'SUPER_ADMIN_PROTECTED: Super Admin role is permanent and cannot be modified, reassigned, or transferred.'
      );
      err.code = 'SUPER_ADMIN_PROTECTED';
      err.status = 403;
      throw err;
    }

    if ((data.role as any) === 'superadmin' || (data.role as any) === 'super_admin') {
      const err: any = new Error(
        'SUPER_ADMIN_PROTECTED: Cannot promote user to Super Admin. Platform only supports a single permanent Super Admin.'
      );
      err.code = 'SUPER_ADMIN_PROTECTED';
      err.status = 403;
      throw err;
    }

    const updated: AdminUser = {
      ...current,
      role: data.role,
    };
    team[idx] = updated;
    localStorage.setItem(TEAM_KEY, JSON.stringify(team));

    return updated;
  },

  async removeTeamMember(
    userId: string,
    _adminName: string = 'Admin'
  ): Promise<{ success: boolean; message: string }> {
    await delay();
    const team = await this.getTeamMembers();
    const member = team.find((m) => (m.userId || m.id) === userId);
    if (!member) throw new Error('Team member not found.');

    if (member.role === 'superadmin' || (member.role as any) === 'super_admin') {
      const err: any = new Error(
        'SUPER_ADMIN_PROTECTED: Super Admin is permanent and cannot be removed, deactivated, or deleted.'
      );
      err.code = 'SUPER_ADMIN_PROTECTED';
      err.status = 403;
      throw err;
    }

    const updated = team.filter((m) => (m.userId || m.id) !== userId);
    localStorage.setItem(TEAM_KEY, JSON.stringify(updated));

    return { success: true, message: `Admin access for ${member.fullName || member.name} removed successfully.` };
  },
};
