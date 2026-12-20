import axios, { AxiosInstance, AxiosError } from 'axios';

/**
 * Shared HTTP API client for ParkMitra Admin Portal.
 * Uses HttpOnly cookie-based authentication with credentials enabled.
 * No Authorization header and no frontend token storage.
 * A 401 response redirects to /login.
 */
const baseURL = import.meta.env.VITE_API_BASE_URL || 'https://localhost:7111/api';

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const AUTH_REDIRECT_MESSAGE_KEY = 'parkmitra_auth_redirect_message';

export function getErrorMessage(error: unknown): string {
  const e: any = error;
  const message = e?.response?.data?.message;
  if (typeof message === 'string' && message.trim()) return message;
  if (!e?.response) return "Can't reach the server. Check your connection and try again.";
  return 'Something went wrong. Please try again.';
}

export function consumeAuthRedirectMessage(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const message = window.sessionStorage.getItem(AUTH_REDIRECT_MESSAGE_KEY);
    if (message) {
      window.sessionStorage.removeItem(AUTH_REDIRECT_MESSAGE_KEY);
      return message;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

// Response interceptor to handle session expiration (401)
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError<{ message?: string }>) => {
    if (
      error.response &&
      error.response.status === 401 &&
      !error.config?.url?.includes('/AdminAuth/Me') &&
      typeof window !== 'undefined' &&
      !window.location.pathname.includes('/login')
    ) {
      const serverMsg = error.response.data?.message;
      if (typeof serverMsg === 'string' && serverMsg.trim()) {
        try {
          window.sessionStorage.setItem(AUTH_REDIRECT_MESSAGE_KEY, serverMsg.trim());
        } catch {
          // ignore storage errors
        }
      }
      window.location.href = '/login';
    }

    return Promise.reject(error);
  }
);

export default apiClient;
