import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  Car,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { consumeAuthRedirectMessage, getErrorMessage } from '../services/apiClient';
import { authService } from '../services';
import { isRealApi } from '../config/integration';
import {
  AUTH_CONFIG,
  SocialAuthProvider,
  getEnabledAuthProviders,
  hasAnyAuthProvider,
  hasEmailAuth,
  isDirectAuthMode,
  isMixedAuthMode,
  isSocialAuthProvider,
  validateAuthConfig,
} from '../config/authconfig';
import { removeQueryParamFromUrl } from '../utils/adminAuth';

const GoogleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

const GitHubMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
  </svg>
);

const AppleMark: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
  </svg>
);

const SOCIAL_PROVIDER_ICONS: Record<SocialAuthProvider, React.FC<{ className?: string }>> = {
  google: GoogleMark,
  github: GitHubMark,
  apple: AppleMark,
};

export const LoginView: React.FC = () => {
  const { login } = useAdmin();

  const emailId = useId();
  const passwordId = useId();
  const errorKeyHandledRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const isMockMode = !isRealApi('auth');

  const enabledSocialProviders = useMemo<SocialAuthProvider[]>(() => {
    if (isMockMode) return [];
    return getEnabledAuthProviders().filter(isSocialAuthProvider);
  }, [isMockMode]);

  // Preserve mock/demo email login regardless of AUTH_CONFIG; gate real email login via AUTH_CONFIG
  const showEmailForm = isMockMode || hasEmailAuth();
  const showSocialSection = !isMockMode && enabledSocialProviders.length > 0;
  const showMixedDivider = !isMockMode && isMixedAuthMode() && enabledSocialProviders.length > 0;
  const noProvidersConfigured = !isMockMode && !hasAnyAuthProvider();
  const isDirectGoogleMode =
    !isMockMode &&
    isDirectAuthMode() &&
    enabledSocialProviders.includes('google');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingOAuthError, setIsFetchingOAuthError] = useState(false);
  const [redirectingProvider, setRedirectingProvider] =
    useState<SocialAuthProvider | null>(null);

  useEffect(() => {
    if (!isMockMode) {
      validateAuthConfig();
    }
  }, [isMockMode]);

  useEffect(() => {
    const redirectMessage = consumeAuthRedirectMessage();
    if (redirectMessage) {
      setError(redirectMessage);
    }

    if (errorKeyHandledRef.current || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const errorKey = params.get('error_key');
    if (!errorKey) return;

    errorKeyHandledRef.current = true;
    removeQueryParamFromUrl('error_key');
    setIsFetchingOAuthError(true);

    authService
      .getOAuthErrorMessage(errorKey)
      .then((message) => {
        if (isMountedRef.current) {
          setError(message);
        }
      })
      .finally(() => {
        if (isMountedRef.current) {
          setIsFetchingOAuthError(false);
        }
      });
  }, []);

  const handleOAuthLogin = (provider: SocialAuthProvider) => {
    setError(null);
    setRedirectingProvider(provider);
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const redirectTo = params?.get('redirectTo');
    authService.startOAuthLogin(provider, redirectTo);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email.trim()) {
      setError('Please enter your ParkMitra user email address.');
      return;
    }

    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      await login({
        email: email.trim(),
        password,
      });
    } catch (err: unknown) {
      setError(getErrorMessage(err));
    } finally {
      setIsLoading(false);
    }
  };

  const isBusy = isLoading || redirectingProvider !== null;

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
      <div className="relative w-full max-w-[420px] pm-card p-6 sm:p-8">

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 pm-inner border border-[var(--hairline)] flex items-center justify-center text-[var(--text)] mb-3.5">
            <Car className="w-7 h-7 text-[var(--text)]" aria-hidden="true" />
          </div>

          <div className="flex items-center gap-2">
            <h1 className="type-page-title text-[var(--text)]">
              ParkMitra
            </h1>
            <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--input)] text-[var(--text-muted)] px-2.5 py-0.5 rounded-full font-semibold border border-[var(--hairline)]">
              ADMIN CONSOLE
            </span>
          </div>

          <p className="type-page-subtitle text-[var(--text-muted)] mt-1.5 max-w-xs">
            Centralized operations &amp; financial management command center
          </p>
          <div className="mt-3 px-3.5 py-1.5 rounded-full bg-[var(--input)] border border-[var(--hairline)] type-meta text-[var(--text-muted)] font-medium">
            {isDirectGoogleMode
              ? 'Sign in with your existing ParkMitra admin account'
              : 'Sign in with your existing ParkMitra user account'}
          </div>
        </div>

        {/* Error message */}
        {(error || isFetchingOAuthError) && (
          <div
            role="alert"
            className="mb-5 p-3 pm-alert-bad type-meta flex items-start gap-2"
          >
            {isFetchingOAuthError ? (
              <>
                <Loader2 className="w-4 h-4 shrink-0 mt-0.5 animate-spin" aria-hidden="true" />
                <span>Checking sign-in status...</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </>
            )}
          </div>
        )}

        {/* Misconfigured empty provider state (real mode only) */}
        {noProvidersConfigured && (
          <div
            role="alert"
            className="p-3 pm-alert-bad type-meta flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              No sign-in methods are currently enabled. Please contact your system administrator.
            </span>
          </div>
        )}

        {/* Dynamic Social OAuth Providers */}
        {showSocialSection && (
          <div className="space-y-3">
            {enabledSocialProviders.map((provider) => {
              const config = AUTH_CONFIG[provider];
              const Icon = SOCIAL_PROVIDER_ICONS[provider];
              const isRedirecting = redirectingProvider === provider;

              return (
                <div key={provider} className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => handleOAuthLogin(provider)}
                    disabled={isBusy}
                    className="pm-btn-secondary w-full hover:bg-[var(--input)] transition-colors"
                  >
                    {isRedirecting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Redirecting to {provider === 'google' ? 'Google' : config.label}...</span>
                      </>
                    ) : (
                      <>
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{config.label}</span>
                      </>
                    )}
                  </button>

                  {provider === 'google' && (
                    <p className="type-meta text-[var(--text-muted)] text-center leading-relaxed px-1">
                      Use the Google account associated with your registered ParkMitra admin account.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Divider when both social and email authentication are enabled */}
        {showMixedDivider && (
          <div className="flex items-center gap-3 my-5" role="separator">
            <div className="h-px flex-1 bg-[var(--hairline)]" />
            <span className="type-meta uppercase tracking-wider text-[var(--text-subtle)]">
              or
            </span>
            <div className="h-px flex-1 bg-[var(--hairline)]" />
          </div>
        )}

        {/* Email / Password Login Form (preserved for mock/demo mode and future activation via AUTH_CONFIG) */}
        {showEmailForm && (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label
                htmlFor={emailId}
                className="block type-meta font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
              >
                ParkMitra Email
              </label>

              <div className="relative">
                <Mail
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
                  aria-hidden="true"
                />

                <input
                  id={emailId}
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@parkmitra.in"
                  className="pm-input pl-10 pr-3.5"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor={passwordId}
                className="block type-meta font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5"
              >
                Password
              </label>

              <div className="relative">
                <Lock
                  className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
                  aria-hidden="true"
                />

                <input
                  id={passwordId}
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder=""
                  className="pm-input pl-10 !pr-12"
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="w-11 h-11 flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent)]"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="pm-btn-primary w-full mt-2"
            >
              {isLoading ? (
                <span className="inline-block w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In to Console</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
