import React from 'react';
import { Clock, CheckCircle2, PauseCircle, XCircle } from 'lucide-react';
import { AdminSpaceStatus } from '../types';

export const SpaceStatusBadge: React.FC<{ status: AdminSpaceStatus }> = ({ status }) => {
  switch (status) {
    case 'live':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)] shrink-0" aria-hidden="true" />
          <span>Live</span>
        </span>
      );
    case 'disabled':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)] whitespace-nowrap">
          <PauseCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Disabled</span>
        </span>
      );
    case 'rejected':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Rejected</span>
        </span>
      );
    case 'pending':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)] whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Pending Review</span>
        </span>
      );
  }
};
