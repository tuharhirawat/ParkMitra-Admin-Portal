import React from 'react';
import { getStatusDotTone, StatusDotTone } from '../../utils/appearance';

export interface StatusIndicatorProps {
  label: string;
  status?: string;
  tone?: StatusDotTone;
  className?: string;
}

export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  label,
  status,
  tone,
  className = '',
}) => {
  const resolvedTone = tone ?? getStatusDotTone(status ?? label);

  return (
    <span className={`pm-status ${className}`.trim()}>
      <span
        className={`pm-status-dot pm-status-dot--${resolvedTone}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
};
