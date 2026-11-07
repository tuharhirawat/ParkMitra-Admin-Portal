import {
  PricingSettings,
  CompanyDetails,
  AdminUser,
  AddAdminRequest,
  UpdateAdminRoleRequest,
  CommissionHistoryRecord,
} from '../types';
import {
  INITIAL_COMPANY_DETAILS,
  INITIAL_TEAM,
} from '../data/mockData';
import { DEFAULT_PRICING_SETTINGS } from '../utils/revenue';
import { auditService } from './auditService';
import { usersService } from './usersService';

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
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/settings/pricing
   * Response: { data: PricingSettings }
   */
  async getPricingSettings(): Promise<PricingSettings> {
    await delay();
    try {
      const raw = localStorage.getItem(PRICING_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return DEFAULT_PRICING_SETTINGS;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PUT /admin/settings/pricing
   * Request: { defaultCommissionPercent, gstPercent }
   * Response: { success: true, data: PricingSettings }
   * TODO(API): the server snapshots the commission on every booking.
   */
  async updatePricingSettings(
    settings: PricingSettings,
    adminName: string = 'Admin'
  ): Promise<PricingSettings> {
    await delay();
    localStorage.setItem(PRICING_KEY, JSON.stringify(settings));

    await auditService.addAuditLog({
      action: 'PRICING_SETTINGS_UPDATED',
      targetType: 'system',
      targetId: 'SYS_PRICING',
      details: `Updated platform rules: Commission ${settings.defaultCommissionPercent}%, GST ${settings.gstPercent}%`,
      adminName,
    });

    return settings;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/settings/commission-history
   * Response: { data: CommissionHistoryRecord[] }
   */
  async getCommissionHistory(): Promise<CommissionHistoryRecord[]> {
    await delay();
    try {
      const raw = localStorage.getItem(COMMISSION_HISTORY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_COMMISSION_HISTORY;
  },

  /**
   * Records a change in the platform commission history.
   */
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

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/settings/company
   * Response: { data: CompanyDetails }
   */
  async getCompanyDetails(): Promise<CompanyDetails> {
    await delay();
    try {
      const raw = localStorage.getItem(COMPANY_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_COMPANY_DETAILS;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PUT /admin/settings/company
   * Request: CompanyDetails
   * Response: { success: true, data: CompanyDetails }
   */
  async updateCompanyDetails(
    details: CompanyDetails,
    adminName: string = 'Admin'
  ): Promise<CompanyDetails> {
    await delay();
    localStorage.setItem(COMPANY_KEY, JSON.stringify(details));

    await auditService.addAuditLog({
      action: 'COMPANY_DETAILS_UPDATED',
      targetType: 'system',
      targetId: 'SYS_COMPANY',
      details: `Updated company registration: ${details.legalName} (CIN: ${details.cin}, GSTIN: ${details.gstin})`,
      adminName,
    });

    return details;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/team
   * Response: { data: AdminUser[] }
   */
  async getTeamMembers(): Promise<AdminUser[]> {
    await delay();
    try {
      const raw = localStorage.getItem(TEAM_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return INITIAL_TEAM;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/team
   * Request: { userId: string, role: 'operations' | 'field_officer' | 'finance' }
   */
  async addTeamMember(
    data: AddAdminRequest,
    adminName: string = 'Admin'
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

    // Look up user in ParkMitra users list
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

    await auditService.addAuditLog({
      action: 'ADMIN_ADDED',
      targetType: 'system',
      targetId: newMember.userId,
      details: `Admin added: ${newMember.fullName} (${newMember.email}) as ${newMember.role}`,
      adminName,
    });

    return newMember;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/team/:userId
   */
  async updateTeamMemberRole(
    userId: string,
    data: UpdateAdminRoleRequest,
    adminName: string = 'Admin'
  ): Promise<AdminUser> {
    await delay();
    const team = await this.getTeamMembers();
    const idx = team.findIndex((m) => (m.userId || m.id) === userId);
    if (idx === -1) throw new Error('Team member not found.');

    const current = team[idx];

    // Enforce Super Admin permanence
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

    const oldRole = current.role;
    const updated: AdminUser = {
      ...current,
      role: data.role,
    };
    team[idx] = updated;
    localStorage.setItem(TEAM_KEY, JSON.stringify(team));

    await auditService.addAuditLog({
      action: 'ADMIN_ROLE_CHANGED',
      targetType: 'system',
      targetId: userId,
      details: `Role changed for ${updated.fullName || updated.name} from ${oldRole} to ${updated.role}`,
      adminName,
    });

    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: DELETE /admin/team/:userId
   */
  async removeTeamMember(
    userId: string,
    adminName: string = 'Admin'
  ): Promise<{ success: boolean; message: string }> {
    await delay();
    const team = await this.getTeamMembers();
    const member = team.find((m) => (m.userId || m.id) === userId);
    if (!member) throw new Error('Team member not found.');

    // Enforce Super Admin permanence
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

    await auditService.addAuditLog({
      action: 'ADMIN_REMOVED',
      targetType: 'system',
      targetId: userId,
      details: `Admin removed: ${member.fullName || member.name} (${member.email}) by ${adminName}`,
      adminName,
    });

    return { success: true, message: `Admin access for ${member.fullName || member.name} removed successfully.` };
  },
};
