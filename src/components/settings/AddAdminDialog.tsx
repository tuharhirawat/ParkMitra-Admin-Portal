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
import { Avatar } from '../common/Avatar';
import { StatusIndicator } from '../common/StatusIndicator';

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
        className="fixed inset-0 z-50 flex items-center justify-center p-4 max-sm:items-end max-sm:p-0 pm-overlay"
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
          className="relative w-full max-w-lg pm-dialog max-sm:rounded-b-none max-sm:rounded-t-3xl max-sm:max-h-[90dvh] p-5 sm:p-6 space-y-4 overflow-y-auto"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[var(--hairline)]">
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
              className="pm-btn-ghost-pill !min-w-[44px] !w-11 !h-11 !px-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {submitError && (
            <div
              role="alert"
              className="p-3 pm-alert-bad text-xs flex items-center gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          <form onSubmit={handleOpenConfirm} className="space-y-4 text-xs">
            {/* Search Existing Users */}
            <div className="space-y-1.5">
              <label htmlFor={searchId} className="type-label text-[var(--text)] block">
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
                  className="pm-input !pl-9 !pr-3"
                />
              </div>

              {trimmedLen > 0 && trimmedLen < 3 && (
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Type {3 - trimmedLen} more character{3 - trimmedLen === 1 ? '' : 's'} to search...
                </p>
              )}

              {debouncedSearch.length >= 3 && (
                <div className="max-h-52 overflow-y-auto rounded-[18px] border border-[var(--hairline)] bg-[var(--input)] divide-y divide-[var(--hairline)]">
                  {usersQuery.isLoading ? (
                    <div className="p-3 text-center text-[var(--text-muted)]">
                      Searching users...
                    </div>
                  ) : usersQuery.isError ? (
                    <div className="p-3 text-center text-[var(--bad)]">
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
                          className={`w-full p-3 text-left flex items-center justify-between gap-2.5 transition-colors min-h-[44px] ${
                            isDisabled
                              ? 'opacity-55 cursor-not-allowed bg-[var(--surface-2)]'
                              : isSelected
                              ? 'bg-[var(--tint-1)] text-[var(--on-tint-1)] cursor-pointer'
                              : 'hover:bg-[var(--surface-2)] cursor-pointer'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <Avatar id={u.id} name={u.name} size="sm" />
                            <div className="min-w-0">
                              <div className={`flex items-center gap-1.5 flex-wrap font-semibold ${isSelected ? 'text-[var(--on-tint-1)]' : 'text-[var(--text)]'}`}>
                                <span>{u.name}</span>
                                {isBlocked && (
                                  <StatusIndicator label="Blocked" tone="bad" className="!text-[11px]" />
                                )}
                                {isAlreadyAdmin && (
                                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-[var(--track)] text-[var(--text)]">
                                    Already admin
                                  </span>
                                )}
                              </div>
                              <div className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-[var(--on-tint-muted)]' : 'text-[var(--text-muted)]'}`}>
                                {masked} · {u.email}
                              </div>
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-4 h-4 text-[var(--on-tint-1)] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {selectedUser && (
              <div className="p-3.5 pm-inner space-y-0.5">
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
              <label htmlFor={roleId} className="type-label text-[var(--text)] block">
                Role
              </label>
              <select
                id={roleId}
                value={selectedRole}
                onChange={(e) => setSelectedRole(e.target.value)}
                className="pm-select cursor-pointer"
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

            <div className="flex justify-end gap-2 pt-2 border-t border-[var(--hairline)]">
              <button
                type="button"
                onClick={onClose}
                disabled={updateTeamRole.isPending}
                className="pm-btn-ghost-pill"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!selectedUser || updateTeamRole.isPending}
                className="pm-btn-primary"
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
