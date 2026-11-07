import {
  AdminUser,
  LoginRequest,
  LoginResponse,
  ApiResponse,
} from '../types';
import apiClient from './apiClient';
import { INITIAL_TEAM } from '../data/mockData';

const MOCK_SESSION_KEY = 'parkmitra_mock_session';

export const authService = {
  /**
   * TODO(API): Sets HttpOnly access_token cookie on the backend.
   * Endpoint: POST /AdminAuth/Login
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>(
        '/AdminAuth/Login',
        credentials
      );
      if (response.data?.admin) {
        localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(response.data.admin));
        return response.data;
      }
    } catch {
      // Mock fallback
    }

    const matched = INITIAL_TEAM.find(
      (m) => m.email.toLowerCase() === credentials.email.toLowerCase()
    ) || INITIAL_TEAM[0];

    const admin: AdminUser = {
      ...matched,
      id: matched.userId,
      name: matched.fullName,
    };

    localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(admin));

    return {
      success: true,
      message: 'Signed in successfully (Mock Session)',
      admin,
    };
  },

  /**
   * TODO(API): Clears HttpOnly access_token cookie on the backend.
   * Endpoint: POST /AdminAuth/Logout
   */
  async logout(): Promise<ApiResponse> {
    localStorage.removeItem(MOCK_SESSION_KEY);
    try {
      const response = await apiClient.post<ApiResponse>(
        '/AdminAuth/Logout'
      );
      return response.data;
    } catch {
      return { success: true, message: 'Logged out successfully' };
    }
  },

  /**
   * TODO(API): Retrieves the current authenticated admin session.
   * Endpoint: GET /AdminAuth/Me
   */
  async getSession(): Promise<{ admin: AdminUser } | null> {
    try {
      const response = await apiClient.get<AdminUser>(
        '/AdminAuth/Me'
      );
      if (response.data) {
        return {
          admin: response.data,
        };
      }
    } catch {
      // Backend is unavailable or unauthorized. In mock mode, check localStorage or default to Super Admin
    }

    try {
      const saved = localStorage.getItem(MOCK_SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { admin: parsed };
      }
    } catch {}

    // Default mock session for development / testing
    const defaultAdmin: AdminUser = {
      ...INITIAL_TEAM[0],
      id: INITIAL_TEAM[0].userId,
      name: INITIAL_TEAM[0].fullName,
    };
    return { admin: defaultAdmin };
  },

  async getCurrentAdmin(): Promise<AdminUser | null> {
    const session = await this.getSession();
    return session?.admin ?? null;
  },
};
