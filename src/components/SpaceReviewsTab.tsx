import React, { useState, useRef, useLayoutEffect, useEffect } from 'react';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react';
import { AdminSpaceReview, AdminSpaceReviewsPage } from '../types';
import {
  formatSpaceIstDate,
  formatSpaceReviewsErrorMessage,
  formatReviewCountLabel,
  getReviewerInitial,
  getRatingBarPercentage,
  extractSpaceErrorCode,
} from '../utils/spaces';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { Skeleton } from './common/Skeletons';

export interface SpaceReviewsTabProps {
  spaceId: string;
  page: number;
  onPageChange: (nextPage: number) => void;
  data: AdminSpaceReviewsPage | undefined;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
}

const ReviewsSkeleton: React.FC = () => (
  <div
    className="space-y-4"
    aria-busy="true"
    aria-label="Loading parking space reviews"
  >
    {/* Summary card skeleton */}
    <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4">
      <div className="space-y-2 sm:min-w-[140px]">
        <Skeleton className="h-8 w-24" />
        <Skeleton className="h-3.5 w-20" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <Skeleton className="h-3 w-8 shrink-0" />
            <Skeleton className="h-2.5 flex-1 rounded-full" />
            <Skeleton className="h-3 w-6 shrink-0" />
          </div>
        ))}
      </div>
    </div>

    {/* 3 review rows skeleton */}
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div
          key={idx}
          className="p-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-2.5"
        >
          <div className="flex items-center gap-2.5">
            <Skeleton className="w-9 h-9 rounded-full shrink-0" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-24" />
            </div>
            <Skeleton className="h-3 w-20 shrink-0" />
          </div>
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      ))}
    </div>
  </div>
);

interface ReviewTextBlockProps {
  text: string | null;
}

const ReviewTextBlock: React.FC<ReviewTextBlockProps> = ({ text }) => {
  const trimmed = typeof text === 'string' ? text.trim() : '';
  const [expanded, setExpanded] = useState(false);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const paragraphRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    setExpanded(false);
    setIsOverflowing(false);
  }, [trimmed]);

  useLayoutEffect(() => {
    const el = paragraphRef.current;
    if (!el || !trimmed || expanded) return;

    const measure = () => {
      if (!paragraphRef.current) return;
      setIsOverflowing(
        paragraphRef.current.scrollHeight > paragraphRef.current.clientHeight + 1
      );
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [trimmed, expanded]);

  if (!trimmed) {
    return (
      <p className="text-xs italic text-[var(--text-subtle)]">
        No written review
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      <p
        ref={paragraphRef}
        className={`text-xs text-[var(--text)] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere] ${
          expanded ? '' : 'line-clamp-4'
        }`}
      >
        {trimmed}
      </p>
      {(isOverflowing || expanded) && (
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="inline-flex items-center min-h-[32px] text-[11px] font-semibold text-[var(--accent-text)] hover:underline cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] rounded"
        >
          {expanded ? 'Show less' : 'Show more'}
        </button>
      )}
    </div>
  );
};

const ReviewCard: React.FC<{ review: AdminSpaceReview }> = ({ review }) => {
  const safeRating = Math.max(0, Math.min(5, Math.round(review.rating || 0)));
  const initial = getReviewerInitial(review.reviewerName);

  return (
    <article className="p-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-2.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            aria-hidden="true"
            className="w-9 h-9 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--border)] flex items-center justify-center font-semibold text-xs shrink-0"
          >
            {initial}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-xs text-[var(--text)] truncate">
                {review.reviewerName || 'Driver'}
              </span>
              {review.isEdited && (
                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                  Edited
                </span>
              )}
            </div>
            <div
              role="img"
              aria-label={`Rated ${safeRating} out of 5`}
              className="flex items-center gap-0.5 mt-0.5"
            >
              {[1, 2, 3, 4, 5].map((starIndex) => (
                <Star
                  key={starIndex}
                  aria-hidden="true"
                  className={`w-3.5 h-3.5 ${
                    starIndex <= safeRating
                      ? 'fill-[var(--accent)] text-[var(--accent)]'
                      : 'fill-transparent text-[var(--text-subtle)] opacity-45'
                  }`}
                />
              ))}
            </div>
          </div>
        </div>

        <time
          dateTime={review.createdAt}
          className="text-[11px] text-[var(--text-subtle)] shrink-0 whitespace-nowrap"
        >
          {formatSpaceIstDate(review.createdAt)}
        </time>
      </div>

      <ReviewTextBlock text={review.reviewText} />
    </article>
  );
};

export const SpaceReviewsTab: React.FC<SpaceReviewsTabProps> = ({
  spaceId,
  page,
  onPageChange,
  data,
  isLoading,
  isFetching,
  error,
  onRetry,
}) => {
  // Ensure page stays inside server bounds if server returns fewer pages
  useEffect(() => {
    if (data && data.totalPages >= 1 && page > data.totalPages) {
      onPageChange(data.totalPages);
    }
  }, [data, page, onPageChange, spaceId]);

  if (isLoading && !data) {
    return <ReviewsSkeleton />;
  }

  if (error && !data) {
    const status = (error as any)?.response?.status ?? (error as any)?.status;
    const code = extractSpaceErrorCode(error);
    const hideRetry =
      status === 403 ||
      status === 404 ||
      code === 'FORBIDDEN_ROLE' ||
      code === 'NOT_AN_ADMIN' ||
      code === 'SPACE_NOT_FOUND';

    return (
      <ErrorState
        error={error}
        title="Unable to Load Reviews"
        message={formatSpaceReviewsErrorMessage(error)}
        onRetry={hideRetry ? undefined : onRetry}
      />
    );
  }

  if (!data) {
    return <ReviewsSkeleton />;
  }

  const { summary, data: reviews, total, totalPages, limit } = data;
  const effectivePage = Math.max(1, data.page || page);
  const pageSize = limit > 0 ? limit : 20;
  const startRow = total > 0 ? (effectivePage - 1) * pageSize + 1 : 0;
  const endRow = total > 0 ? Math.min(effectivePage * pageSize, total) : 0;
  const isBackgroundRefetching = isFetching && Boolean(data);

  const ratingRows: { stars: number; label: string; count: number }[] = [
    { stars: 5, label: '5★', count: summary.fiveStar },
    { stars: 4, label: '4★', count: summary.fourStar },
    { stars: 3, label: '3★', count: summary.threeStar },
    { stars: 2, label: '2★', count: summary.twoStar },
    { stars: 1, label: '1★', count: summary.oneStar },
  ];

  return (
    <div className="space-y-4">
      {Boolean(error) && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs text-[var(--status-danger)] flex items-center justify-between gap-2"
        >
          <span>{formatSpaceReviewsErrorMessage(error)}</span>
          <button
            type="button"
            onClick={onRetry}
            className="min-h-[36px] px-3 py-1 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* Summary Card */}
      <section
        aria-label="Review rating summary"
        className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 items-center"
      >
        <div className="space-y-1 sm:pr-4 sm:border-r sm:border-[var(--border)]">
          {summary.averageRating != null ? (
            <div className="flex items-center gap-2">
              <span className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[var(--text)]">
                {summary.averageRating.toFixed(1)}
              </span>
              <Star
                aria-hidden="true"
                className="w-5 h-5 fill-[var(--accent)] text-[var(--accent)]"
              />
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-sm font-semibold text-[var(--text-muted)]">
              <Star aria-hidden="true" className="w-4 h-4 text-[var(--text-subtle)]" />
              <span>No ratings yet</span>
            </div>
          )}

          <p className="text-xs font-medium text-[var(--text-muted)]">
            {formatReviewCountLabel(summary.reviewCount)}
          </p>

          {summary.latestReviewAt && (
            <p className="text-[11px] text-[var(--text-subtle)] pt-0.5">
              Latest review {formatSpaceIstDate(summary.latestReviewAt)}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          {ratingRows.map((row) => {
            const pct = getRatingBarPercentage(row.count, summary.reviewCount);
            return (
              <div
                key={row.stars}
                className="flex items-center gap-2 text-[11px]"
                aria-label={`${row.stars} star: ${row.count}`}
              >
                <span className="w-6 font-mono font-semibold text-[var(--text)] shrink-0">
                  {row.label}
                </span>
                <div className="flex-1 h-2 rounded-full bg-[var(--surface)] border border-[var(--border)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] rounded-full transition-[width] duration-200"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="w-7 text-right font-mono tabular-nums text-[var(--text-muted)] shrink-0">
                  {row.count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Review List / Empty State */}
      {reviews.length === 0 ? (
        <EmptyState
          icon={Star}
          title="No reviews yet for this space"
          description="Driver ratings and written feedback will appear here once completed bookings are reviewed."
          className="!my-2 !p-6 sm:!p-8 !max-w-none"
        />
      ) : (
        <div
          aria-busy={isBackgroundRefetching ? 'true' : undefined}
          className={`space-y-3 transition-opacity duration-150 ${
            isBackgroundRefetching ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {reviews.map((review) => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      )}

      {/* Pagination (hidden when totalPages <= 1) */}
      {totalPages > 1 && total > 0 && (
        <div className="pt-2 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs">
          <div className="space-y-0.5">
            <p className="font-medium text-[var(--text)] tabular-nums">
              Page {effectivePage} of {totalPages}
            </p>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              Showing {startRow}–{endRow} of {total} reviews
            </p>
          </div>

          <nav aria-label="Space reviews pagination" className="flex items-center gap-2">
            <button
              type="button"
              disabled={effectivePage <= 1 || isBackgroundRefetching}
              onClick={() => onPageChange(Math.max(1, effectivePage - 1))}
              className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface)] text-[var(--text)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              disabled={effectivePage >= totalPages || isBackgroundRefetching}
              onClick={() => onPageChange(Math.min(totalPages, effectivePage + 1))}
              className="min-h-[44px] px-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] hover:bg-[var(--surface)] text-[var(--text)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </nav>
        </div>
      )}
    </div>
  );
};
