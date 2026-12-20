import React, { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import {
  AdminRefundItem,
  AdminRefundSortBy,
  AdminRefundStatus,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import {
  REFUND_STATUS_LIST,
  RefundStatus,
  refundStatusMeta,
} from '../../constants/statuses';
import { useAdminRefundsList } from '../../hooks/useAdminRevenue';
import {
  DEFAULT_REFUND_SORT_BY,
  DEFAULT_REFUND_SORT_ORDER,
  formatINR,
  formatRevenueIstDateTime,
  getInitialSortOrderForRefundField,
  getRefundStatusMeta,
} from '../../utils/revenue';
import { Avatar } from '../common/Avatar';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { Pagination } from '../common/Pagination';
import { Skeleton } from '../common/Skeletons';
import { StatusIndicator } from '../common/StatusIndicator';

export interface RefundsListTabProps {
  canAct: boolean;
  statusFilter: 'all' | AdminRefundStatus;
  onStatusFilterChange: (nextStatus: 'all' | AdminRefundStatus) => void;
  onOpenBooking: (bookingReference: string) => void;
  onMarkRefunded: (refund: AdminRefundItem) => void;
  onPendingCountChange?: (count: number) => void;
}

const RefundsListSkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading refunds queue">
    <div className="p-4 pm-card-solid flex flex-wrap items-center justify-between gap-3">
      <Skeleton className="h-9 w-80 max-w-full rounded-full" />
      <Skeleton className="h-9 w-48 rounded-full" />
    </div>
    <div className="pm-table-card p-5 space-y-3">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="p-3.5 pm-inner flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-3 w-52" />
          </div>
          <Skeleton className="h-5 w-24" />
        </div>
      ))}
    </div>
  </div>
);

export const RefundsListTab: React.FC<RefundsListTabProps> = ({
  canAct,
  statusFilter,
  onStatusFilterChange,
  onOpenBooking,
  onMarkRefunded,
  onPendingCountChange,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<AdminRefundSortBy>(DEFAULT_REFUND_SORT_BY);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(DEFAULT_REFUND_SORT_ORDER);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const trimmed = searchInput.trim();
      setDebouncedSearch((prev) => {
        if (prev !== trimmed) {
          setPage(1);
        }
        return trimmed;
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter]);

  const {
    data,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useAdminRefundsList({
    status: statusFilter,
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
    page,
  });

  useEffect(() => {
    if (data?.counts && typeof data.counts.pending === 'number' && !debouncedSearch) {
      onPendingCountChange?.(data.counts.pending);
    }
  }, [data?.counts, debouncedSearch, onPendingCountChange]);

  const handleSortFieldChange = (nextField: AdminRefundSortBy) => {
    setSortBy(nextField);
    setSortOrder(getInitialSortOrderForRefundField(nextField));
    setPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setPage(1);
  };

  const counts = data?.counts || {
    all: 0,
    pending: 0,
    refunded: 0,
    pendingAmount: 0,
  };
  const rows = data?.data || [];
  const totalPages = data?.totalPages || 1;
  const total = data?.total || 0;
  const errorStatus = (error as any)?.response?.status ?? (error as any)?.status;
  const isForbidden = isError && errorStatus === 403;
  const errorMessage = isError ? getErrorMessage(error) : null;
  const isFiltered = Boolean(debouncedSearch) || statusFilter !== 'all';

  const statusTabs: { id: 'all' | AdminRefundStatus; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    ...REFUND_STATUS_LIST.map((status) => ({
      id: status,
      label: refundStatusMeta[status].label,
      count: counts[status],
    })),
  ];

  const renderCancellationSource = (row: AdminRefundItem) => (
    <div className="space-y-0.5 text-[11px] text-[var(--text-muted)]">
      <div className="font-medium text-[var(--text)]">
        {row.cancelledByAdmin ? 'Cancelled by admin' : 'Cancelled by customer'}
      </div>
      {row.cancellationReason && (
        <div className="line-clamp-2" title={row.cancellationReason}>
          {row.cancellationReason}
        </div>
      )}
    </div>
  );

  return (
    <div className="space-y-4">
      {isLoading && <RefundsListSkeleton />}

      {!isLoading && isError && errorMessage && (!data || isPlaceholderData) && (
        <ErrorState
          title={isForbidden ? 'Access Restricted' : 'Unable to Load Refunds'}
          message={errorMessage}
          onRetry={isForbidden ? undefined : () => refetch()}
        />
      )}

      {!isLoading && !(isError && (!data || isPlaceholderData)) && (
        <>
          {isError && errorMessage && (
            <div
              role="alert"
              className="p-4 pm-alert-bad flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="type-body">{errorMessage}</p>
              {!isForbidden && (
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="pm-btn-secondary-pill shrink-0"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Summary banner */}
          <div className="pm-card-solid p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="text-sm text-[var(--text-muted)] tabular-nums">
              To refund:{' '}
              <strong className="text-[var(--text)] font-bold">
                {formatINR(counts.pendingAmount)}
              </strong>
            </div>
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              {counts.pending} {counts.pending === 1 ? 'refund' : 'refunds'} waiting
            </span>
          </div>

          {/* Status Sub-tabs + Search + Sort Toolbar */}
          <div className="pm-card-solid p-4 space-y-3">
            <div
              role="tablist"
              aria-label="Filter refunds by status"
              className="pm-tabs-track no-scrollbar snap-x max-w-full"
            >
              {statusTabs.map((tab) => {
                const isActive = statusFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => onStatusFilterChange(tab.id)}
                    className={`pm-tab snap-start touch-manipulation ${
                      isActive ? 'pm-tab--active' : ''
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className="pm-tab-count">{tab.count}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 border-t border-[var(--hairline)]">
              <div className="relative flex-1 min-w-0 max-w-xl">
                <Search
                  className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="refunds-search" className="sr-only">
                  Search refunds
                </label>
                <input
                  id="refunds-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search by customer, mobile, email, RF or BK reference, or Razorpay ID"
                  className="pm-input !pl-10 !pr-9 text-base sm:text-xs"
                />
                {searchInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput('');
                      setDebouncedSearch('');
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-full text-[var(--text-subtle)] hover:text-[var(--text)]"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center gap-1.5">
                  <label
                    htmlFor="refunds-sort-by"
                    className="text-xs text-[var(--text-muted)] font-medium"
                  >
                    Sort by
                  </label>
                  <select
                    id="refunds-sort-by"
                    value={sortBy}
                    onChange={(e) => handleSortFieldChange(e.target.value as AdminRefundSortBy)}
                    className="pm-select !w-auto min-w-[140px] text-base sm:text-xs cursor-pointer"
                  >
                    <option value="requestedAt">Requested</option>
                    <option value="amount">Amount</option>
                    <option value="customer">Customer</option>
                    <option value="status">Status</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleToggleSortOrder}
                  aria-label={`Sort order: ${sortOrder === 'asc' ? 'ascending' : 'descending'}. Click to switch.`}
                  title={sortOrder === 'asc' ? 'Oldest / Ascending' : 'Newest / Descending'}
                  className="pm-btn-secondary-pill !w-[44px] !min-h-[44px] !px-0 touch-manipulation"
                >
                  {sortOrder === 'asc' ? (
                    <ArrowUp className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  ) : (
                    <ArrowDown className="w-4 h-4 text-[var(--text-muted)]" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => refetch()}
                  disabled={isFetching}
                  aria-label="Refresh refunds list"
                  title="Refresh"
                  className="pm-btn-secondary-pill !w-[44px] !min-h-[44px] !px-0 touch-manipulation"
                >
                  <RefreshCw
                    className={`w-4 h-4 text-[var(--text-muted)] ${isFetching ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Empty State */}
          {rows.length === 0 ? (
            <EmptyState
              icon={RotateCcw}
              isFiltered={isFiltered}
              onClearFilters={() => {
                setSearchInput('');
                setDebouncedSearch('');
                onStatusFilterChange('all');
                setPage(1);
              }}
              title="No refunds waiting"
              description="Cancellation refunds requiring action will appear here."
            />
          ) : (
            <div
              aria-busy={isFetching}
              className={`pm-table-card transition-opacity duration-200 ${
                isPlaceholderData || isFetching ? 'opacity-65' : 'opacity-100'
              }`}
            >
              {/* Mobile Cards (< 768px) */}
              <div className="md:hidden divide-y divide-[var(--hairline)]">
                {rows.map((row) => {
                  const statusMeta = getRefundStatusMeta(row.status);
                  return (
                    <div
                      key={row.paymentId}
                      className={`p-4 sm:p-5 space-y-3 ${
                        row.status === RefundStatus.pending ? 'pm-card-action' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-[var(--text)]">
                            {row.reference}
                          </div>
                          <div className="text-[11px] text-[var(--text-subtle)] mt-0.5 tabular-nums">
                            {formatRevenueIstDateTime(row.requestedAt)}
                          </div>
                        </div>
                        <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                      </div>

                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar id={row.customerId} name={row.customerName} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--text)] truncate">
                            {row.customerName}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {row.customerMobile || row.customerEmail || '-'}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 pm-inner space-y-1.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenBooking(row.bookingReference)}
                            className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 cursor-pointer"
                          >
                            <span>{row.bookingReference}</span>
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </button>
                          <span className="font-bold text-sm text-[var(--text)] tabular-nums">
                            Refund {formatINR(row.amount)}
                          </span>
                        </div>
                        <div className="text-[var(--text-muted)] truncate">{row.spaceTitle}</div>
                        <div className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                          Paid {formatINR(row.amountPaid)} - {row.refundPercent}% back
                        </div>
                      </div>

                      {renderCancellationSource(row)}

                      {row.status === RefundStatus.refunded && (
                        <div className="text-xs text-[var(--text-muted)] space-y-0.5 pt-1 border-t border-[var(--hairline)]">
                          <div className="tabular-nums">
                            Refunded {formatRevenueIstDateTime(row.processedAt)}
                            {row.processedByName ? ` by ${row.processedByName}` : ''}
                          </div>
                          {row.gatewayRefundId && (
                            <div className="font-mono text-[var(--text)] break-all">
                              {row.gatewayRefundId}
                            </div>
                          )}
                        </div>
                      )}

                      {canAct && row.status === RefundStatus.pending && (
                        <div className="flex items-center">
                          <button
                            type="button"
                            onClick={() => onMarkRefunded(row)}
                            className="pm-btn-primary-pill touch-manipulation"
                          >
                            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                            <span>Mark as refunded</span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="pm-table type-body">
                  <thead>
                    <tr>
                      <th className="py-3.5 px-4">Refund</th>
                      <th className="py-3.5 px-4">Customer</th>
                      <th className="py-3.5 px-4">Booking / Space</th>
                      <th className="py-3.5 px-4 text-right">Amount</th>
                      <th className="py-3.5 px-4">Cancellation</th>
                      <th className="py-3.5 px-4">Status</th>
                      {canAct && <th className="py-3.5 px-4 text-right">Actions</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const statusMeta = getRefundStatusMeta(row.status);
                      return (
                        <tr
                          key={row.paymentId}
                          className={row.status === RefundStatus.pending ? 'pm-row-action' : ''}
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-[var(--text)]">
                              {row.reference}
                            </div>
                            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5 tabular-nums">
                              {formatRevenueIstDateTime(row.requestedAt)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar id={row.customerId} name={row.customerName} />
                              <div className="min-w-0">
                                <div className="font-semibold text-[var(--text)] truncate max-w-[170px]">
                                  {row.customerName}
                                </div>
                                <div className="type-meta text-[var(--text-muted)] truncate max-w-[170px]">
                                  {row.customerMobile || row.customerEmail || '-'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <button
                              type="button"
                              onClick={() => onOpenBooking(row.bookingReference)}
                              className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                            >
                              <span>{row.bookingReference}</span>
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            </button>
                            <div
                              className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate max-w-[190px]"
                              title={row.spaceTitle}
                            >
                              {row.spaceTitle}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap tabular-nums">
                            <div className="font-bold text-[var(--text)]">
                              Refund {formatINR(row.amount)}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                              Paid {formatINR(row.amountPaid)} - {row.refundPercent}% back
                            </div>
                          </td>

                          <td className="py-3.5 px-4 max-w-[200px]">
                            {renderCancellationSource(row)}
                          </td>

                          <td className="py-3.5 px-4">
                            <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                            {row.status === RefundStatus.refunded && (
                              <div className="text-[11px] text-[var(--text-muted)] mt-1 space-y-0.5 max-w-[210px]">
                                <div className="tabular-nums">
                                  Refunded {formatRevenueIstDateTime(row.processedAt)}
                                  {row.processedByName ? ` by ${row.processedByName}` : ''}
                                </div>
                                {row.gatewayRefundId && (
                                  <div className="font-mono text-[var(--text)] truncate" title={row.gatewayRefundId}>
                                    {row.gatewayRefundId}
                                  </div>
                                )}
                              </div>
                            )}
                          </td>

                          {canAct && (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              {row.status === RefundStatus.pending ? (
                                <button
                                  type="button"
                                  onClick={() => onMarkRefunded(row)}
                                  className="pm-btn-primary-pill touch-manipulation !min-h-[38px] !px-3 text-xs"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>Mark as refunded</span>
                                </button>
                              ) : (
                                <span className="text-xs text-[var(--text-subtle)]">-</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {rows.length > 0 && (
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              itemLabel="refunds"
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          )}
        </>
      )}
    </div>
  );
};
