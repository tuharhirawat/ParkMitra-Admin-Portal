import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Download,
  Eye,
  Loader2,
  PauseCircle,
  PlayCircle,
  Receipt,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import {
  AdminPayoutListItem,
  AdminPayoutSortBy,
  AdminPayoutStatus,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import {
  PAYOUT_STATUS_LIST,
  PayoutStatus,
  payoutStatusMeta,
} from '../../constants/statuses';
import { useAdminPayoutsList } from '../../hooks/useAdminRevenue';
import {
  DEFAULT_PAYOUT_SORT_BY,
  DEFAULT_PAYOUT_SORT_ORDER,
  formatINR,
  formatRevenueIstDateTime,
  formatRevenuePlainDate,
  getInitialSortOrderForPayoutField,
  getPaymentMethodLabel,
  getPayoutStatusMeta,
} from '../../utils/revenue';
import { Avatar } from '../common/Avatar';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { Pagination } from '../common/Pagination';
import { Skeleton } from '../common/Skeletons';
import { StatusIndicator } from '../common/StatusIndicator';

export interface PayoutsListTabProps {
  canAct: boolean;
  statusFilter: 'all' | AdminPayoutStatus;
  onStatusFilterChange: (nextStatus: 'all' | AdminPayoutStatus) => void;
  onViewPayout: (payoutId: string) => void;
  onMarkPaid: (payout: AdminPayoutListItem) => void;
  onHold: (payout: AdminPayoutListItem) => void;
  onRelease: (payout: AdminPayoutListItem) => void;
  onDownloadPendingCsv: () => void;
  isDownloadingPendingCsv: boolean;
}

const PayoutsListSkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading payouts list">
    <div className="p-4 pm-card-solid flex flex-wrap items-center justify-between gap-3">
      <Skeleton className="h-9 w-80 max-w-full rounded-full" />
      <Skeleton className="h-9 w-48 rounded-full" />
    </div>
    <div className="pm-table-card p-5 space-y-3">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="p-3.5 pm-inner flex items-center justify-between gap-4">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-48" />
          </div>
          <Skeleton className="h-5 w-24" />
        </div>
      ))}
    </div>
  </div>
);

export const PayoutsListTab: React.FC<PayoutsListTabProps> = ({
  canAct,
  statusFilter,
  onStatusFilterChange,
  onViewPayout,
  onMarkPaid,
  onHold,
  onRelease,
  onDownloadPendingCsv,
  isDownloadingPendingCsv,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<AdminPayoutSortBy>(DEFAULT_PAYOUT_SORT_BY);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(DEFAULT_PAYOUT_SORT_ORDER);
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

  // Reset page when external status tab changes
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
  } = useAdminPayoutsList({
    status: statusFilter === 'all' ? undefined : statusFilter,
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
    page,
  });

  const handleSortFieldChange = (nextField: AdminPayoutSortBy) => {
    setSortBy(nextField);
    setSortOrder(getInitialSortOrderForPayoutField(nextField));
    setPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setPage(1);
  };

  const counts = data?.counts || {
    all: 0,
    pending: 0,
    onhold: 0,
    paid: 0,
  };
  const pendingAmount = data?.pendingAmount ?? 0;
  const rows = data?.data || [];
  const totalPages = data?.totalPages || 1;
  const total = data?.total || 0;
  const errorStatus = (error as any)?.response?.status ?? (error as any)?.status;
  const isForbidden = isError && errorStatus === 403;
  const errorMessage = isError ? getErrorMessage(error) : null;
  const isFiltered = Boolean(debouncedSearch) || statusFilter !== 'all';

  const statusTabs: { id: 'all' | AdminPayoutStatus; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    ...PAYOUT_STATUS_LIST.map((status) => ({
      id: status,
      label: payoutStatusMeta[status].label,
      count: counts[status],
    })),
  ];

  const renderRowActions = (row: AdminPayoutListItem, compact: boolean = false) => {
    const btnSize = compact ? '' : '!min-h-[38px] !px-3 text-xs';
    return (
      <div
        className={`flex items-center ${
          compact ? 'flex-wrap gap-2' : 'flex-nowrap justify-end gap-1.5'
        }`}
      >
        <button
          type="button"
          onClick={() => onViewPayout(row.id)}
          className={`pm-btn-secondary-pill touch-manipulation ${btnSize}`}
        >
          <Eye className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
          <span>View</span>
        </button>

        {canAct && row.status === PayoutStatus.pending && (
          <>
            <button
              type="button"
              onClick={() => onMarkPaid(row)}
              className={`pm-btn-primary-pill touch-manipulation ${btnSize}`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mark as paid</span>
            </button>
            <button
              type="button"
              onClick={() => onHold(row)}
              className={`pm-btn-secondary-pill touch-manipulation ${btnSize}`}
            >
              <PauseCircle className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
              <span>Put on hold</span>
            </button>
          </>
        )}

        {canAct && row.status === PayoutStatus.onhold && (
          <button
            type="button"
            onClick={() => onRelease(row)}
            className={`pm-btn-secondary-pill touch-manipulation ${btnSize}`}
          >
            <PlayCircle className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
            <span>Release hold</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {isLoading && <PayoutsListSkeleton />}

      {!isLoading && isError && errorMessage && (!data || isPlaceholderData) && (
        <ErrorState
          title={isForbidden ? 'Access Restricted' : 'Unable to Load Payouts'}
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

          {/* Pending transfer strip */}
          {counts.pending > 0 && (
            <div className="pm-card-solid p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-sm text-[var(--text-muted)] tabular-nums">
                Pending to transfer:{' '}
                <strong className="text-[var(--text)] font-bold">
                  {formatINR(pendingAmount)}
                </strong>{' '}
                <span>
                  ({counts.pending} {counts.pending === 1 ? 'payout' : 'payouts'})
                </span>
              </div>

              {canAct && (
                <button
                  type="button"
                  onClick={onDownloadPendingCsv}
                  disabled={isDownloadingPendingCsv}
                  className="pm-btn-secondary-pill touch-manipulation self-start sm:self-auto"
                >
                  {isDownloadingPendingCsv ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Download className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
                  )}
                  <span>Download pending payout sheet (CSV)</span>
                </button>
              )}
            </div>
          )}

          {/* Status Sub-tabs + Search + Sort Toolbar */}
          <div className="pm-card-solid p-4 space-y-3">
            <div
              role="tablist"
              aria-label="Filter payouts by status"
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
              <div className="relative flex-1 min-w-0 max-w-md">
                <Search
                  className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="payouts-search" className="sr-only">
                  Search payouts
                </label>
                <input
                  id="payouts-search"
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Search payout reference, host, or UTR..."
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
                    htmlFor="payouts-sort-by"
                    className="text-xs text-[var(--text-muted)] font-medium"
                  >
                    Sort by
                  </label>
                  <select
                    id="payouts-sort-by"
                    value={sortBy}
                    onChange={(e) => handleSortFieldChange(e.target.value as AdminPayoutSortBy)}
                    className="pm-select !w-auto min-w-[155px] text-base sm:text-xs cursor-pointer"
                  >
                    <option value="createdAt">Created date</option>
                    <option value="host">Host name</option>
                    <option value="amount">Amount</option>
                    <option value="status">Status</option>
                    <option value="paidAt">Paid date</option>
                  </select>
                </div>

                <button
                  type="button"
                  onClick={handleToggleSortOrder}
                  aria-label={`Sort order: ${sortOrder === 'asc' ? 'ascending' : 'descending'}. Click to switch.`}
                  title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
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
                  aria-label="Refresh payouts list"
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
              icon={Receipt}
              isFiltered={isFiltered}
              onClearFilters={() => {
                setSearchInput('');
                setDebouncedSearch('');
                onStatusFilterChange('all');
                setPage(1);
              }}
              title="No payouts created yet"
              description="Create payouts from the Ready to pay tab when hosts have eligible booking earnings."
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
                  const statusMeta = getPayoutStatusMeta(row.status);
                  return (
                    <div
                      key={row.id}
                      className={`p-4 sm:p-5 space-y-3 ${
                        row.status === PayoutStatus.pending ? 'pm-card-action' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-mono text-xs font-bold text-[var(--text)]">
                            {row.payoutReference}
                          </div>
                          <div className="text-[11px] text-[var(--text-subtle)] mt-0.5 tabular-nums">
                            {formatRevenueIstDateTime(row.createdAt)}
                          </div>
                        </div>
                        <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                      </div>

                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar id={row.hostId} name={row.hostName} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--text)] truncate">
                            {row.hostName}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {row.hostMobile || row.hostEmail || '-'}
                          </div>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 p-3 pm-inner text-xs">
                        <div>
                          <span className="text-[11px] text-[var(--text-subtle)] block">
                            Payments
                          </span>
                          <span className="font-semibold text-[var(--text)] tabular-nums">
                            {row.linesCount} lines · through {formatRevenuePlainDate(row.throughDate)}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[11px] text-[var(--text-subtle)] block">Amount</span>
                          <span className="font-bold text-sm text-[var(--text)] tabular-nums">
                            {formatINR(row.amount)}
                          </span>
                        </div>
                      </div>

                      {row.hasCancelledBookings && (
                        <div className="pm-alert-warn p-2.5 text-xs flex items-center gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {row.cancelledBookingsCount} cancelled{' '}
                            {row.cancelledBookingsCount === 1 ? 'booking' : 'bookings'} included
                          </span>
                        </div>
                      )}

                      {row.status === PayoutStatus.paid && (
                        <div className="text-xs text-[var(--text-muted)] space-y-0.5">
                          <div>Paid {formatRevenueIstDateTime(row.paidAt)}</div>
                          <div>
                            {getPaymentMethodLabel(row.paymentMethod)}
                            {row.paymentReference ? ` · Ref ${row.paymentReference}` : ''}
                          </div>
                        </div>
                      )}

                      {row.status === PayoutStatus.onhold && row.holdReason && (
                        <div className="text-xs text-[var(--warn)]">Hold: {row.holdReason}</div>
                      )}

                      {renderRowActions(row, true)}
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="pm-table type-body">
                  <thead>
                    <tr>
                      <th className="py-3.5 px-4">Payout</th>
                      <th className="py-3.5 px-4">Host</th>
                      <th className="py-3.5 px-4">Payments</th>
                      <th className="py-3.5 px-4 text-right">Amount</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => {
                      const statusMeta = getPayoutStatusMeta(row.status);
                      return (
                        <tr
                          key={row.id}
                          className={row.status === PayoutStatus.pending ? 'pm-row-action' : ''}
                        >
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="font-mono font-bold text-[var(--text)]">
                              {row.payoutReference}
                            </div>
                            <div className="text-[11px] text-[var(--text-subtle)] mt-0.5 tabular-nums">
                              {formatRevenueIstDateTime(row.createdAt)}
                            </div>
                            {row.hasCancelledBookings && (
                              <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-[var(--warn)]">
                                <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden="true" />
                                <span>
                                  {row.cancelledBookingsCount} cancelled
                                </span>
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-3 min-w-0">
                              <Avatar id={row.hostId} name={row.hostName} />
                              <div className="min-w-0">
                                <div className="font-semibold text-[var(--text)] truncate max-w-[180px]">
                                  {row.hostName}
                                </div>
                                <div className="type-meta text-[var(--text-muted)] truncate max-w-[180px]">
                                  {row.hostMobile || row.hostEmail || '-'}
                                </div>
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 whitespace-nowrap">
                            <div className="text-[var(--text)] font-medium tabular-nums">
                              {row.linesCount} {row.linesCount === 1 ? 'line' : 'lines'}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                              Through {formatRevenuePlainDate(row.throughDate)}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap font-bold text-[var(--text)]">
                            {formatINR(row.amount)}
                          </td>

                          <td className="py-3.5 px-4">
                            <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
                            {row.status === PayoutStatus.paid && (
                              <div className="text-[11px] text-[var(--text-muted)] mt-1 space-y-0.5">
                                <div className="tabular-nums">
                                  Paid {formatRevenueIstDateTime(row.paidAt)}
                                </div>
                                <div>
                                  {getPaymentMethodLabel(row.paymentMethod)}
                                  {row.paymentReference ? ` · ${row.paymentReference}` : ''}
                                </div>
                              </div>
                            )}
                            {row.status === PayoutStatus.onhold && row.holdReason && (
                              <div
                                className="text-[11px] text-[var(--warn)] mt-1 max-w-[200px] truncate"
                                title={row.holdReason}
                              >
                                {row.holdReason}
                              </div>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            {renderRowActions(row, false)}
                          </td>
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
              onPageChange={(nextPage) => setPage(nextPage)}
            />
          )}
        </>
      )}
    </div>
  );
};
