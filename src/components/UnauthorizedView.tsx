import React, { useEffect } from 'react';
import { ShieldAlert, LogOut, Mail, ArrowLeft } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { AdminTab } from '../types';
import { TAB_TITLES } from '../utils/routes';

interface UnauthorizedViewProps {
  unauthorizedTab?: AdminTab | null;
}

export const UnauthorizedView: React.FC<UnauthorizedViewProps> = ({ unauthorizedTab }) => {
  const { currentUser, logout, setActiveTab } = useAdmin();

  useEffect(() => {
    document.title = 'Access Restricted | ParkMitra Central HQ';
  }, []);

  const formatRole = (role?: string | null) => {
    if (!role) return 'None Assigned';
    switch (role) {
      case 'super_admin':
        return 'Super Admin';
      case 'operations':
        return 'Operations Lead';
      case 'field_officer':
        return 'Field Officer';
      case 'finance':
        return 'Finance Manager';
      default:
        return role;
    }
  };

  const isRoleRestricted = Boolean(unauthorizedTab && currentUser?.role);
  const sectionTitle = unauthorizedTab ? (TAB_TITLES[unauthorizedTab] || unauthorizedTab) : '';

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
            {isRoleRestricted ? "You don't have access to this page" : "You don't have access to the admin portal"}
          </h1>
          <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed">
            {isRoleRestricted
              ? `Your administrative role (${formatRole(currentUser?.role)}) does not have permission to view the ${sectionTitle} section.`
              : 'Your ParkMitra account is authenticated, but you do not hold an active administrative role in the operations roster.'}
          </p>
        </div>

        {/* User Card */}
        <div className="p-3.5 bg-[var(--surface-2)] rounded-xl border border-[var(--border)] text-left text-xs space-y-1">
          <div className="text-[10px] uppercase font-semibold text-[var(--text-subtle)]">
            Authenticated Profile
          </div>
          <div className="font-semibold text-[var(--text)] text-sm">{currentUser?.fullName || currentUser?.name}</div>
          <div className="font-mono text-[11px] text-[var(--text-muted)]">{currentUser?.email}</div>
          <div className="text-[11px] text-[var(--text-subtle)] pt-1">
            Status:{' '}
            <span className="font-semibold text-[var(--status-success)]">
              {isRoleRestricted ? `Active Admin (${formatRole(currentUser?.role)})` : 'Active User'}
            </span>{' '}
            {!isRoleRestricted && '(No Admin Role Assigned)'}
          </div>
        </div>

        {/* Info card (for role null user) */}
        {!isRoleRestricted && (
          <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text-muted)] text-left space-y-1">
            <div className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Mail className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
              <span>Need Operator Access?</span>
            </div>
            <p>
              Contact your Super Admin (admin@parkmitra.in) to request an invitation as Operations Lead, Field Officer, or Finance associate.
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-2">
          {isRoleRestricted && (
            <button
              onClick={() => setActiveTab('overview')}
              className="w-full h-11 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-xs font-semibold text-[var(--on-accent)] flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Operations Overview</span>
            </button>
          )}

          <button
            onClick={logout}
            className={`w-full h-11 rounded-lg border border-[var(--border)] text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs ${
              isRoleRestricted
                ? 'bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text-muted)]'
                : 'bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)]'
            }`}
          >
            <LogOut className="w-4 h-4" />
            <span>Sign Out of ParkMitra</span>
          </button>
        </div>
      </div>
    </div>
  );
};
