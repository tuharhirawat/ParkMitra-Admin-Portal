import axios from 'axios';
import {
  AdminUser,
  LoginRequest,
  LoginResponse,
  ApiResponse,
} from '../types';
import apiClient, { API_BASE_URL } from './apiClient';
import { INITIAL_TEAM } from '../data/mockData';
import { isRealApi } from '../config/integration';
import {
  buildAdminOAuthErrorUrl,
  buildAdminOAuthLoginUrl,
  getOAuthFallbackErrorMessage,
} from '../utils/adminAuth';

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
          '/AdminAuth/Me',
          { timeout: 5000 }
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

  /**
   * Calls GET /AdminAuth/Me with credentials and throws on failure so callers
   * like /auth/callback can surface getErrorMessage(error).
   */
  async fetchMe(): Promise<AdminUser> {
    if (isRealApi('auth')) {
      const response = await apiClient.get<AdminUser>('/AdminAuth/Me', {
        timeout: 5000,
      });
      if (!response.data) {
        throw new Error('Unable to restore admin session.');
      }
      return response.data;
    }

    const session = await this.getSession();
    if (!session?.admin) {
      throw new Error('Unable to restore admin session.');
    }
    return session.admin;
  },

  async getCurrentAdmin(): Promise<AdminUser | null> {
    const session = await this.getSession();
    return session?.admin ?? null;
  },

  /**
   * Builds the backend OAuth login URL for a social provider, avoiding duplicate "/api".
   * Omits redirectTo when none is provided.
   */
  getOAuthLoginUrl(
    provider: 'google' | 'github' | 'apple',
    redirectTo?: string | null
  ): string {
    return buildAdminOAuthLoginUrl(provider, API_BASE_URL, redirectTo);
  },

  /**
   * Initiates admin third-party OAuth via full-page browser navigation (never AJAX).
   */
  startOAuthLogin(
    provider: 'google' | 'github' | 'apple',
    redirectTo?: string | null
  ): void {
    const loginUrl = this.getOAuthLoginUrl(provider, redirectTo);
    window.location.assign(loginUrl);
  },

  /**
   * Retrieves the user-safe error message associated with a backend OAuth error_key.
   * Endpoint: GET /api/admin/thirdpartyauth/error?key={key} (no credentials).
   */
  async getOAuthErrorMessage(errorKey: string): Promise<string> {
    const fallback = getOAuthFallbackErrorMessage();
    const trimmedKey = errorKey.trim();
    if (!trimmedKey) return fallback;

    try {
      const url = buildAdminOAuthErrorUrl(API_BASE_URL);
      const response = await axios.get<{ message?: unknown }>(url, {
        params: { key: trimmedKey },
        withCredentials: false,
        timeout: 15000,
      });
      const message = response.data?.message;
      if (typeof message === 'string' && message.trim()) {
        return message.trim();
      }
      return fallback;
    } catch {
      return fallback;
    }
  },
};

