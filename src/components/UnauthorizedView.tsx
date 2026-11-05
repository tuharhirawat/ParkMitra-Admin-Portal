import React from 'react';
import { ShieldAlert, LogOut, ArrowLeft, Mail } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const UnauthorizedView: React.FC = () => {
  const { currentUser, logout, bootstrapStatus } = useAdmin();

  return (
    <div className="min-h-[100dvh] w-full flex items-center justify-center p-4 bg-[var(--bg)] text-[var(--text)] transition-colors select-none">
      <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 sm:p-8 shadow-2xl text-center space-y-6">
        {/* Shield Icon */}
        <div className="w-16 h-16 rounded-2xl bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] flex items-center justify-center text-[var(--status-danger)] mx-auto shadow-xs">
          <ShieldAlert className="w-8 h-8" />
        </div>

        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] px-2.5 py-0.5 rounded font-semibold border border-[var(--border-strong)]">
            ACCESS RESTRICTED
          </span>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text)] mt-2">
            You don't have access to the admin portal
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
            Your ParkMitra account is authenticated, but you do not hold an active administrative role in the operations roster.
          </p>
        </div>

        {/* User Card */}
        <div className="p-3.5 bg-[var(--surface-2)] rounded-xl border border-[var(--border)] text-left text-xs space-y-1">
          <div className="text-[10px] uppercase font-semibold text-[var(--text-subtle)]">
            Authenticated Profile
          </div>
          <div className="font-semibold text-[var(--text)] text-sm">{currentUser?.name}</div>
          <div className="font-mono text-[11px] text-[var(--text-muted)]">{currentUser?.email}</div>
          <div className="text-[11px] text-[var(--text-subtle)] pt-1">
            Status: <span className="font-semibold text-[var(--status-success)]">Active User</span> (No Admin Role Assigned)
          </div>
        </div>

        {/* Info */}
        <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text-muted)] text-left space-y-1">
          <div className="font-semibold text-[var(--text)] flex items-center gap-1.5">
            <Mail className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            <span>Need Operator Access?</span>
          </div>
          <p>
            Contact your Super Admin ({bootstrapStatus?.superAdminEmail || 'admin@parkmitra.in'}) to request an invitation as Operations Lead, Field Officer, or Finance associate.
          </p>
        </div>

        {/* Logout action */}
        <button
          onClick={logout}
          className="w-full h-11 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out of ParkMitra</span>
        </button>
      </div>
    </div>
  );
};
