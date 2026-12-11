import React from 'react';
import { AdminBannerStatus } from '../types';
import { StatusIndicator } from './common/StatusIndicator';

export interface BannerStatusBadgeProps {
  status: AdminBannerStatus;
}

export const BannerStatusBadge: React.FC<BannerStatusBadgeProps> = ({ status }) => {
  switch (status) {
    case 'live':
      return <StatusIndicator label="Live" tone="ok" />;
    case 'scheduled':
      return <StatusIndicator label="Scheduled" tone="warn" />;
    case 'hidden':
      return <StatusIndicator label="Hidden" tone="neutral" />;
    case 'expired':
    default:
      return <StatusIndicator label="Expired" tone="bad" />;
  }
};
