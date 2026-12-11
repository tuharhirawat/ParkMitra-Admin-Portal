import React from 'react';

export interface HatchedProgressProps {
  percent: number;
  ariaLabel: string;
  variant?: 'default' | 'hero';
  className?: string;
}

export const HatchedProgress: React.FC<HatchedProgressProps> = ({
  percent,
  ariaLabel,
  variant = 'default',
  className = '',
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const trackClass = variant === 'hero' ? 'pm-hero-progress-track' : 'pm-progress-track';
  const fillClass = variant === 'hero' ? 'pm-hero-progress-fill' : 'pm-progress-fill';

  return (
    <div
      className={`${trackClass} ${className}`.trim()}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={ariaLabel}
    >
      <div
        className={fillClass}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
