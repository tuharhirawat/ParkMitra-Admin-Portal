import React, { useMemo } from 'react';

export interface PaginationProps {
  page: number;
  totalPages: number;
  total?: number;
  pageSize?: number;
  itemLabel?: string;
  onPageChange: (page: number) => void;
  compact?: boolean;
  hideIfSinglePage?: boolean;
  className?: string;
}

export function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number
): (number | 'ellipsis-left' | 'ellipsis-right')[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);
  if (start > 2) pages.push('ellipsis-left');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

export const Pagination: React.FC<PaginationProps> = ({
  page,
  totalPages,
  total,
  pageSize = 20,
  itemLabel,
  onPageChange,
  compact = false,
  hideIfSinglePage = false,
  className = '',
}) => {
  const safeTotalPages = Math.max(1, totalPages || 1);
  const safePage = Math.min(Math.max(1, page || 1), safeTotalPages);

  const visiblePageNumbers = useMemo(
    () => getVisiblePageNumbers(safePage, safeTotalPages),
    [safePage, safeTotalPages]
  );

  if (total !== undefined && total <= 0) return null;
  if (hideIfSinglePage && safeTotalPages <= 1) return null;

  const rangeStart = total !== undefined && total > 0 ? (safePage - 1) * pageSize + 1 : 0;
  const rangeEnd = total !== undefined && total > 0 ? Math.min(safePage * pageSize, total) : 0;

  return (
    <div
      className={`p-3.5 pm-card-solid flex items-center justify-between gap-2 text-xs w-full min-w-0 ${className}`.trim()}
    >
      <button
        type="button"
        onClick={() => onPageChange(Math.max(1, safePage - 1))}
        disabled={safePage <= 1}
        className="pm-btn-secondary-pill touch-manipulation shrink-0"
        aria-label="Go to previous page"
      >
        Previous
      </button>

      {itemLabel && total !== undefined && total > 0 ? (
        <span className="text-[var(--text-muted)] font-medium text-center text-xs truncate px-1 tabular-nums">
          Showing <strong className="text-[var(--text)]">{rangeStart}-{rangeEnd}</strong> of{' '}
          <strong className="text-[var(--text)]">{total}</strong> {itemLabel}
        </span>
      ) : (
        <span className="text-[var(--text-muted)] font-medium text-center text-xs truncate px-1">
          Page <strong className="text-[var(--text)] tabular-nums">{safePage}</strong> of{' '}
          <strong className="text-[var(--text)] tabular-nums">{safeTotalPages}</strong>
        </span>
      )}

      <div className="flex items-center gap-1.5 shrink-0">
        {!compact && safeTotalPages > 1 && (
          <div className="hidden min-[480px]:flex items-center gap-1 mr-1">
            {visiblePageNumbers.map((pg) =>
              typeof pg === 'number' ? (
                <button
                  key={pg}
                  type="button"
                  onClick={() => onPageChange(pg)}
                  className={`min-h-[44px] min-w-[44px] rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center tabular-nums touch-manipulation ${
                    pg === safePage
                      ? 'bg-[var(--ink)] text-[var(--on-ink)] border-[var(--ink)] font-bold'
                      : 'bg-[var(--card-solid)] border-[var(--hairline)] text-[var(--text)] hover:border-[var(--border-strong)]'
                  }`}
                  aria-label={`Page ${pg}`}
                  aria-current={pg === safePage ? 'page' : undefined}
                >
                  {pg}
                </button>
              ) : (
                <span key={pg} className="px-1.5 text-[var(--text-subtle)] select-none">
                  …
                </span>
              )
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => onPageChange(Math.min(safeTotalPages, safePage + 1))}
          disabled={safePage >= safeTotalPages}
          className="pm-btn-secondary-pill touch-manipulation shrink-0"
          aria-label="Go to next page"
        >
          Next
        </button>
      </div>
    </div>
  );
};
