import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, ExternalLink, Loader2, X } from 'lucide-react';
import {
  AdminCreatePayoutResponse,
  AdminHostBalance,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { useAdminHostBalanceLines, useCreatePayouts } from '../../hooks/useAdminRevenue';
import {
  formatINR,
  formatRevenuePlainDate,
  getPayoutPaymentTypeLabel,
} from '../../utils/revenue';
import { ConfirmDialog } from '../ConfirmDialog';
import { ErrorState } from '../common/ErrorState';
import { Pagination } from '../common/Pagination';
import { Skeleton } from '../common/Skeletons';

export interface PayoutBuilderDialogProps {
  host: AdminHostBalance | null;
  eligibleThroughDate: string;
  isOpen: boolean;
  onClose: () => void;
  onCreated: (response: AdminCreatePayoutResponse) => void;
  onOpenBooking: (bookingReference: string) => void;
}

function roundCurrency(val: number): number {
  return Math.max(0, Math.round(val * 100) / 100);
}

export const PayoutBuilderDialog: React.FC<PayoutBuilderDialogProps> = ({
  host,
  eligibleThroughDate,
  isOpen,
  onClose,
  onCreated,
  onOpenBooking,
}) => {
  const titleId = useId();
  const throughDateId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const [throughDate, setThroughDate] = useState<string>(eligibleThroughDate || '');
  const [page, setPage] = useState<number>(1);
  // Tracks excluded payment IDs -> hostPayout so selections survive pagination
  const [deselected, setDeselected] = useState<Map<string, number>>(() => new Map());
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState<boolean>(false);

  const createMutation = useCreatePayouts();

  // Reset state whenever modal opens for a host
  useEffect(() => {
    if (isOpen && host) {
      previouslyFocusedRef.current = document.activeElement as HTMLElement;
      setThroughDate(eligibleThroughDate || '');
      setPage(1);
      setDeselected(new Map());
      setSubmitError(null);
      setConfirmOpen(false);
      const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);
      return () => window.clearTimeout(timer);
    }
    if (!isOpen && previouslyFocusedRef.current) {
      previouslyFocusedRef.current.focus();
      previouslyFocusedRef.current = null;
    }
  }, [isOpen, host?.hostId, eligibleThroughDate]);

  // Esc key closes builder when confirmation dialog is not open
  useEffect(() => {
    if (!isOpen || confirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !createMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmOpen, createMutation.isPending, onClose]);

  const {
    data,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useAdminHostBalanceLines(
    host?.hostId ?? null,
    { throughDate: throughDate || undefined, page },
    isOpen && Boolean(host?.hostId)
  );

  // Sync default throughDate if server returns one and local state is empty
  useEffect(() => {
    if (isOpen && !throughDate && data?.throughDate) {
      setThroughDate(data.throughDate);
    }
  }, [isOpen, throughDate, data?.throughDate]);

  const rows = data?.data || [];
  const serverMaxDate = data?.eligibleThroughDate || eligibleThroughDate || '';
  const totalLines = data?.totalLines ?? 0;
  const totalPayout = data?.totalPayout ?? 0;
  const totalPages = data?.totalPages ?? 1;
  const total = data?.total ?? 0;

  const excludedSum = useMemo(() => {
    let sum = 0;
    deselected.forEach((amount) => {
      sum += amount;
    });
    return sum;
  }, [deselected]);

  const selectedCount = Math.max(0, totalLines - deselected.size);
  const excludedCount = deselected.size;
  const selectedAmount = roundCurrency(totalPayout - excludedSum);

  if (!isOpen || !host) return null;

  const handleDateChange = (nextDate: string) => {
    const clamped =
      serverMaxDate && nextDate && nextDate > serverMaxDate ? serverMaxDate : nextDate;
    setThroughDate(clamped);
    setPage(1);
    setDeselected(new Map());
    setSubmitError(null);
  };

  const toggleLine = (paymentId: string, hostPayout: number) => {
    setDeselected((prev) => {
      const next = new Map(prev);
      if (next.has(paymentId)) {
        next.delete(paymentId);
      } else {
        next.set(paymentId, hostPayout);
      }
      return next;
    });
    setSubmitError(null);
  };

  const handleDeselectAllOnPage = () => {
    setDeselected((prev) => {
      const next = new Map(prev);
      for (const row of rows) {
        next.set(row.paymentId, row.hostPayout);
      }
      return next;
    });
    setSubmitError(null);
  };

  const handleSelectAllOnPage = () => {
    setDeselected((prev) => {
      const next = new Map(prev);
      for (const row of rows) {
        next.delete(row.paymentId);
      }
      return next;
    });
    setSubmitError(null);
  };

  const allOnPageSelected = rows.length > 0 && rows.every((r) => !deselected.has(r.paymentId));
  const noneOnPageSelected = rows.length > 0 && rows.every((r) => deselected.has(r.paymentId));

  const isBusy = createMutation.isPending;
  const canCreate = !isLoading && !isError && selectedCount > 0 && !isBusy;

  const handleConfirmCreate = async () => {
    if (!host) return;
    setSubmitError(null);
    try {
      const res = await createMutation.mutateAsync({
        hostId: host.hostId,
        throughDate: throughDate || data?.throughDate || undefined,
        excludedPaymentIds: Array.from(deselected.keys()),
        expectedAmount: selectedAmount,
      });
      setConfirmOpen(false);
      onCreated(res);
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setSubmitError(message);
      setConfirmOpen(false);
      refetch();
      throw err;
    }
  };

  const bookingWord = (count: number) => (count === 1 ? 'booking' : 'bookings');

  const modal = (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 pm-overlay transition-opacity"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isBusy && !confirmOpen) {
            onClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="w-full h-full sm:h-auto sm:max-h-[90vh] sm:max-w-5xl pm-dialog text-[var(--text)] rounded-none sm:rounded-[28px] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Sticky Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-[var(--hairline)] bg-[var(--card-solid)] shrink-0 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 id={titleId} className="type-card-title text-[var(--text)] truncate">
                  {host.hostName}
                </h2>
                <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5 truncate">
                  {host.hostMobile || host.hostEmail || 'No contact on file'}
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                disabled={isBusy}
                aria-label="Close payout builder"
                className="pm-btn-ghost-pill !px-0 w-[44px] !min-h-[44px] shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div
              role="note"
              className="p-3 pm-alert-warn flex items-start gap-2.5 text-xs leading-relaxed"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <p>
                Check the bookings carefully before creating this payout. Once bookings are added to a payout they cannot be taken out again. Bookings you deselect now stay in Ready to pay and can go into a later payout.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div className="space-y-1">
                <label
                  htmlFor={throughDateId}
                  className="block text-xs font-medium text-[var(--text)]"
                >
                  Bookings up to
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    id={throughDateId}
                    type="date"
                    value={throughDate}
                    max={serverMaxDate || undefined}
                    onChange={(e) => handleDateChange(e.target.value)}
                    disabled={isBusy}
                    className="pm-input !w-auto text-base sm:text-xs tabular-nums"
                  />
                  <span className="text-xs text-[var(--text-muted)]">
                    Only bookings up to this date are listed
                  </span>
                </div>
              </div>

              {rows.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleDeselectAllOnPage}
                    disabled={noneOnPageSelected || isBusy}
                    className="pm-btn-secondary-pill !min-h-[36px] !px-3 text-xs touch-manipulation"
                  >
                    Deselect all on this page
                  </button>
                  <button
                    type="button"
                    onClick={handleSelectAllOnPage}
                    disabled={allOnPageSelected || isBusy}
                    className="pm-btn-secondary-pill !min-h-[36px] !px-3 text-xs touch-manipulation"
                  >
                    Select all on this page
                  </button>
                </div>
              )}
            </div>

            {/* Summary Strip */}
            {!isLoading && !isError && data && (
              <div className="p-3 pm-inner flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                <span className="font-semibold text-[var(--text)] tabular-nums">
                  Selected {selectedCount} of {totalLines} bookings - {formatINR(selectedAmount)}
                </span>
                {excludedCount > 0 && (
                  <span className="text-xs text-[var(--text-muted)] tabular-nums">
                    {excludedCount} excluded ({formatINR(roundCurrency(excludedSum))})
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {submitError && (
              <div role="alert" className="pm-alert-bad p-3.5 text-xs font-medium">
                {submitError}
              </div>
            )}

            {isLoading && (
              <div className="space-y-3" aria-busy="true" aria-label="Loading host bookings">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 w-full rounded-[14px]" />
                ))}
              </div>
            )}

            {!isLoading && isError && (
              <ErrorState
                title="Unable to Load Ready Bookings"
                message={getErrorMessage(error)}
                onRetry={() => refetch()}
              />
            )}

            {!isLoading && !isError && data && rows.length === 0 && (
              <div className="p-8 pm-inner text-center text-sm text-[var(--text-muted)]">
                No ready bookings found on or before{' '}
                {throughDate ? formatRevenuePlainDate(throughDate) : 'this date'}.
              </div>
            )}

            {!isLoading && !isError && data && rows.length > 0 && (
              <div
                aria-busy={isFetching}
                className={`space-y-4 transition-opacity duration-200 ${
                  isPlaceholderData || isFetching ? 'opacity-65' : 'opacity-100'
                }`}
              >
                {/* Mobile Card Stack (< 768px) */}
                <div className="md:hidden space-y-2.5">
                  {rows.map((row) => {
                    const isIncluded = !deselected.has(row.paymentId);
                    const spaceLabel = row.spaceCity
                      ? `${row.spaceTitle} - ${row.spaceCity}`
                      : row.spaceTitle;
                    return (
                      <div
                        key={row.paymentId}
                        className={`p-3.5 pm-inner space-y-2 text-xs transition-opacity ${
                          isIncluded ? 'opacity-100' : 'opacity-50'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <label className="flex items-start gap-2.5 cursor-pointer min-w-0">
                            <input
                              type="checkbox"
                              checked={isIncluded}
                              onChange={() => toggleLine(row.paymentId, row.hostPayout)}
                              aria-label={`Include booking ${row.bookingReference}`}
                              className="mt-0.5 h-4 w-4 accent-[var(--accent)] cursor-pointer shrink-0"
                            />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  onOpenBooking(row.bookingReference);
                                }}
                                className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 cursor-pointer"
                              >
                                <span>{row.bookingReference}</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </button>
                              <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                {formatRevenuePlainDate(row.bookingDate)} ·{' '}
                                {getPayoutPaymentTypeLabel(row.paymentType)}
                              </div>
                            </div>
                          </label>
                          <div className="text-right shrink-0">
                            <span className="text-[10.5px] text-[var(--text-subtle)] block">
                              Host payout
                            </span>
                            <span className="font-bold text-sm text-[var(--text)] tabular-nums">
                              {formatINR(row.hostPayout)}
                            </span>
                          </div>
                        </div>

                        <div className="text-[var(--text)] font-medium truncate pl-6">
                          {spaceLabel}
                        </div>

                        <div className="flex items-center justify-between pl-6 text-[11px] text-[var(--text-muted)] tabular-nums">
                          <span>Base {formatINR(row.basePrice)}</span>
                          <span>Commission -{formatINR(row.hostCommission)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Desktop Table (>= 768px) */}
                <div className="hidden md:block overflow-x-auto border border-[var(--hairline)] rounded-[18px]">
                  <table className="pm-table text-xs">
                    <thead>
                      <tr>
                        <th className="py-3 px-3 w-10">
                          <span className="sr-only">Include</span>
                        </th>
                        <th className="py-3 px-3">Booking</th>
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Space</th>
                        <th className="py-3 px-3">Type</th>
                        <th className="py-3 px-3 text-right">Base</th>
                        <th className="py-3 px-3 text-right">Commission</th>
                        <th className="py-3 px-3 text-right">Host payout</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row) => {
                        const isIncluded = !deselected.has(row.paymentId);
                        const spaceLabel = row.spaceCity
                          ? `${row.spaceTitle} - ${row.spaceCity}`
                          : row.spaceTitle;
                        return (
                          <tr
                            key={row.paymentId}
                            className={`transition-opacity ${
                              isIncluded ? 'opacity-100' : 'opacity-50'
                            }`}
                          >
                            <td className="py-3 px-3">
                              <input
                                type="checkbox"
                                checked={isIncluded}
                                onChange={() => toggleLine(row.paymentId, row.hostPayout)}
                                aria-label={`Include booking ${row.bookingReference}`}
                                className="h-4 w-4 accent-[var(--accent)] cursor-pointer"
                              />
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onOpenBooking(row.bookingReference)}
                                className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                              >
                                <span>{row.bookingReference}</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </button>
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                              {formatRevenuePlainDate(row.bookingDate)}
                            </td>
                            <td className="py-3 px-3 max-w-[240px] truncate text-[var(--text)]" title={spaceLabel}>
                              {spaceLabel}
                            </td>
                            <td className="py-3 px-3 whitespace-nowrap text-[var(--text-muted)]">
                              {getPayoutPaymentTypeLabel(row.paymentType)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                              {formatINR(row.basePrice)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                              -{formatINR(row.hostCommission)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap tabular-nums font-bold text-[var(--text)]">
                              {formatINR(row.hostPayout)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <Pagination
                  page={page}
                  totalPages={totalPages}
                  total={total}
                  itemLabel="bookings"
                  onPageChange={(nextPage) => setPage(nextPage)}
                  compact
                  hideIfSinglePage
                />
              </div>
            )}
          </div>

          {/* Sticky Footer */}
          <div className="px-4 sm:px-6 py-4 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0 space-y-2">
            <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs text-[var(--text-muted)]">
                Deselected bookings stay in Ready to pay and can go into a later payout.
              </p>
              <div className="flex items-center justify-end gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={onClose}
                  disabled={isBusy}
                  className="pm-btn-secondary-pill touch-manipulation"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={!canCreate}
                  className="pm-btn-primary-pill touch-manipulation"
                >
                  {isBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>Create payout of {formatINR(selectedAmount)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Dialog */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmCreate}
        title={`Create payout for ${host.hostName}?`}
        description={`Create a pending payout of ${formatINR(selectedAmount)} for ${selectedCount} ${bookingWord(
          selectedCount
        )} of ${host.hostName}? ${excludedCount} ${bookingWord(
          excludedCount
        )} are left out and stay in Ready to pay. No money moves until you mark the payout as paid after transferring it. Bookings in a payout can't be removed later.`}
        confirmLabel={`Create payout of ${formatINR(selectedAmount)}`}
        variant="primary"
        isLoading={isBusy}
      />
    </>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
