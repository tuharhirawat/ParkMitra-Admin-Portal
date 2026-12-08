import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Info,
  Lock,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useAdmin } from '../../context/AdminContext';
import {
  useAdminTeam,
  useRemoveAdminTeamMember,
  useUpdateAdminTeamRole,
} from '../../hooks/useAdminSettings';
import { AdminTeamMember } from '../../types';
import {
  canMutateSettingsTeam,
  formatSettingsErrorMessage,
  formatSettingsIstDate,
  getRoleLabel,
} from '../../utils/settings';
import { ConfirmDialog } from '../ConfirmDialog';
import { ErrorState } from '../common/ErrorState';
import { Skeleton } from '../common/Skeletons';
import { AddAdminDialog } from './AddAdminDialog';

interface TeamTabProps {
  onToast: (message: string) => void;
}

const ROLE_CAPABILITIES_ROWS: { role: string; description: string }[] = [
  {
    role: 'Super Admin',
    description: 'everything, the Design System, and team management.',
  },
  {
    role: 'Admin',
    description: 'all operational screens, banners and settings except team changes.',
  },
  {
    role: 'Operations',
    description:
      'Overview (live and verification), bookings, parking spaces (view, disable/enable, checklist), users, banners.',
  },
  {
    role: 'Field Officer',
    description:
      'Overview (verification), parking spaces (verify, approve, reject, disable/enable).',
  },
  {
    role: 'Finance',
    description: 'Overview (revenue), pricing and company settings.',
  },
  {
    role: 'Moderator and Support',
    description: 'the Overview only',
  },
];

const DEFAULT_ASSIGNABLE_ROLES = [
  'admin',
  'operations',
  'fieldofficer',
  'finance',
  'moderator',
  'support',
];

export const TeamTab: React.FC<TeamTabProps> = ({ onToast }) => {
  const { currentUser } = useAdmin();
  const [page, setPage] = useState(1);
  const teamQuery = useAdminTeam(page);
  const updateRole = useUpdateAdminTeamRole();
  const removeMember = useRemoveAdminTeamMember();

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingRoleChange, setPendingRoleChange] = useState<{
    member: AdminTeamMember;
    newRole: string;
  } | null>(null);
  const [memberToRemove, setMemberToRemove] = useState<AdminTeamMember | null>(
    null
  );

  const isSuperAdminViewer = canMutateSettingsTeam(currentUser?.role);
  const currentUserId = currentUser?.userId || currentUser?.id || '';

  const assignableRoles = useMemo(() => {
    const list = teamQuery.data?.assignableRoles;
    return list && list.length > 0 ? list : DEFAULT_ASSIGNABLE_ROLES;
  }, [teamQuery.data?.assignableRoles]);

  const existingTeamIds = useMemo(() => {
    const set = new Set<string>();
    (teamQuery.data?.data || []).forEach((m) => set.add(m.userId));
    return set;
  }, [teamQuery.data?.data]);

  const handleConfirmRoleChange = async () => {
    if (!pendingRoleChange) return;
    setActionError(null);
    try {
      await updateRole.mutateAsync({
        userId: pendingRoleChange.member.userId,
        role: pendingRoleChange.newRole,
      });
      onToast(
        `${pendingRoleChange.member.name}'s role updated to ${getRoleLabel(
          pendingRoleChange.newRole
        )}.`
      );
      setPendingRoleChange(null);
    } catch (err) {
      setActionError(
        formatSettingsErrorMessage(err, 'Failed to update team member role.')
      );
      setPendingRoleChange(null);
    }
  };

  const handleConfirmRemove = async () => {
    if (!memberToRemove) return;
    setActionError(null);
    try {
      await removeMember.mutateAsync(memberToRemove.userId);
      onToast(`Admin access removed for ${memberToRemove.name}.`);
      setMemberToRemove(null);
    } catch (err) {
      setActionError(
        formatSettingsErrorMessage(err, 'Failed to remove admin access.')
      );
      setMemberToRemove(null);
    }
  };

  const getRoleChipClasses = (role: string) => {
    switch (role.toLowerCase()) {
      case 'superadmin':
        return 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]';
      case 'operations':
        return 'bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)]';
      case 'fieldofficer':
        return 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]';
      case 'finance':
        return 'bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--border)]';
      default:
        return 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]';
    }
  };

  if (teamQuery.isPending && !teamQuery.data) {
    return (
      <div className="space-y-4" aria-busy="true" aria-label="Loading administrative team">
        <div className="flex items-center justify-between">
          <div className="space-y-2">
            <Skeleton className="h-5 w-44" />
            <Skeleton className="h-4 w-72 max-w-full" />
          </div>
          <Skeleton className="h-10 w-28 rounded-full" />
        </div>
        <div className="rounded-2xl liquid-glass border divide-y divide-[var(--border)] overflow-hidden">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-5 py-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-36" />
                  <Skeleton className="h-3 w-48" />
                </div>
              </div>
              <Skeleton className="h-9 w-28 rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (teamQuery.isError && !teamQuery.data) {
    return (
      <ErrorState
        title="Unable to Load Administrative Team"
        message={formatSettingsErrorMessage(
          teamQuery.error,
          'Could not load the administrative team roster.'
        )}
        onRetry={() => teamQuery.refetch()}
      />
    );
  }

  const teamPage = teamQuery.data!;
  const members = teamPage.data || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="type-section-title text-[var(--text)]">Administrative team</h2>
          <p className="type-body text-[var(--text-muted)] mt-0.5">
            The Super Admin is assigned in the database and cannot be changed.
          </p>
          {!isSuperAdminViewer && (
            <p className="type-meta text-[var(--text-subtle)] mt-1">
              Only the Super Admin can change the team.
            </p>
          )}
        </div>

        {isSuperAdminViewer && (
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="self-start sm:self-auto min-h-[44px] px-4 py-2.5 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] type-body font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <UserPlus className="w-4 h-4" aria-hidden="true" />
            <span>Add admin</span>
          </button>
        )}
      </div>

      {actionError && (
        <div
          role="alert"
          className="p-3.5 rounded-xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-center gap-2"
        >
          <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Roster */}
      <div className="rounded-2xl liquid-glass border divide-y divide-[var(--border)] overflow-hidden">
        {members.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-[var(--text-muted)]">
            No administrative team members found.
          </div>
        ) : (
          members.map((member) => {
            const isSuperAdminRow = member.role.toLowerCase() === 'superadmin';
            const isOwnRow = Boolean(currentUserId && member.userId === currentUserId);
            const isActiveStatus = member.status === 'active';
            const initial = (member.name || member.email || 'A').charAt(0).toUpperCase();

            return (
              <div
                key={member.userId}
                className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5 hover:bg-[var(--glass-bg-subtle)] transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--text)] font-bold flex items-center justify-center text-sm shrink-0">
                    {initial}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm text-[var(--text)]">
                        {member.name}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${getRoleChipClasses(
                          member.role
                        )}`}
                      >
                        {isSuperAdminRow && (
                          <Lock className="w-3 h-3 text-[var(--accent-text)]" aria-hidden="true" />
                        )}
                        <span>{getRoleLabel(member.role)}</span>
                      </span>

                      {isOwnRow && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--border)]">
                          You
                        </span>
                      )}

                      <span
                        className={`inline-flex items-center gap-1.5 text-[11px] font-medium ${
                          isActiveStatus
                            ? 'text-[var(--status-success)]'
                            : 'text-[var(--status-danger)]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-1.5 h-1.5 rounded-full ${
                            isActiveStatus
                              ? 'bg-[var(--status-success)]'
                              : 'bg-[var(--status-danger)]'
                          }`}
                        />
                        <span>{isActiveStatus ? 'Active' : 'Blocked'}</span>
                      </span>
                    </div>

                    <div className="text-xs text-[var(--text-muted)] font-mono truncate">
                      {member.email}
                      {member.mobile ? ` · ${member.mobile}` : ''}
                    </div>

                    {(member.sinceAt || member.addedByName) && (
                      <div className="text-[11px] text-[var(--text-subtle)]">
                        {member.sinceAt ? `Since ${formatSettingsIstDate(member.sinceAt)}` : ''}
                        {member.sinceAt && member.addedByName ? ' · ' : ''}
                        {member.addedByName ? `Added by ${member.addedByName}` : ''}
                      </div>
                    )}
                  </div>
                </div>

                {/* Actions column */}
                <div className="flex items-center gap-2 self-start lg:self-center shrink-0">
                  {isSuperAdminRow ? (
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-subtle border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--text)] select-none">
                      <Lock className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                      <span>Permanent</span>
                    </div>
                  ) : isOwnRow ? null : isSuperAdminViewer ? (
                    <>
                      <select
                        aria-label={`Role for ${member.name}`}
                        value={
                          pendingRoleChange?.member.userId === member.userId
                            ? pendingRoleChange.newRole
                            : member.role
                        }
                        disabled={updateRole.isPending || removeMember.isPending}
                        onChange={(e) => {
                          const nextRole = e.target.value;
                          if (nextRole && nextRole !== member.role) {
                            setPendingRoleChange({ member, newRole: nextRole });
                          }
                        }}
                        className="min-h-[44px] text-xs bg-[var(--glass-bg-subtle)] border border-[var(--border)] text-[var(--text)] rounded-xl px-3 cursor-pointer font-medium focus:outline-none focus:border-[var(--focus-ring)] disabled:opacity-50"
                      >
                        {assignableRoles.map((r) => (
                          <option key={r} value={r}>
                            {getRoleLabel(r)}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        disabled={updateRole.isPending || removeMember.isPending}
                        onClick={() => setMemberToRemove(member)}
                        aria-label={`Remove access for ${member.name}`}
                        className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[var(--text-muted)] hover:text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Remove access</span>
                      </button>
                    </>
                  ) : null}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Pagination */}
      {teamPage.totalPages > 1 && (
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-[var(--text-muted)] tabular-nums">
            Page {teamPage.page} of {teamPage.totalPages} · {teamPage.total} members
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={teamPage.page <= 1 || teamQuery.isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] px-3.5 py-2 rounded-full liquid-glass-subtle border text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)] flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={teamPage.page >= teamPage.totalPages || teamQuery.isFetching}
              onClick={() => setPage((p) => p + 1)}
              className="min-h-[44px] px-3.5 py-2 rounded-full liquid-glass-subtle border text-xs font-medium text-[var(--text)] hover:border-[var(--border-strong)] flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <span>Next</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* What each role can do */}
      <section
        aria-labelledby="role-capabilities-heading"
        className="p-5 rounded-2xl glass-surface border border-[var(--glass-border)] space-y-3"
      >
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text)]">
          <Info className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
          <h3 id="role-capabilities-heading">What each role can do</h3>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-[var(--text-muted)]">
          {ROLE_CAPABILITIES_ROWS.map((item) => (
            <div
              key={item.role}
              className="p-3.5 rounded-xl glass-subtle border border-[var(--glass-border)] space-y-1"
            >
              <div className="font-semibold text-[var(--text)]">{item.role}</div>
              <p className="text-[11px] leading-relaxed">{item.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Add Admin Modal */}
      {isSuperAdminViewer && (
        <AddAdminDialog
          isOpen={addModalOpen}
          onClose={() => setAddModalOpen(false)}
          assignableRoles={assignableRoles}
          existingTeamUserIds={existingTeamIds}
          onToast={onToast}
        />
      )}

      {/* ConfirmDialog for changing role */}
      <ConfirmDialog
        isOpen={Boolean(pendingRoleChange)}
        onClose={() => {
          if (!updateRole.isPending) setPendingRoleChange(null);
        }}
        onConfirm={handleConfirmRoleChange}
        title="Change team member role?"
        consequence={
          pendingRoleChange
            ? `${pendingRoleChange.member.name} will lose access to ${getRoleLabel(
                pendingRoleChange.member.role
              )} features immediately.`
            : ''
        }
        confirmText="Change role"
        variant="primary"
        isLoading={updateRole.isPending}
        summaryRows={
          pendingRoleChange
            ? [
                { label: 'Member', value: pendingRoleChange.member.name },
                {
                  label: 'Role change',
                  value: `${getRoleLabel(
                    pendingRoleChange.member.role
                  )} → ${getRoleLabel(pendingRoleChange.newRole)}`,
                },
              ]
            : undefined
        }
      />

      {/* ConfirmDialog for removing access */}
      <ConfirmDialog
        isOpen={Boolean(memberToRemove)}
        onClose={() => {
          if (!removeMember.isPending) setMemberToRemove(null);
        }}
        onConfirm={handleConfirmRemove}
        title="Remove admin access?"
        consequence={
          memberToRemove
            ? `${memberToRemove.name} will lose access to the admin portal immediately.`
            : ''
        }
        confirmText="Remove access"
        variant="danger"
        isLoading={removeMember.isPending}
        summaryRows={
          memberToRemove
            ? [
                { label: 'Member', value: memberToRemove.name },
                { label: 'Email', value: memberToRemove.email },
                { label: 'Current role', value: getRoleLabel(memberToRemove.role) },
              ]
            : undefined
        }
      />
    </div>
  );
};
