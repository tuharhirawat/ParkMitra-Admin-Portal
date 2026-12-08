import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertCircle, Check, Search, UserPlus, X } from 'lucide-react';
import {
  useSearchUsersForAdmin,
  useUpdateAdminTeamRole,
} from '../../hooks/useAdminSettings';
import { AdminDirectoryUser } from '../../types';
import {
  formatSettingsErrorMessage,
  getRoleDescription,
  getRoleLabel,
} from '../../utils/settings';
import { maskMobileNumber } from '../../utils/spots';
import { ConfirmDialog } from '../ConfirmDialog';

interface AddAdminDialogProps {
  isOpen: boolean;
  onClose: () => void;
  assignableRoles: string[];
  existingTeamUserIds: Set<string>;
  onToast: (message: string) => void;
}

export const AddAdminDialog: React.FC<AddAdminDialogProps> = ({
  isOpen,
  onClose,
  assignableRoles,
  existingTeamUserIds,
  onToast,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState<AdminDirectoryUser | null>(null);
  const [selectedRole, setSelectedRole] = useState<string>(
    assignableRoles[0] || 'operations'
  );
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const updateTeamRole = useUpdateAdminTeamRole();
  const dialogRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const prevFocusedRef = useRef<HTMLElement | null>(null);

  const titleId = useId();
  const searchId = useId();
  const roleId = useId();

  useEffect(() => {
    if (isOpen) {
      prevFocusedRef.current = document.activeElement as HTMLElement;
      setSearchInput('');
      setDebouncedSearch('');
      setSelectedUser(null);
      setSelectedRole(assignableRoles[0] || 'operations');
      setSubmitError(null);
      setConfirmOpen(false);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else if (prevFocusedRef.current) {
      prevFocusedRef.current.focus();
    }
  }, [isOpen, assignableRoles]);

  // 300ms debounce after 3 characters
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Esc + Focus trap while confirm dialog is not open
  useEffect(() => {
    if (!isOpen || confirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !updateTeamRole.isPending) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmOpen, updateTeamRole.isPending, onClose]);

  const usersQuery = useSearchUsersForAdmin(debouncedSearch, {
    enabled: isOpen && debouncedSearch.length >= 3,
  });

  if (!isOpen) return null;

  const trimmedLen = searchInput.trim().length;
  const searchResults = usersQuery.data?.data || [];

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) {
      setSubmitError('Please search and select a ParkMitra user.');
      return;
    }
    if (selectedUser.status === 'blocked') {
      setSubmitError("Blocked users can't be made admins");
      return;
    }
    setSubmitError(null);
    setConfirmOpen(true);
  };

  const handleConfirmAdd = async () => {
    if (!selectedUser) return;
    setSubmitError(null);
    try {
      await updateTeamRole.mutateAsync({
        userId: selectedUser.id,
        role: selectedRole,
      });
      onToast(
        `${selectedUser.name} added to admin team as ${getRoleLabel(selectedRole)}.`
      );
      setConfirmOpen(false);
      onClose();
    } catch (err) {
      setSubmitError(
        formatSettingsErrorMessage(err, 'Failed to add administrator.')
      );
      setConfirmOpen(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 max-sm:items-end max-sm:p-0 bg-black/60 backdrop-blur-xs"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !updateTeamRole.isPending) {
            onClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="relative w-full max-w-lg glass-popover border rounded-2xl max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:max-h-[90dvh] p-5 sm:p-6 space-y-4 overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[var(--text-subtle)]" aria-hidden="true" />
              <h3 id={titleId} className="type-card-title text-[var(--text)]">
                Add admin
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={updateTeamRole.isPending}
              aria-label="Close Add admin dialog"
              className="w-11 h-11 flex items-center justify-center rounded-xl text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--glass-bg-subtle)] cursor-pointer"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleOpenConfirm} className="space-y-4 text-xs">
            {/* Search Existing Users */}
            <div className="space-y-1.5">
              <label htmlFor={searchId} className="font-semibold text-[var(--text)] block">
                Search ParkMitra user
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  ref={searchInputRef}
                  id={searchId}
                  type="text"
                  value={searchInput}
                  onChange={(e) => {
                    setSearchInput(e.target.value);
                    if (selectedUser) setSelectedUser(null);
                  }}
                  placeholder="Type at least 3 characters (name, email, mobile)..."
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] focus:bg-[var(--surface)] text-sm text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)] transition-colors"
                />
              </div>

              {trimmedLen > 0 && trimmedLen < 3 && (
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Type {3 - trimmedLen} more character{3 - trimmedLen === 1 ? '' : 's'} to search...
                </p>
              )}

              {debouncedSearch.length >= 3 && (
                <div className="max-h-52 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--glass-bg-subtle)] divide-y divide-[var(--border)]">
                  {usersQuery.isLoading ? (
                    <div className="p-3 text-center text-[var(--text-muted)]">
                      Searching users...
                    </div>
                  ) : usersQuery.isError ? (
                    <div className="p-3 text-center text-[var(--status-danger)]">
                      {formatSettingsErrorMessage(
                        usersQuery.error,
                        'Failed to search users.'
                      )}
                    </div>
                  ) : searchResults.length === 0 ? (
                    <div className="p-3 text-center text-[var(--text-muted)]">
                      No matching users found for &quot;{debouncedSearch}&quot;
                    </div>
                  ) : (
                    searchResults.map((u) => {
                      const isBlocked = u.status === 'blocked';
                      const isAlreadyAdmin = existingTeamUserIds.has(u.id);
                      const isDisabled = isBlocked || isAlreadyAdmin;
                      const isSelected = selectedUser?.id === u.id;
                      const masked = u.mobile ? maskMobileNumber(u.mobile) : 'No mobile';

                      return (
                        <button
                          key={u.id}
                          type="button"
                          disabled={isDisabled}
                          onClick={() => {
                            if (!isDisabled) setSelectedUser(u);
                          }}
                          className={`w-full p-3 text-left flex items-center justify-between gap-2 transition-colors min-h-[44px] ${
                            isDisabled
                              ? 'opacity-55 cursor-not-allowed bg-[var(--surface)]'
                              : isSelected
                              ? 'bg-[var(--accent-subtle)] cursor-pointer'
                              : 'hover:bg-[var(--surface)] cursor-pointer'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap font-semibold text-[var(--text)]">
                              <span>{u.name}</span>
                              {isBlocked && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]">
                                  Blocked
                                </span>
                              )}
                              {isAlreadyAdmin && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                  Already admin
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                              {masked} · {u.email}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-[var(--accent-text)] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {selectedUser && (
              <div className="p-3 rounded-xl glass-subtle border border-[var(--border-strong)] space-y-0.5">
                <div className="text-[11px] font-semibold text-[var(--text-subtle)]">
                  Selected user
                </div>
                <div className="font-semibold text-[var(--text)] text-sm">
                  {selectedUser.name}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] font-mono">
                  {selectedUser.mobile ? maskMobileNumber(selectedUser.mobile) : 'No mobile'} ·{' '}
                  {selectedUser.email}
                </div>
              </div>
            )}

            {/* Choose Role */}
            <div className="space-y-1.5">
              <label htmlFor={roleId} className="font-semibold text-[var(--text)] block">
                Role
              </label>
              <select
                id={roleId}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="w-full min-h-[44px] px-3 rounded-xl bg-[var(--glass-bg-subtle)] border border-[var(--border)] text-sm text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)] cursor-pointer"
              >
                {assignableRoles.map((role) => (
                  <option key={role} value={role}>
                    {getRoleLabel(role)}
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                {getRoleDescription(selectedRole)}
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={onClose}
                disabled={updateTeamRole.isPending}
                className="min-h-[44px] px-4 py-2 rounded-full glass-subtle border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] font-semibold text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedUser || updateTeamRole.isPending}
                className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <UserPlus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Add admin</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => {
          if (!updateTeamRole.isPending) setConfirmOpen(false);
        }}
        onConfirm={handleConfirmAdd}
        title="Grant admin access?"
        consequence={
          selectedUser
            ? `${selectedUser.name} will immediately gain ${getRoleLabel(
                selectedRole
              )} access to the ParkMitra Admin Portal.`
            : ''
        }
        confirmText="Grant access"
        variant="primary"
        isLoading={updateTeamRole.isPending}
        summaryRows={
          selectedUser
            ? [
                { label: 'User', value: selectedUser.name },
                { label: 'Email', value: selectedUser.email },
                { label: 'Assigned role', value: getRoleLabel(selectedRole) },
              ]
            : undefined
        }
      />
    </>
  );
};
