import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  PauseCircle,
  PlayCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  AdminPayoutAccount,
  AdminPayoutDetail,
  AdminPayoutListItem,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { PayoutStatus } from '../../constants/statuses';
import { revenueService } from '../../services/revenueService';
import { useAdminPayoutDetail, useAdminPayoutItems } from '../../hooks/useAdminRevenue';
import {
  formatAccountNumberGroups,
  formatINR,
  formatRevenueIstDateTime,
  formatRevenuePlainDate,
  getPaymentMethodLabel,
  getPayoutPaymentTypeLabel,
  getPayoutStatusMeta,
  isAccountRecentlyUpdated,
} from '../../utils/revenue';
import { Avatar } from '../common/Avatar';
import { ErrorState } from '../common/ErrorState';
import { Pagination } from '../common/Pagination';
import { Skeleton } from '../common/Skeletons';
import { StatusIndicator } from '../common/StatusIndicator';

export interface PayoutDetailDrawerProps {
  payoutId: string | null;
  canAct: boolean;
  onClose: () => void;
  onOpenBooking: (bookingReference: string) => void;
  onMarkPaid: (payout: AdminPayoutDetail | AdminPayoutListItem) => void;
  onHold: (payout: AdminPayoutDetail | AdminPayoutListItem) => void;
  onRelease: (payout: AdminPayoutDetail | AdminPayoutListItem) => void;
}

export const PayoutDetailDrawer: React.FC<PayoutDetailDrawerProps> = ({
  payoutId,
  canAct,
  onClose,
  onOpenBooking,
  onMarkPaid,
  onHold,
  onRelease,
}) => {
  const isOpen = Boolean(payoutId);
  const titleId = useId();
  const drawerRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const [itemsPage, setItemsPage] = useState(1);

  // Payout account state: held in component state only, never cached in query cache or storage
  const [revealedAccount, setRevealedAccount] = useState<AdminPayoutAccount | null>(null);
  const [isLoadingAccount, setIsLoadingAccount] = useState(false);
  const [accountError, setAccountError] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const accountAbortRef = useRef<AbortController | null>(null);

  const {
    data: detail,
    isLoading: isDetailLoading,
    isError: isDetailError,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminPayoutDetail(payoutId, isOpen);

  const {
    data: itemsData,
    isLoading: isItemsLoading,
    isFetching: isItemsFetching,
    isError: isItemsError,
    error: itemsError,
    refetch: refetchItems,
  } = useAdminPayoutItems(payoutId, itemsPage, isOpen);

  // Reset pagination and wipe revealed bank details whenever payoutId changes or drawer closes
  useEffect(() => {
    setItemsPage(1);
    setRevealedAccount(null);
    setAccountError(null);
    setIsLoadingAccount(false);
    setCopiedField(null);
    accountAbortRef.current?.abort();
    accountAbortRef.current = null;
  }, [payoutId]);

  // Auto-hide revealed bank details after 60 seconds
  useEffect(() => {
    if (!revealedAccount) return;
    const timer = window.setTimeout(() => {
      setRevealedAccount(null);
    }, 60000);
    return () => window.clearTimeout(timer);
  }, [revealedAccount]);

  // Clear copy indicator
  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  // Focus restoration & Esc + focus trap
  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement;
    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusable = drawerRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocusedRef.current) {
        previouslyFocusedRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen || !payoutId) return null;

  const handleRevealBankDetails = async () => {
    if (!payoutId || isLoadingAccount) return;
    accountAbortRef.current?.abort();
    const controller = new AbortController();
    accountAbortRef.current = controller;

    setIsLoadingAccount(true);
    setAccountError(null);

    try {
      const account = await revenueService.getAdminPayoutAccount(payoutId, controller.signal);
      if (!controller.signal.aborted) {
        setRevealedAccount(account);
      }
    } catch (err: any) {
      if (controller.signal.aborted) return;
      setAccountError(getErrorMessage(err));
    } finally {
      if (!controller.signal.aborted) {
        setIsLoadingAccount(false);
      }
    }
  };

  const handleHideBankDetails = () => {
    accountAbortRef.current?.abort();
    setRevealedAccount(null);
    setAccountError(null);
  };

  const handleCopy = async (field: string, value: string | null | undefined) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const statusMeta = detail ? getPayoutStatusMeta(detail.status) : null;
  const showBankSection =
    Boolean(detail) &&
    canAct &&
    (detail!.status === PayoutStatus.pending || detail!.status === PayoutStatus.onhold);
  const accountRecentlyUpdated = detail
    ? isAccountRecentlyUpdated(detail.accountUpdatedAt, detail.createdAt)
    : false;
  const detailErrorStatus = (detailError as any)?.response?.status ?? (detailError as any)?.status;
  const isDetailForbidden = isDetailError && detailErrorStatus === 403;
  const detailErrorMessage = isDetailError ? getErrorMessage(detailError) : null;
  const itemsErrorMessage = isItemsError ? getErrorMessage(itemsError) : null;

  const drawer = (
    <div
      className="fixed inset-0 z-50 pm-overlay flex justify-end transition-opacity"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full sm:max-w-[720px] h-full bg-[var(--card-solid)] text-[var(--text)] border-l border-[var(--hairline)] shadow-[var(--shadow-float)] flex flex-col overflow-hidden animate-in slide-in-from-right duration-200"
      >
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--hairline)] flex items-center justify-between gap-3 shrink-0 bg-[var(--card-solid)]">
          <div className="min-w-0 flex items-center gap-3 flex-wrap">
            <h2
              id={titleId}
              className="type-card-title text-[var(--text)] font-mono truncate"
            >
              {detail?.payoutReference || 'Payout details'}
            </h2>
            {statusMeta && (
              <StatusIndicator label={statusMeta.label} tone={statusMeta.tone} />
            )}
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close payout details"
            className="pm-btn-ghost-pill !px-0 w-[44px] !min-h-[44px] shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5">
          {isDetailLoading && (
            <div className="space-y-4" aria-busy="true" aria-label="Loading payout details">
              <Skeleton className="h-24 w-full rounded-[18px]" />
              <Skeleton className="h-32 w-full rounded-[18px]" />
              <Skeleton className="h-44 w-full rounded-[18px]" />
            </div>
          )}

          {!isDetailLoading && isDetailError && detailErrorMessage && (
            <ErrorState
              title="Unable to Load Payout Details"
              message={detailErrorMessage}
              onRetry={isDetailForbidden ? undefined : () => refetchDetail()}
            />
          )}

          {!isDetailLoading && !isDetailError && detail && (
            <>
              {/* Cancelled booking warning */}
              {detail.hasCancelledBookings && (
                <div role="alert" className="pm-alert-warn p-4 flex items-start gap-3 text-xs">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <div className="space-y-1">
                    <div className="font-semibold">
                      Includes {detail.cancelledBookingsCount} cancelled{' '}
                      {detail.cancelledBookingsCount === 1 ? 'booking' : 'bookings'}
                    </div>
                    <p className="leading-relaxed">
                      One or more bookings in this batch were cancelled after eligibility. Review the payment lines below and put this payout on hold before transferring funds.
                    </p>
                  </div>
                </div>
              )}

              {/* Host & Financial Totals */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 pm-inner space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    Host
                  </div>
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar id={detail.hostId} name={detail.hostName} size="drawer" />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text)] truncate">
                        {detail.hostName}
                      </div>
                      {detail.hostMobile && (
                        <div className="text-xs text-[var(--text-muted)] font-mono truncate">
                          {detail.hostMobile}
                        </div>
                      )}
                      {detail.hostEmail && (
                        <div className="text-xs text-[var(--text-muted)] truncate">
                          {detail.hostEmail}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="p-4 pm-inner space-y-2 text-xs">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                    Settlement breakdown
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Payment lines</span>
                    <span className="font-semibold text-[var(--text)] tabular-nums">
                      {detail.linesCount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Eligible through</span>
                    <span className="font-medium text-[var(--text)] tabular-nums">
                      {formatRevenuePlainDate(detail.throughDate)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Base total</span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {formatINR(detail.baseTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--text-muted)]">Platform commission</span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      -{formatINR(detail.commissionTotal)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[var(--hairline)] flex justify-between gap-2 items-baseline">
                    <span className="font-semibold text-[var(--text)]">Net payout</span>
                    <span className="font-bold text-base text-[var(--text)] tabular-nums">
                      {formatINR(detail.amount)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Audit Trail */}
              <div className="p-4 pm-inner space-y-2.5 text-xs">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
                  Audit trail
                </div>
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="text-[var(--text-muted)]">Created</span>
                  <span className="text-[var(--text)] tabular-nums">
                    {formatRevenueIstDateTime(detail.createdAt)}
                    {detail.createdByName ? ` · by ${detail.createdByName}` : ''}
                  </span>
                </div>
                {detail.heldAt && (
                  <div className="pt-2 border-t border-[var(--hairline)] space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-[var(--warn)] font-medium">Put on hold</span>
                      <span className="text-[var(--text)] tabular-nums">
                        {formatRevenueIstDateTime(detail.heldAt)}
                        {detail.heldByName ? ` · by ${detail.heldByName}` : ''}
                      </span>
                    </div>
                    {detail.holdReason && (
                      <div className="text-[var(--text-muted)]">Reason: {detail.holdReason}</div>
                    )}
                  </div>
                )}
                {detail.releasedAt && (
                  <div className="pt-2 border-t border-[var(--hairline)] space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-[var(--text-muted)] font-medium">Hold released</span>
                      <span className="text-[var(--text)] tabular-nums">
                        {formatRevenueIstDateTime(detail.releasedAt)}
                        {detail.releasedByName ? ` · by ${detail.releasedByName}` : ''}
                      </span>
                    </div>
                    {detail.releaseNote && (
                      <div className="text-[var(--text-muted)]">Note: {detail.releaseNote}</div>
                    )}
                  </div>
                )}
                {detail.paidAt && (
                  <div className="pt-2 border-t border-[var(--hairline)] space-y-1">
                    <div className="flex flex-wrap justify-between gap-2">
                      <span className="text-[var(--ok)] font-medium">Marked as paid</span>
                      <span className="text-[var(--text)] tabular-nums">
                        {formatRevenueIstDateTime(detail.paidAt)}
                        {detail.paidByName ? ` · by ${detail.paidByName}` : ''}
                      </span>
                    </div>
                    <div className="text-[var(--text-muted)]">
                      Method: <strong className="text-[var(--text)]">{getPaymentMethodLabel(detail.paymentMethod)}</strong>
                      {detail.paymentReference ? (
                        <>
                          {' · Reference: '}
                          <span className="font-mono text-[var(--text)]">{detail.paymentReference}</span>
                        </>
                      ) : null}
                    </div>
                    {detail.paymentNote && (
                      <div className="text-[var(--text-muted)]">Note: {detail.paymentNote}</div>
                    )}
                  </div>
                )}
              </div>

              {/* Payout Account Section (superadmin & finance only, pending or onhold only) */}
              {showBankSection && (
                <section aria-labelledby="payout-account-heading" className="p-4 pm-inner space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3
                      id="payout-account-heading"
                      className="text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]"
                    >
                      Host payout account
                    </h3>
                    {revealedAccount ? (
                      <button
                        type="button"
                        onClick={handleHideBankDetails}
                        className="pm-btn-ghost-pill !min-h-[36px] !px-3 text-xs"
                      >
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Hide details</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleRevealBankDetails}
                        disabled={isLoadingAccount}
                        className="pm-btn-secondary-pill !min-h-[38px] !px-3.5 text-xs"
                      >
                        {isLoadingAccount ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                        )}
                        <span>Show bank details</span>
                      </button>
                    )}
                  </div>

                  {accountRecentlyUpdated && (
                    <div className="pm-alert-warn p-3 text-xs flex items-start gap-2">
                      <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Host payout details were updated recently ({formatRevenueIstDateTime(detail.accountUpdatedAt)}). Verify carefully before initiating a transfer.
                      </span>
                    </div>
                  )}

                  {accountError && (
                    <div role="alert" className="pm-alert-bad p-3 text-xs">
                      {accountError}
                    </div>
                  )}

                  {!revealedAccount && !accountError && (
                    <p className="text-xs text-[var(--text-muted)]">
                      Bank account and UPI details are hidden by default for security. Reveal only when verifying a transfer.
                    </p>
                  )}

                  {revealedAccount && (
                    <div className="space-y-3 pt-1">
                      <p className="text-[11px] font-medium text-[var(--text-subtle)]">
                        Viewing bank details is recorded. Auto-hides after 60 seconds.
                      </p>

                      {!revealedAccount.hasAccount ? (
                        <div className="pm-alert-warn p-3 text-xs">
                          This host has not added payout details yet.
                        </div>
                      ) : (
                        <div className="space-y-2.5 text-xs bg-[var(--card-solid)] p-3.5 rounded-[14px] border border-[var(--hairline)]">
                          {revealedAccount.accountHolderName && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[var(--text-muted)]">Account holder</span>
                              <span className="font-semibold text-[var(--text)] text-right">
                                {revealedAccount.accountHolderName}
                              </span>
                            </div>
                          )}

                          {revealedAccount.bankName && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[var(--text-muted)]">Bank name</span>
                              <span className="font-medium text-[var(--text)] text-right">
                                {revealedAccount.bankName}
                              </span>
                            </div>
                          )}

                          {revealedAccount.accountNumber && (
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[var(--text-muted)]">Account number</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[var(--text)] tracking-wide">
                                  {formatAccountNumberGroups(revealedAccount.accountNumber)}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy('accountNumber', revealedAccount.accountNumber)}
                                  className="pm-btn-ghost-pill !min-h-[32px] !px-2.5 text-[11px]"
                                  aria-label="Copy account number"
                                >
                                  {copiedField === 'accountNumber' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[var(--ok)]" aria-hidden="true" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {revealedAccount.ifscCode && (
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[var(--text-muted)]">IFSC code</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[var(--text)]">
                                  {revealedAccount.ifscCode}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy('ifsc', revealedAccount.ifscCode)}
                                  className="pm-btn-ghost-pill !min-h-[32px] !px-2.5 text-[11px]"
                                  aria-label="Copy IFSC code"
                                >
                                  {copiedField === 'ifsc' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[var(--ok)]" aria-hidden="true" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {revealedAccount.upiId && (
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="text-[var(--text-muted)]">UPI ID</span>
                              <div className="flex items-center gap-2">
                                <span className="font-mono font-bold text-[var(--text)]">
                                  {revealedAccount.upiId}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopy('upi', revealedAccount.upiId)}
                                  className="pm-btn-ghost-pill !min-h-[32px] !px-2.5 text-[11px]"
                                  aria-label="Copy UPI ID"
                                >
                                  {copiedField === 'upi' ? (
                                    <>
                                      <Check className="w-3 h-3 text-[var(--ok)]" aria-hidden="true" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" aria-hidden="true" />
                                      <span>Copy</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            </div>
                          )}

                          {revealedAccount.panMasked && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[var(--text-muted)]">PAN</span>
                              <span className="font-mono font-semibold text-[var(--text)]">
                                {revealedAccount.panMasked}
                              </span>
                            </div>
                          )}

                          {revealedAccount.accountUpdatedAt && (
                            <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between gap-2 text-[11px] text-[var(--text-subtle)]">
                              <span>Account updated</span>
                              <span className="tabular-nums">
                                {formatRevenueIstDateTime(revealedAccount.accountUpdatedAt)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}

              {/* Included Payment Lines */}
              <section aria-labelledby="payout-items-heading" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 id="payout-items-heading" className="text-sm font-semibold text-[var(--text)]">
                    Included payment lines
                  </h3>
                  {itemsData && (
                    <span className="text-xs text-[var(--text-muted)] tabular-nums">
                      {itemsData.total.toLocaleString('en-IN')}{' '}
                      {itemsData.total === 1 ? 'line' : 'lines'}
                    </span>
                  )}
                </div>

                {isItemsLoading && (
                  <div className="space-y-2">
                    {Array.from({ length: 3 }).map((_, idx) => (
                      <Skeleton key={idx} className="h-14 w-full rounded-[14px]" />
                    ))}
                  </div>
                )}

                {!isItemsLoading && isItemsError && itemsErrorMessage && (
                  <ErrorState
                    title="Unable to Load Payment Lines"
                    message={itemsErrorMessage}
                    onRetry={() => refetchItems()}
                  />
                )}

                {!isItemsLoading && !isItemsError && itemsData && (
                  <div className={`space-y-3 ${isItemsFetching ? 'opacity-65' : ''}`}>
                    {itemsData.data.length === 0 ? (
                      <div className="p-4 pm-inner text-xs text-[var(--text-muted)] text-center">
                        No payment lines linked to this payout.
                      </div>
                    ) : (
                      <>
                        {/* Mobile cards (< 640px) */}
                        <div className="sm:hidden space-y-2.5">
                          {itemsData.data.map((item) => (
                            <div key={item.id} className="p-3.5 pm-inner space-y-2 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenBooking(item.bookingReference)}
                                  className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 cursor-pointer"
                                >
                                  <span>{item.bookingReference}</span>
                                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                </button>
                                <span className="text-[11px] font-medium text-[var(--text-muted)]">
                                  {getPayoutPaymentTypeLabel(item.paymentType)}
                                </span>
                              </div>
                              <div className="text-[var(--text)] font-medium truncate">
                                {item.spaceTitle}
                              </div>
                              <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] tabular-nums">
                                <span>{formatRevenuePlainDate(item.bookingDate)}</span>
                                <span>
                                  Base {formatINR(item.baseAmount)} · Fee{' '}
                                  {item.commissionPercent != null
                                    ? `${item.commissionPercent}%`
                                    : formatINR(item.commissionAmount)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between pt-1 border-t border-[var(--hairline)]">
                                {item.isBookingCancelled ? (
                                  <span className="text-[11px] font-medium text-[var(--warn)]">
                                    Cancelled booking
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-[var(--text-subtle)]">
                                    Host payout
                                  </span>
                                )}
                                <span className="font-bold text-[var(--text)] tabular-nums">
                                  {formatINR(item.hostPayoutAmount)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Desktop table (>= 640px) */}
                        <div className="hidden sm:block overflow-x-auto border border-[var(--hairline)] rounded-[18px]">
                          <table className="pm-table text-xs">
                            <thead>
                              <tr>
                                <th className="py-2.5 px-3">Booking</th>
                                <th className="py-2.5 px-3">Type</th>
                                <th className="py-2.5 px-3">Date</th>
                                <th className="py-2.5 px-3">Space</th>
                                <th className="py-2.5 px-3 text-right">Base</th>
                                <th className="py-2.5 px-3 text-right">Commission</th>
                                <th className="py-2.5 px-3 text-right">Host payout</th>
                              </tr>
                            </thead>
                            <tbody>
                              {itemsData.data.map((item) => (
                                <tr key={item.id}>
                                  <td className="py-2.5 px-3 whitespace-nowrap">
                                    <button
                                      type="button"
                                      onClick={() => onOpenBooking(item.bookingReference)}
                                      className="inline-flex items-center gap-1 font-mono font-bold text-[var(--text)] underline underline-offset-4 hover:opacity-80 cursor-pointer"
                                    >
                                      <span>{item.bookingReference}</span>
                                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                    </button>
                                    {item.isBookingCancelled && (
                                      <div className="text-[10.5px] font-medium text-[var(--warn)] mt-0.5">
                                        Cancelled
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap text-[var(--text-muted)]">
                                    {getPayoutPaymentTypeLabel(item.paymentType)}
                                  </td>
                                  <td className="py-2.5 px-3 whitespace-nowrap tabular-nums text-[var(--text-muted)]">
                                    {formatRevenuePlainDate(item.bookingDate)}
                                  </td>
                                  <td className="py-2.5 px-3 max-w-[160px] truncate text-[var(--text)]">
                                    {item.spaceTitle}
                                  </td>
                                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                                    {formatINR(item.baseAmount)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                                    -{formatINR(item.commissionAmount)}
                                    {item.commissionPercent != null
                                      ? ` (${item.commissionPercent}%)`
                                      : ''}
                                  </td>
                                  <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[var(--text)]">
                                    {formatINR(item.hostPayoutAmount)}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <Pagination
                          page={itemsPage}
                          totalPages={itemsData.totalPages}
                          total={itemsData.total}
                          onPageChange={(nextPage) => setItemsPage(nextPage)}
                          compact
                          hideIfSinglePage
                        />
                      </>
                    )}
                  </div>
                )}
              </section>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 sm:px-6 py-4 border-t border-[var(--hairline)] bg-[var(--card-solid)] flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {canAct && detail?.status === PayoutStatus.pending && (
              <>
                <button
                  type="button"
                  onClick={() => onMarkPaid(detail)}
                  className="pm-btn-primary-pill touch-manipulation"
                >
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                  <span>Mark as paid</span>
                </button>
                <button
                  type="button"
                  onClick={() => onHold(detail)}
                  className="pm-btn-secondary-pill touch-manipulation"
                >
                  <PauseCircle className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
                  <span>Put on hold</span>
                </button>
              </>
            )}

            {canAct && detail?.status === PayoutStatus.onhold && (
              <button
                type="button"
                onClick={() => onRelease(detail)}
                className="pm-btn-secondary-pill touch-manipulation"
              >
                <PlayCircle className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
                <span>Release hold</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="pm-btn-ghost-pill touch-manipulation ml-auto"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(drawer, document.body) : drawer;
};
