import React, { useEffect, useRef } from 'react';
import { Car, Loader2 } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { getLoginRoute } from '../config/authconfig';
import { authService } from '../services';
import { getErrorMessage, setAuthRedirectMessage } from '../services/apiClient';
import { safeRedirect } from '../utils/adminAuth';

export const AuthCallbackView: React.FC = () => {
  const { restoreSession, navigate } = useAdmin();
  const hasStartedRef = useRef(false);

  useEffect(() => {
    if (hasStartedRef.current) return;
    hasStartedRef.current = true;

    const completeOAuthCallback = async () => {
      const params = new URLSearchParams(window.location.search);
      const errorKey = params.get('error_key');
      if (errorKey) {
        navigate(
          `${getLoginRoute()}?error_key=${encodeURIComponent(errorKey)}`,
          true
        );
        return;
      }

      const targetRoute = safeRedirect(params.get('redirectTo'));

      try {
        const admin = await authService.fetchMe();
        restoreSession(admin);
        navigate(targetRoute, true);
      } catch (err) {
        setAuthRedirectMessage(getErrorMessage(err));
        navigate(getLoginRoute(), true);
      }
    };

    void completeOAuthCallback();
  }, [restoreSession, navigate]);

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
      <div
        className="relative w-full max-w-[420px] pm-card p-6 sm:p-8 text-center"
        role="status"
        aria-live="polite"
      >
        <div className="flex flex-col items-center mb-6">
          <div className="w-14 h-14 pm-inner border border-[var(--hairline)] flex items-center justify-center text-[var(--text)] mb-3.5">
            <Car className="w-7 h-7 text-[var(--text)]" aria-hidden="true" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="type-page-title text-[var(--text)]">ParkMitra</h1>
            <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--input)] text-[var(--text-muted)] px-2.5 py-0.5 rounded-full font-semibold border border-[var(--hairline)]">
              ADMIN CONSOLE
            </span>
          </div>
        </div>

        <div className="flex flex-col items-center gap-3 py-2">
          <Loader2 className="w-6 h-6 animate-spin text-[var(--accent)]" aria-hidden="true" />
          <p className="type-body font-medium text-[var(--text)]">
            Signing you in...
          </p>
          <p className="type-meta text-[var(--text-muted)]">
            Verifying your ParkMitra admin session
          </p>
        </div>
      </div>
    </div>
  );
};
