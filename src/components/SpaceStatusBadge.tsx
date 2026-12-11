import React from 'react';
import { AdminSpaceStatus } from '../types';
import { StatusIndicator } from './common/StatusIndicator';

export const SpaceStatusBadge: React.FC<{ status: AdminSpaceStatus }> = ({ status }) => {
  switch (status) {
    case 'live':
      return <StatusIndicator label="Live" tone="ok" />;
    case 'disabled':
      return <StatusIndicator label="Disabled" tone="warn" />;
    case 'rejected':
      return <StatusIndicator label="Rejected" tone="bad" />;
    case 'pending':
    default:
      return <StatusIndicator label="Pending Review" tone="warn" />;
  }
};
