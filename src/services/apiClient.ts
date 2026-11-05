import axios, { AxiosInstance, AxiosError } from 'axios';

/**
 * Shared HTTP API client for ParkMitra Admin Portal.
 * Uses HttpOnly cookie-based authentication with credentials enabled.
 * No Authorization header and no frontend token storage.
 * A 401 response clears session state and redirects to /login.
 */
const baseURL = import.meta.env.VITE_API_BASE_URL || '';

export const apiClient: AxiosInstance = axios.create({
  baseURL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor to handle session expiration (401)
apiClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response && error.response.status === 401) {
      // Clear any cached local session flags
      try {
        localStorage.removeItem('parkmitra_admin_auth_user');
      } catch {}

      // Avoid redirect loop if already on /login
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default apiClient;
