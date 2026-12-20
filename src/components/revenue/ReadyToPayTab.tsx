import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  AdminCreatePayoutResponse,
  AdminHostBalance,
  AdminHostBalancesSortBy,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { useAdminHostBalances } from '../../hooks/useAdminRevenue';
import {
  DEFAULT_HOST_BALANCES_SORT_BY,
  DEFAULT_HOST_BALANCES_SORT_ORDER,
  formatINR,
  formatRevenuePlainDate,
  getInitialSortOrderForHostBalancesField,
} from '../../utils/revenue';
import { Avatar } from '../common/Avatar';
import { EmptyState } from '../common/EmptyState';
import { ErrorState } from '../common/ErrorState';
import { Pagination } from '../common/Pagination';
import { Skeleton } from '../common/Skeletons';
import { PayoutBuilderDialog } from './PayoutBuilderDialog';

export interface ReadyToPayTabProps {
  canAct: boolean;
  onPayoutCreated: (response: AdminCreatePayoutResponse) => void;
  onOpenBooking: (bookingReference: string) => void;
}

const ReadyToPaySkeleton: React.FC = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading hosts ready to pay">
    <div className="p-4 sm:p-5 pm-card-solid flex flex-wrap items-center justify-between gap-3">
      <Skeleton className="h-5 w-64" />
      <Skeleton className="h-4 w-48" />
    </div>
    <div className="pm-table-card p-5 space-y-3">
      {Array.from({ length: 5 }).map((_, idx) => (
        <div key={idx} className="p-3.5 pm-inner flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Skeleton className="w-9 h-9 rounded-full" />
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
          <Skeleton className="h-5 w-24" />
        </div>
      ))}
    </div>
  </div>
);

export const ReadyToPayTab: React.FC<ReadyToPayTabProps> = ({
  canAct,
  onPayoutCreated,
  onOpenBooking,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [sortBy, setSortBy] = useState<AdminHostBalancesSortBy>(DEFAULT_HOST_BALANCES_SORT_BY);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(DEFAULT_HOST_BALANCES_SORT_ORDER);
  const [page, setPage] = useState(1);

  const [builderHost, setBuilderHost] = useState<AdminHostBalance | null>(null);

  // 400ms debounce for search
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

  const {
    data,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useAdminHostBalances({
    search: debouncedSearch || undefined,
    sortBy,
    sortOrder,
    page,
  });

  const handleSortFieldChange = (nextField: AdminHostBalancesSortBy) => {
    setSortBy(nextField);
    setSortOrder(getInitialSortOrderForHostBalancesField(nextField));
    setPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setPage(1);
  };

  const summary = data?.summary;
  const rows = data?.data || [];
  const totalPages = data?.totalPages || 1;
  const total = data?.total || 0;
  const errorStatus = (error as any)?.response?.status ?? (error as any)?.status;
  const isForbidden = isError && errorStatus === 403;
  const errorMessage = isError ? getErrorMessage(error) : null;

  return (
    <div className="space-y-4">
      {/* First load skeleton */}
      {isLoading && <ReadyToPaySkeleton />}

      {/* Blocking error */}
      {!isLoading && isError && errorMessage && (!data || isPlaceholderData) && (
        <ErrorState
          title={isForbidden ? 'Access Restricted' : 'Unable to Load Ready Balances'}
          message={errorMessage}
          onRetry={isForbidden ? undefined : () => refetch()}
        />
      )}

      {/* Main Content */}
      {!isLoading && !(isError && (!data || isPlaceholderData)) && (
        <>
          {/* Non-blocking background refresh error */}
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

          {/* Summary Strip */}
          {summary && (
            <section
              aria-labelledby="ready-summary-heading"
              className="pm-card-solid p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1.5 min-w-0">
                <h2 id="ready-summary-heading" className="type-card-title text-[var(--text)]">
                  Eligible host balances
                </h2>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] tabular-nums">
                  <span>
                    <strong className="text-[var(--text)] font-semibold">
                      {summary.totalHosts}
                    </strong>{' '}
                    {summary.totalHosts === 1 ? 'host' : 'hosts'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    <strong className="text-[var(--text)] font-semibold">
                      {summary.totalLines.toLocaleString('en-IN')}
                    </strong>{' '}
                    {summary.totalLines === 1 ? 'payment line' : 'payment lines'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Total ready:{' '}
                    <strong className="text-[var(--text)] font-bold">
                      {formatINR(summary.totalPayout)}
                    </strong>
                  </span>
                </div>
                <p className="text-xs text-[var(--text-muted)]">
                  Includes confirmed bookings on or before{' '}
                  <span className="font-medium text-[var(--text)]">
                    {formatRevenuePlainDate(summary.eligibleThroughDate)}
                  </span>{' '}
                  ({summary.settlementDelayDays}-day settlement window).
                </p>
                {summary.hostsWithoutAccount > 0 && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[var(--warn)] font-medium pt-0.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {summary.hostsWithoutAccount}{' '}
                      {summary.hostsWithoutAccount === 1 ? 'host has' : 'hosts have'} no payout
                      details yet.
                    </span>
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Filter & Sort Toolbar */}
          <div className="pm-card-solid p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0 max-w-md">
              <Search
                className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <label htmlFor="ready-host-search" className="sr-only">
                Search hosts ready to pay
              </label>
              <input
                id="ready-host-search"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search host by name, mobile, or email..."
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
                <label htmlFor="ready-sort-by" className="text-xs text-[var(--text-muted)] font-medium">
                  Sort by
                </label>
                <select
                  id="ready-sort-by"
                  value={sortBy}
                  onChange={(e) => handleSortFieldChange(e.target.value as AdminHostBalancesSortBy)}
                  className="pm-select !w-auto min-w-[155px] text-base sm:text-xs cursor-pointer"
                >
                  <option value="payout">Ready to pay</option>
                  <option value="host">Host name</option>
                  <option value="lines">Payment lines</option>
                  <option value="oldest">Oldest booking</option>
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
                aria-label="Refresh ready balances"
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

          {/* Empty State */}
          {rows.length === 0 ? (
            <EmptyState
              icon={Wallet}
              isFiltered={Boolean(debouncedSearch)}
              onClearFilters={() => {
                setSearchInput('');
                setDebouncedSearch('');
                setPage(1);
              }}
              title="Nothing is ready to pay out right now"
              description={
                summary
                  ? `No eligible unpaid bookings were found on or before ${formatRevenuePlainDate(
                      summary.eligibleThroughDate
                    )}.`
                  : 'All eligible host balances have already been grouped into payouts.'
              }
            />
          ) : (
            <div
              aria-busy={isFetching}
              className={`pm-table-card transition-opacity duration-200 ${
                isPlaceholderData || isFetching ? 'opacity-65' : 'opacity-100'
              }`}
            >
              {/* Mobile Card Stack (< 768px) */}
              <div className="md:hidden divide-y divide-[var(--hairline)]">
                {rows.map((row) => (
                  <div key={row.hostId} className="p-4 sm:p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar id={row.hostId} name={row.hostName} />
                        <div className="min-w-0">
                          <div className="font-semibold text-sm text-[var(--text)] truncate">
                            {row.hostName}
                          </div>
                          <div className="text-xs text-[var(--text-muted)] truncate">
                            {row.hostMobile || row.hostEmail || 'No contact on file'}
                          </div>
                        </div>
                      </div>
                      {!row.hasPayoutAccount && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[var(--warn-bg)] text-[var(--warn)] shrink-0">
                          <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                          <span>No payout details</span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 p-3 pm-inner text-xs">
                      <div>
                        <span className="text-[11px] text-[var(--text-subtle)] block">
                          Payment lines
                        </span>
                        <span className="font-semibold text-[var(--text)] tabular-nums">
                          {row.lines.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-[var(--text-subtle)] block">
                          Ready to pay
                        </span>
                        <span className="font-bold text-[var(--text)] tabular-nums text-sm">
                          {formatINR(row.payoutTotal)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[11px] text-[var(--text-subtle)] block">Base total</span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          {formatINR(row.baseTotal)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-[11px] text-[var(--text-subtle)] block">
                          Commission
                        </span>
                        <span className="text-[var(--text-muted)] tabular-nums">
                          -{formatINR(row.commissionTotal)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 pt-1">
                      <span className="text-xs text-[var(--text-muted)]">
                        Oldest: {formatRevenuePlainDate(row.oldestBookingDate)}
                      </span>
                      {canAct && (
                        <button
                          type="button"
                          onClick={() => setBuilderHost(row)}
                          disabled={!row.hasPayoutAccount}
                          title={
                            !row.hasPayoutAccount
                              ? 'This host has not added payout details'
                              : undefined
                          }
                          className="pm-btn-secondary-pill touch-manipulation"
                        >
                          Review and create payout
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table (>= 768px) */}
              <div className="hidden md:block overflow-x-auto">
                <table className="pm-table type-body">
                  <thead>
                    <tr>
                      <th className="py-3.5 px-4">Host</th>
                      <th className="py-3.5 px-4 text-right">Payment lines</th>
                      <th className="py-3.5 px-4 text-right">Base total</th>
                      <th className="py-3.5 px-4 text-right">Commission</th>
                      <th className="py-3.5 px-4 text-right">Ready to pay</th>
                      <th className="py-3.5 px-4">Oldest booking</th>
                      {canAct && <th className="py-3.5 px-4 text-right">Action</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.hostId}>
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar id={row.hostId} name={row.hostName} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-semibold text-[var(--text)]">
                                  {row.hostName}
                                </span>
                                {!row.hasPayoutAccount && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[var(--warn-bg)] text-[var(--warn)]">
                                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                                    <span>No payout details</span>
                                  </span>
                                )}
                              </div>
                              <div className="type-meta text-[var(--text-muted)]">
                                {row.hostMobile || row.hostEmail || '-'}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text)]">
                          {row.lines.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-muted)]">
                          {formatINR(row.baseTotal)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums text-[var(--text-muted)]">
                          -{formatINR(row.commissionTotal)}
                        </td>
                        <td className="py-3.5 px-4 text-right tabular-nums font-bold text-[var(--text)]">
                          {formatINR(row.payoutTotal)}
                        </td>
                        <td className="py-3.5 px-4 tabular-nums text-[var(--text-muted)]">
                          {formatRevenuePlainDate(row.oldestBookingDate)}
                        </td>
                        {canAct && (
                          <td className="py-3.5 px-4 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setBuilderHost(row)}
                              disabled={!row.hasPayoutAccount}
                              title={
                                !row.hasPayoutAccount
                                  ? 'This host has not added payout details'
                                  : undefined
                              }
                              className="pm-btn-secondary-pill"
                            >
                              Review and create payout
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Pagination */}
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

      {/* Payout Builder Dialog */}
      <PayoutBuilderDialog
        host={builderHost}
        eligibleThroughDate={summary?.eligibleThroughDate || ''}
        isOpen={Boolean(builderHost)}
        onClose={() => setBuilderHost(null)}
        onCreated={onPayoutCreated}
        onOpenBooking={onOpenBooking}
      />
    </div>
  );
};
