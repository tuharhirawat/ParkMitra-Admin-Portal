import React from 'react';
import { Calendar, EyeOff, Archive, CheckCircle2 } from 'lucide-react';
import { AdminBannerStatus } from '../types';

export interface BannerStatusBadgeProps {
  status: AdminBannerStatus;
}

export const BannerStatusBadge: React.FC<BannerStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'live':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)] shrink-0" aria-hidden="true" />
          <span>Live</span>
        </span>
      );
    case 'scheduled':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)] whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-info)] shrink-0" aria-hidden="true" />
          <span>Scheduled</span>
        </span>
      );
    case 'hidden':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border-strong)] whitespace-nowrap">
          <EyeOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Hidden</span>
        </span>
      );
    case 'expired':
    default:
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)] whitespace-nowrap">
          <Archive className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>Expired</span>
        </span>
      );
  }
};
