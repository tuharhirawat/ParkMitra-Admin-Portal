import {
  AdminUser,
  LoginRequest,
  LoginResponse,
  UpdateProfileRequest,
  ChangePasswordRequest,
  ApiResponse,
  BootstrapStatusResponse,
  ClaimSuperAdminRequest,
  ClaimSuperAdminResponse,
  User,
} from '../types';
import { INITIAL_TEAM, INITIAL_USERS } from '../data/mockData';
import { auditService } from './auditService';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const AUTH_USER_KEY = 'parkmitra_admin_auth_user';
const TEAM_KEY = 'parkmitra_admin_team';
const USERS_KEY = 'parkmitra_admin_users';
const SUPER_ADMIN_CLAIMED_KEY = 'parkmitra_super_admin_claimed';

function getStoredTeam(): AdminUser[] {
  try {
    const raw = localStorage.getItem(TEAM_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_TEAM;
}

function getStoredUsers(): User[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_USERS;
}

export const authService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/auth/bootstrap-status
   * Request: none (public or bearer)
   * Response: { superAdminExists: boolean, superAdminEmail?: string, superAdminName?: string }
   */
  async getBootstrapStatus(): Promise<BootstrapStatusResponse> {
    await delay(150);
    const explicitlyUnclaimed = localStorage.getItem(SUPER_ADMIN_CLAIMED_KEY) === 'false';
    if (explicitlyUnclaimed) {
      return { superAdminExists: false };
    }

    const team = getStoredTeam();
    const superAdmin = team.find((m) => m.role === 'super_admin');
    if (superAdmin) {
      return {
        superAdminExists: true,
        superAdminEmail: superAdmin.email,
        superAdminName: superAdmin.name,
      };
    }
    return { superAdminExists: false };
  },

  /**
   * TODO(API): The server must make this atomic (single transaction or unique constraint on a single super_admin record)
   * so two users cannot claim at the same time. Return 409 if one already exists.
   * The server must also enforce the setup code, for example through an allowlisted email or a seeded code.
   * Endpoint: POST /admin/auth/claim-super-admin
   * Request: { setupCode: string }
   * Response: { success: true, admin: AdminUser, token: string, message: string }
   * Errors:
   *   409 Conflict: SUPER_ADMIN_ALREADY_ASSIGNED
   *   400 Bad Request: INVALID_SETUP_CODE
   *   403 Forbidden: ACCOUNT_INACTIVE_OR_BLOCKED
   */
  async claimSuperAdmin(data: ClaimSuperAdminRequest): Promise<ClaimSuperAdminResponse> {
    await delay();

    // 1. Check if super admin already exists (atomic constraint check)
    const status = await this.getBootstrapStatus();
    if (status.superAdminExists) {
      const err: any = new Error(
        'SUPER_ADMIN_ALREADY_ASSIGNED: Super Admin has already been configured and claimed for this platform. Further claims are forbidden.'
      );
      err.code = 'SUPER_ADMIN_ALREADY_ASSIGNED';
      err.status = 409;
      throw err;
    }

    // 2. Safeguard: Validate setup code (mock value from env VITE_MOCK_SETUP_CODE or fallback)
    const expectedCode = import.meta.env.VITE_MOCK_SETUP_CODE || 'PARKMITRA-ROOT-2026';
    if (!data.setupCode || data.setupCode.trim() !== expectedCode) {
      const err: any = new Error(
        'INVALID_SETUP_CODE: The one-time setup code provided is incorrect. Please verify with your deployment credentials.'
      );
      err.code = 'INVALID_SETUP_CODE';
      err.status = 400;
      throw err;
    }

    // 3. Get current authenticated user
    const currentRaw = localStorage.getItem(AUTH_USER_KEY);
    if (!currentRaw) {
      throw new Error('No authenticated user session found. Please sign in with your ParkMitra credentials first.');
    }
    const currentUser: AdminUser = JSON.parse(currentRaw);

    // 4. Verify account is active and not blocked
    const users = getStoredUsers();
    const userProfile = users.find(
      (u) => u.email.toLowerCase() === currentUser.email.toLowerCase() || u.id === currentUser.id
    );
    if (userProfile && userProfile.status === 'blocked') {
      const err: any = new Error(
        `ACCOUNT_BLOCKED: Blocked accounts cannot claim Super Admin privileges. Reason: ${userProfile.blockReason || 'Policy violation'}`
      );
      err.code = 'ACCOUNT_BLOCKED';
      err.status = 403;
      throw err;
    }

    // 5. Promote user to permanent Super Admin
    const superAdmin: AdminUser = {
      ...currentUser,
      role: 'super_admin',
      title: 'Head of Operations & Technology',
      status: 'active',
      lastLoginAt: new Date().toISOString(),
    };

    // 6. Update team list
    const team = getStoredTeam().filter((m) => m.id !== superAdmin.id && m.email.toLowerCase() !== superAdmin.email.toLowerCase());
    const updatedTeam = [superAdmin, ...team];
    localStorage.setItem(TEAM_KEY, JSON.stringify(updatedTeam));
    localStorage.setItem(SUPER_ADMIN_CLAIMED_KEY, 'true');
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(superAdmin));

    // 7. Audit log
    await auditService.addAuditLog({
      action: 'SUPER_ADMIN_CLAIMED',
      targetType: 'system',
      targetId: superAdmin.id,
      details: `Super Admin root role claimed by ${superAdmin.name} (${superAdmin.email}) with verified setup code`,
      adminName: superAdmin.name,
    });

    return {
      success: true,
      admin: superAdmin,
      message: 'Super Admin successfully claimed and assigned permanently.',
    };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/auth/login
   * Request: { email: string, password?: string }
   * Response: { admin: AdminUser }
   * Cookie: Sets HttpOnly cookie "access_token"
   * Access Model: Only existing ParkMitra users can sign in using ParkMitra credentials.
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    await delay();
    const cleanEmail = credentials.email.trim().toLowerCase();

    // 1. Authenticate against existing ParkMitra users list
    const users = getStoredUsers();
    const foundUser = users.find(
      (u) => u.email.toLowerCase() === cleanEmail || u.mobile.replace(/\s+/g, '') === cleanEmail.replace(/\s+/g, '')
    );

    if (!foundUser) {
      throw new Error(
        'User not found. Only existing ParkMitra registered users can sign in to the operations portal.'
      );
    }

    if (foundUser.status === 'blocked') {
      throw new Error(
        `Access denied. Your ParkMitra user account is blocked. Reason: ${foundUser.blockReason || 'Policy violation'}.`
      );
    }

    // 2. Check if user has an assigned admin role in the admin team
    const team = getStoredTeam();
    const adminRecord = team.find((m) => m.email.toLowerCase() === cleanEmail || m.id === foundUser.id);

    let admin: AdminUser;
    if (adminRecord) {
      if (adminRecord.status === 'deactivated') {
        throw new Error('This administrator account has been deactivated. Contact your Super Admin.');
      }
      admin = {
        ...adminRecord,
        lastLoginAt: new Date().toISOString(),
      };
    } else {
      // User is a valid ParkMitra user, but has not yet been assigned an admin role
      admin = {
        id: foundUser.id,
        name: foundUser.name,
        email: foundUser.email,
        phone: foundUser.mobile,
        role: 'unassigned',
        title: foundUser.role === 'host' ? 'ParkMitra Host' : 'ParkMitra Driver',
        status: 'active',
        lastLoginAt: new Date().toISOString(),
        createdAt: foundUser.joinedDate || new Date().toISOString(),
      };
    }

    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(admin));

    return { admin };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/auth/logout
   * Response: { success: true }
   * Cookie: Clears HttpOnly cookie "access_token"
   */
  async logout(): Promise<ApiResponse> {
    await delay(100);
    localStorage.removeItem(AUTH_USER_KEY);
    return { success: true, message: 'Logged out successfully' };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/auth/me
   * Response: { admin: AdminUser }
   * Cookie: Authenticated via HttpOnly "access_token" cookie
   */
  async getSession(): Promise<{ admin: AdminUser } | null> {
    await delay(50);
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      if (raw) return { admin: JSON.parse(raw) };
    } catch {}
    return { admin: INITIAL_TEAM[0] };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/profile
   * Response: { admin: AdminUser }
   */
  async getCurrentAdmin(): Promise<AdminUser | null> {
    const session = await this.getSession();
    return session ? session.admin : null;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: PATCH /admin/profile
   * Request: { name: string, email: string, phone?: string }
   * Response: { success: true, admin: AdminUser }
   */
  async updateProfile(data: UpdateProfileRequest): Promise<AdminUser> {
    await delay();
    const current = (await this.getCurrentAdmin()) || INITIAL_TEAM[0];
    const updated: AdminUser = {
      ...current,
      name: data.name,
      email: data.email,
      phone: data.phone || current.phone,
    };
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updated));

    // Also update team list if user is in team
    const team = getStoredTeam().map((m) => (m.id === updated.id ? updated : m));
    localStorage.setItem(TEAM_KEY, JSON.stringify(team));

    return updated;
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/profile/change-password
   * Request: { currentPassword?: string, newPassword?: string, confirmPassword?: string }
   * Response: { success: true, message: string }
   */
  async changePassword(data: ChangePasswordRequest): Promise<ApiResponse> {
    await delay();
    if (!data.newPassword || data.newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters long');
    }
    if (data.newPassword !== data.confirmPassword) {
      throw new Error('New password and confirmation do not match');
    }
    return { success: true, message: 'Password updated successfully' };
  },

  /**
   * Test / Demo helper: Allows toggling between claimed and un-claimed bootstrap states.
   */
  setBootstrapClaimed(claimed: boolean): void {
    if (!claimed) {
      localStorage.setItem(SUPER_ADMIN_CLAIMED_KEY, 'false');
      // Remove super_admin from team for test
      const team = getStoredTeam().filter((m) => m.role !== 'super_admin');
      localStorage.setItem(TEAM_KEY, JSON.stringify(team));
    } else {
      localStorage.setItem(SUPER_ADMIN_CLAIMED_KEY, 'true');
      const team = getStoredTeam();
      if (!team.some((m) => m.role === 'super_admin')) {
        localStorage.setItem(TEAM_KEY, JSON.stringify([INITIAL_TEAM[0], ...team]));
      }
    }
  },
};
