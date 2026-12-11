import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';

export interface DeltaChipProps {
  value: string;
  direction?: 'up' | 'down' | 'flat';
  variant?: 'default' | 'tinted' | 'hero' | 'kpi1';
  className?: string;
}

export const DeltaChip: React.FC<DeltaChipProps> = ({
  value,
  direction = 'up',
  variant = 'default',
  className = '',
}) => {
  const Icon =
    direction === 'up'
      ? ArrowUpRight
      : direction === 'down'
      ? ArrowDownRight
      : Minus;

  const variantClass =
    variant === 'hero'
      ? direction === 'down'
        ? 'pm-delta--hero-down'
        : 'pm-delta--hero-up'
      : variant === 'kpi1'
      ? direction === 'down'
        ? 'pm-delta--kpi1-down'
        : direction === 'flat'
        ? 'pm-delta--kpi1-flat'
        : 'pm-delta--kpi1-up'
      : variant === 'tinted' && direction === 'up'
      ? 'pm-delta--tinted-up'
      : direction === 'up'
      ? 'pm-delta--up'
      : direction === 'down'
      ? 'pm-delta--down'
      : 'pm-delta--flat';

  return (
    <span className={`pm-delta ${variantClass} ${className}`.trim()}>
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{value}</span>
    </span>
  );
};
