import React, { useEffect, useId, useState } from 'react';
import { Car, Lock, Mail, ArrowRight, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { consumeAuthRedirectMessage, getErrorMessage } from '../services/apiClient';

export const LoginView: React.FC = () => {
  const { login } = useAdmin();

  const emailId = useId();
  const passwordId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    const redirectMessage = consumeAuthRedirectMessage();
    if (redirectMessage) {
      setError(redirectMessage);
    }
  }, []);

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

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
      <div className="relative w-full max-w-[420px] pm-card p-6 sm:p-8">

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 pm-inner border border-[var(--hairline)] flex items-center justify-center text-[var(--text)] mb-3.5">
            <Car className="w-7 h-7 text-[var(--text)]" />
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
            Sign in with your existing ParkMitra user account
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-5 p-3 pm-alert-bad type-meta flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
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
            disabled={isLoading}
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
      </div>
    </div>
  );
};
