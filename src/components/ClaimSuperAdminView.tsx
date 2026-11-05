import React, { useState } from 'react';
import { ShieldCheck, Lock, KeyRound, AlertCircle, ArrowRight, LogOut, CheckCircle2 } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ConfirmDialog } from './ConfirmDialog';

export const ClaimSuperAdminView: React.FC = () => {
  const { currentUser, claimSuperAdmin, logout, bootstrapStatus } = useAdmin();
  const [setupCode, setSetupCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  // If already claimed by another session or check
  if (bootstrapStatus && bootstrapStatus.superAdminExists) {
    return (
      <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)] transition-colors select-none">
        <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text-muted)] mx-auto">
            <Lock className="w-7 h-7 text-[var(--text)]" />
          </div>
          <div>
            <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
              SETUP COMPLETED
            </span>
            <h2 className="text-xl font-bold text-[var(--text)] mt-2">Already Assigned</h2>
            <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
              Super Admin root role has already been claimed for this platform ({bootstrapStatus.superAdminEmail}). A second claim is strictly prohibited.
            </p>
          </div>
          <button
            onClick={logout}
            className="w-full h-11 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out & Switch Account</span>
          </button>
        </div>
      </div>
    );
  }

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!setupCode.trim()) {
      setError('Please enter the one-time root setup code.');
      return;
    }
    setError(null);
    setShowConfirmModal(true);
  };

  const executeClaim = async () => {
    setShowConfirmModal(false);
    setIsLoading(true);
    try {
      await claimSuperAdmin(setupCode.trim());
      setIsSuccess(true);
    } catch (err: any) {
      setError(err?.message || 'Failed to claim Super Admin. Check your setup code.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)] transition-colors select-none">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 shadow-2xl space-y-6">
        {/* Header */}
        <div className="flex flex-col items-center text-center">
          <div className="w-14 h-14 rounded-2xl bg-[var(--surface-2)] border border-[var(--border-strong)] flex items-center justify-center text-[var(--text)] mb-3 shadow-xs">
            <ShieldCheck className="w-7 h-7 text-[var(--text)]" />
          </div>
          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2 py-0.5 rounded font-semibold border border-[var(--border-strong)] mb-1.5">
            INITIAL PLATFORM BOOTSTRAP
          </span>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">
            Set Up Super Admin
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-1 max-w-xs leading-relaxed">
            No Super Admin is currently initialized. As the first logged-in operator, you can claim permanent root authority for this instance.
          </p>
        </div>

        {/* Current Operator Badge */}
        <div className="p-3 bg-[var(--surface-2)] rounded-lg border border-[var(--border)] text-xs flex items-center justify-between">
          <div className="min-w-0">
            <span className="text-[10px] text-[var(--text-subtle)] uppercase block font-semibold">
              Logged in User
            </span>
            <div className="font-semibold text-[var(--text)] truncate">{currentUser?.name}</div>
            <div className="text-[11px] text-[var(--text-muted)] font-mono truncate">{currentUser?.email}</div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] font-medium underline cursor-pointer shrink-0 ml-2"
          >
            Switch
          </button>
        </div>

        {/* Success Banner */}
        {isSuccess ? (
          <div className="p-4 rounded-xl bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] text-xs flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <div>
              <div className="font-semibold">Super Admin Initialized!</div>
              <div className="text-[11px] opacity-90 mt-0.5">Redirecting to operations console...</div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleOpenConfirm} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  One-Time Setup Code
                </label>
                <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                  Env: VITE_MOCK_SETUP_CODE
                </span>
              </div>
              <div className="relative">
                <KeyRound className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                <input
                  type="text"
                  required
                  value={setupCode}
                  onChange={(e) => setSetupCode(e.target.value)}
                  placeholder="e.g. PARKMITRA-ROOT-2026"
                  className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-sm font-mono text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)] focus:ring-1 focus:ring-[var(--focus-ring)] transition-colors"
                />
              </div>
              <p className="text-[11px] text-[var(--text-subtle)] mt-1.5 flex items-center justify-between">
                <span>Default mock code:</span>
                <button
                  type="button"
                  onClick={() => setSetupCode('PARKMITRA-ROOT-2026')}
                  className="font-mono text-[var(--accent-text)] underline cursor-pointer"
                >
                  PARKMITRA-ROOT-2026
                </button>
              </p>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={isLoading}
                className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <span className="inline-block w-4 h-4 border-2 border-current/30 border-t-current rounded-full animate-spin" />
                ) : (
                  <>
                    <span>Claim Super Admin Role</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        <div className="text-center text-[10px] text-[var(--text-subtle)] pt-1 border-t border-[var(--border)]">
          Permanent Role · Once assigned, the Super Admin cannot be changed, removed, or transferred.
        </div>
      </div>

      <ConfirmDialog
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        onConfirm={executeClaim}
        title="Confirm Super Admin Root Assignment"
        description={`You are claiming the permanent root administrator authority for ${currentUser?.name || 'this account'} (${currentUser?.email}). This action can never be repeated or revoked.`}
        confirmLabel="Initialize Super Admin"
        variant="primary"
        requiresConfirmText="CONFIRM"
        isLoading={isLoading}
      />
    </div>
  );
};
