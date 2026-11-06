import {
  AdminUser,
  LoginRequest,
  LoginResponse,
  UpdateProfileRequest,
  ChangePasswordRequest,
  ApiResponse,
  User,
} from '../types';
import { INITIAL_TEAM, INITIAL_USERS } from '../data/mockData';

const delay = (ms = 300) => new Promise((r) => setTimeout(r, ms));

const AUTH_USER_KEY = 'parkmitra_admin_auth_user';
const LOGGED_OUT_KEY = 'parkmitra_admin_logged_out';
const TEAM_KEY = 'parkmitra_admin_team';
const USERS_KEY = 'parkmitra_admin_users';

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
   * Endpoint: POST /admin/auth/login
   * Request: { email: string, password?: string }
   * Response: { admin: AdminUser }
   * Cookie: Sets HttpOnly cookie "admin_access_token"
   * Access Model: Only existing ParkMitra users can sign in using ParkMitra credentials.
   * Note: Works for ANY active ParkMitra user. If the user does not have an admin role,
   * role is returned as null, prompting the frontend to render the Unauthorized view.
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
      // User is a valid ParkMitra user, but has not been assigned an admin role in the database (role: null)
      admin = {
        id: foundUser.id,
        name: foundUser.name,
        email: foundUser.email,
        phone: foundUser.mobile,
        role: null,
        title: foundUser.role === 'host' ? 'ParkMitra Host' : 'ParkMitra Driver',
        status: 'active',
        lastLoginAt: new Date().toISOString(),
        createdAt: foundUser.joinedDate || new Date().toISOString(),
      };
    }

    localStorage.removeItem(LOGGED_OUT_KEY);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(admin));

    return { admin };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/auth/logout
   * Response: { success: true }
   * Cookie: Clears HttpOnly cookie "admin_access_token"
   */
  async logout(): Promise<ApiResponse> {
    await delay(100);
    localStorage.removeItem(AUTH_USER_KEY);
    localStorage.setItem(LOGGED_OUT_KEY, 'true');
    return { success: true, message: 'Logged out successfully' };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/auth/me
   * Response: { admin: AdminUser }
   * Cookie: Authenticated via HttpOnly "admin_access_token" cookie
   */
  async getSession(): Promise<{ admin: AdminUser } | null> {
    await delay(50);
    try {
      const raw = localStorage.getItem(AUTH_USER_KEY);
      if (raw) return { admin: JSON.parse(raw) };
      const hasLoggedOut = localStorage.getItem(LOGGED_OUT_KEY);
      if (hasLoggedOut === 'true') return null;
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
};
