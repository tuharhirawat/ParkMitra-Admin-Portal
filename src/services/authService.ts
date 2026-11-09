import {
  AdminUser,
  LoginRequest,
  LoginResponse,
  ApiResponse,
} from '../types';
import apiClient from './apiClient';
import { INITIAL_TEAM } from '../data/mockData';
import { isRealApi } from '../config/integration';

const MOCK_SESSION_KEY = 'parkmitra_mock_session';

export const authService = {
  /**
   * Sets HttpOnly access_token cookie on the backend.
   * Endpoint: POST /AdminAuth/Login
   */
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    if (isRealApi('auth')) {
      const response = await apiClient.post<LoginResponse>(
        '/AdminAuth/Login',
        credentials
      );
      if (response.data?.admin) {
        localStorage.setItem(MOCK_SESSION_KEY, JSON.stringify(response.data.admin));
      }
      return response.data;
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
   * Clears HttpOnly access_token cookie on the backend.
   * Endpoint: POST /AdminAuth/Logout
   */
  async logout(): Promise<ApiResponse> {
    localStorage.removeItem(MOCK_SESSION_KEY);
    if (isRealApi('auth')) {
      const response = await apiClient.post<ApiResponse>(
        '/AdminAuth/Logout'
      );
      return response.data;
    }
    return { success: true, message: 'Logged out successfully' };
  },

  /**
   * Retrieves the current authenticated admin session.
   * Endpoint: GET /AdminAuth/Me
   */
  async getSession(): Promise<{ admin: AdminUser } | null> {
    if (isRealApi('auth')) {
      try {
        const response = await apiClient.get<AdminUser>(
          '/AdminAuth/Me'
        );
        if (response.data) {
          return {
            admin: response.data,
          };
        }
        return null;
      } catch {
        return null;
      }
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

