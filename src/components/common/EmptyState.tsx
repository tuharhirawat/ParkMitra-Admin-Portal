import React from 'react';
import { FilterX, LucideIcon } from 'lucide-react';

export interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  isFiltered?: boolean;
  onClearFilters?: () => void;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon: Icon,
  title,
  description,
  actionLabel,
  onAction,
  isFiltered = false,
  onClearFilters,
  className = '',
}) => {
  if (isFiltered) {
    return (
      <div
        className={`p-8 sm:p-12 bg-[var(--card-solid)] border border-dashed border-[var(--hairline)] rounded-[24px] text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6 ${className}`}
        role="status"
        aria-live="polite"
      >
        <div className="w-12 h-12 rounded-[14px] bg-[var(--surface-2)] border border-[var(--hairline)] text-[var(--text-muted)] flex items-center justify-center mb-3">
          <FilterX className="w-6 h-6" aria-hidden="true" />
        </div>
        <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
          No results for these filters
        </h3>
        <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-sm">
          No records match your active search terms or filter criteria. Try resetting filters to view all entries.
        </p>
        {onClearFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="mt-4 pm-btn-secondary-pill"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`p-8 sm:p-12 bg-[var(--card-solid)] border border-dashed border-[var(--hairline)] rounded-[24px] text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6 ${className}`}
      role="status"
      aria-live="polite"
    >
      {Icon && (
        <div className="w-12 h-12 rounded-[14px] bg-[var(--surface-2)] border border-[var(--hairline)] text-[var(--text-muted)] flex items-center justify-center mb-3">
          <Icon className="w-6 h-6" aria-hidden="true" />
        </div>
      )}
      <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
        {title}
      </h3>
      <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 max-w-sm leading-relaxed">
        {description}
      </p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 pm-btn-primary-pill"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
