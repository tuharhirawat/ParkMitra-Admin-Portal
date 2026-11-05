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
        className={`p-8 sm:p-12 bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-xl text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6 ${className}`}
        role="status"
        aria-live="polite"
      >
        <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)] flex items-center justify-center mb-3">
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
            className="mt-4 px-4 py-2 min-h-[44px] text-xs font-semibold text-[var(--accent)] hover:text-[var(--accent-hover)] bg-[var(--accent-subtle)] hover:bg-[var(--accent-subtle)]/80 border border-[var(--border)] rounded-lg transition-colors cursor-pointer inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`p-8 sm:p-12 bg-[var(--surface)] border border-dashed border-[var(--border)] rounded-xl text-center flex flex-col items-center justify-center max-w-lg mx-auto my-6 ${className}`}
      role="status"
      aria-live="polite"
    >
      {Icon && (
        <div className="w-12 h-12 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)] flex items-center justify-center mb-3">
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
          className="mt-4 px-4 py-2 min-h-[44px] text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
