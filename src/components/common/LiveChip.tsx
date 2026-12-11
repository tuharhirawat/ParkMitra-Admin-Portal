import React from 'react';

export interface LiveChipProps {
  label?: string;
  className?: string;
}

export const LiveChip: React.FC<LiveChipProps> = ({
  label = 'Live',
  className = '',
}) => {
  return (
    <span className={`pm-live-chip ${className}`.trim()}>
      <span className="pm-live-dot" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};
