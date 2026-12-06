import React, { useState } from 'react';
import { Car, Lock, Mail, ArrowRight, AlertCircle } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const LoginView: React.FC = () => {
  const { login } = useAdmin();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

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
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
        'Login failed. Please check your email and password.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-transparent text-[var(--text)] transition-colors select-none">
      <div className="relative w-full max-w-md liquid-glass border rounded-3xl p-6 sm:p-8 shadow-2xl">

        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl liquid-glass-subtle border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)] mb-3.5">
            <Car className="w-7 h-7 text-[var(--text)]" />
          </div>

          <div className="flex items-center gap-2">
            <h1 className="type-page-title text-[var(--text)]">
              ParkMitra
            </h1>
            <span className="text-[10px] font-mono uppercase tracking-wider liquid-glass-subtle text-[var(--text-muted)] px-2.5 py-0.5 rounded-full font-semibold border border-[var(--border-strong)]">
              ADMIN CONSOLE
            </span>
          </div>

          <p className="type-page-subtitle text-[var(--text-muted)] mt-1.5 max-w-xs">
            Centralized operations &amp; financial management command center
          </p>
          <div className="mt-3 px-3.5 py-1.5 rounded-full liquid-glass-subtle border type-meta text-[var(--text-subtle)] font-medium">
            Sign in with your existing ParkMitra user account
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-5 p-3 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] type-meta flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block type-meta font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              ParkMitra Email
            </label>

            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />

              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@parkmitra.in"
                className="w-full h-11 pl-10 pr-3.5 rounded-xl liquid-glass-subtle border type-body text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:bg-[var(--surface)] focus:border-[var(--focus-ring)] focus:ring-1 focus:ring-[var(--focus-ring)] transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block type-meta font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              Password
            </label>

            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />

              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder=""
                className="w-full h-11 pl-10 pr-3.5 rounded-xl liquid-glass-subtle border type-body text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:bg-[var(--surface)] focus:border-[var(--focus-ring)] focus:ring-1 focus:ring-[var(--focus-ring)] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 mt-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] type-body font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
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
