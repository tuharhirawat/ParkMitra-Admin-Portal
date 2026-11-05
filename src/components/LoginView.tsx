import React, { useState } from 'react';
import { Car, Lock, Mail, ArrowRight, AlertCircle, Sparkles, KeyRound, ShieldCheck, UserX, RotateCcw } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const LoginView: React.FC = () => {
  const { login, bootstrapStatus, resetBootstrapState } = useAdmin();
  const [email, setEmail] = useState('admin@parkmitra.in');
  const [password, setPassword] = useState('••••••••••••');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/auth/login
   * Request: { email: string, password?: string }
   * Response: { admin: AdminUser }
   * Cookie: Sets HttpOnly cookie "access_token"
   * Access Model: Only existing ParkMitra users can sign in using ParkMitra credentials.
   */
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your ParkMitra user email address.');
      return;
    }
    setError(null);
    setIsLoading(true);

    try {
      await login({ email: email.trim(), password });
    } catch (err: any) {
      setError(err?.message || 'Login failed. Only existing ParkMitra users can sign in.');
    } finally {
      setIsLoading(false);
    }
  };

  const quickLogin = async (demoEmail: string) => {
    setEmail(demoEmail);
    setError(null);
    setIsLoading(true);
    try {
      await login({ email: demoEmail, password: 'DemoPassword2026!' });
    } catch (err: any) {
      setError(err?.message || 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)] transition-colors select-none">
      <div className="relative w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 shadow-2xl">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)] mb-3 shadow-xs">
            <Car className="w-7 h-7 text-[var(--text)]" />
          </div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--text)] font-sans">
              ParkMitra
            </h1>
            <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
              ADMIN CONSOLE
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 max-w-xs leading-relaxed">
            Centralized operations & financial management command center
          </p>
          <div className="mt-2.5 px-3 py-1 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text-subtle)] font-medium">
            Sign in with your existing ParkMitra user account
          </div>
        </div>

        {/* Error message */}
        {error && (
          <div className="mb-5 p-3 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              ParkMitra Email or Mobile
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
              <input
                type="text"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@parkmitra.in or +91 98765..."
                className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)] focus:ring-1 focus:ring-[var(--focus-ring)] transition-colors"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Password
              </label>
              <span className="text-[11px] text-[var(--text-subtle)] font-mono">
                Mock: Any Password
              </span>
            </div>
            <div className="relative">
              <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)] focus:ring-1 focus:ring-[var(--focus-ring)] transition-colors"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full h-11 mt-2 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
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

        {/* Divider */}
        <div className="my-5 flex items-center gap-3">
          <div className="flex-1 h-px bg-[var(--border)]" />
          <span className="text-[11px] font-mono text-[var(--text-subtle)] uppercase">
            Quick Persona Login
          </span>
          <div className="flex-1 h-px bg-[var(--border)]" />
        </div>

        {/* Quick Role Sign-in buttons */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <button
            type="button"
            onClick={() => quickLogin('admin@parkmitra.in')}
            className="p-2.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-left transition-colors cursor-pointer"
          >
            <div className="font-semibold text-[var(--text)] flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[var(--accent-text)]" />
              Super Admin
            </div>
            <div className="text-[10px] text-[var(--text-subtle)] truncate">Kunal Verma (Full)</div>
          </button>

          <button
            type="button"
            onClick={() => quickLogin('rohit.ops@parkmitra.in')}
            className="p-2.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-left transition-colors cursor-pointer"
          >
            <div className="font-semibold text-[var(--text)] flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-[var(--status-info)]" />
              Operations Lead
            </div>
            <div className="text-[10px] text-[var(--text-subtle)] truncate">Rohit K. (Bookings)</div>
          </button>

          <button
            type="button"
            onClick={() => quickLogin('ananya.finance@parkmitra.in')}
            className="p-2.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-left transition-colors cursor-pointer"
          >
            <div className="font-semibold text-[var(--text)] flex items-center gap-1">
              <KeyRound className="w-3 h-3 text-[var(--status-success)]" />
              Finance Lead
            </div>
            <div className="text-[10px] text-[var(--text-subtle)] truncate">Ananya Sen (Revenue)</div>
          </button>

          <button
            type="button"
            onClick={() => quickLogin('aarav.patel@gmail.com')}
            className="p-2.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-left transition-colors cursor-pointer"
            title="Standard user with no admin role (tests 403 unauthorized page)"
          >
            <div className="font-semibold text-[var(--text)] flex items-center gap-1">
              <UserX className="w-3 h-3 text-[var(--status-warning)]" />
              Regular User
            </div>
            <div className="text-[10px] text-[var(--text-subtle)] truncate">Aarav Patel (No Admin)</div>
          </button>
        </div>

        {/* Bootstrap State Simulation Button */}
        <div className="mt-4 pt-3 border-t border-[var(--border)] flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
          <span>Bootstrap: {bootstrapStatus?.superAdminExists ? 'Claimed' : 'Unclaimed'}</span>
          <button
            type="button"
            onClick={resetBootstrapState}
            className="flex items-center gap-1 text-[var(--text-muted)] hover:text-[var(--text)] transition-colors cursor-pointer"
            title="Toggle between claimed and unclaimed Super Admin state for testing"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{bootstrapStatus?.superAdminExists ? 'Simulate Unclaimed' : 'Restore Seeded'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
