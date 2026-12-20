import React, { useEffect, useId, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Loader2, ShieldAlert, X } from 'lucide-react';
import {
  AdminPayoutDetail,
  AdminPayoutListItem,
  AdminPayoutPaymentMethod,
} from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { useAdminPayoutDetail, useMarkPayoutPaid } from '../../hooks/useAdminRevenue';
import {
  formatINR,
  formatRevenueIstDateTime,
  isAccountRecentlyUpdated,
  validateMarkPaidNote,
  validateMarkPaidReference,
} from '../../utils/revenue';
import { ConfirmDialog } from '../ConfirmDialog';

export interface MarkPayoutPaidDialogProps {
  payout: AdminPayoutListItem | AdminPayoutDetail | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: AdminPayoutDetail) => void;
  onErrorToast: (message: string) => void;
}

export const MarkPayoutPaidDialog: React.FC<MarkPayoutPaidDialogProps> = ({
  payout,
  isOpen,
  onClose,
  onSuccess,
  onErrorToast,
}) => {
  const [paymentMethod, setPaymentMethod] = useState<AdminPayoutPaymentMethod>('bank_transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [refTouched, setRefTouched] = useState(false);
  const [noteTouched, setNoteTouched] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const titleId = useId();
  const methodId = useId();
  const refId = useId();
  const refErrorId = useId();
  const noteId = useId();
  const noteErrorId = useId();

  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const markPaidMutation = useMarkPayoutPaid();

  // Ensure accountUpdatedAt is checked even when opened from the list table
  const hasAccountUpdatedField = payout !== null && 'accountUpdatedAt' in payout;
  const { data: fetchedDetail } = useAdminPayoutDetail(
    payout?.id || null,
    isOpen && Boolean(payout?.id) && !hasAccountUpdatedField
  );

  const resolvedDetail = hasAccountUpdatedField
    ? (payout as AdminPayoutDetail)
    : fetchedDetail;
  const accountUpdatedAt = resolvedDetail?.accountUpdatedAt ?? null;
  const accountRecentlyUpdated = payout
    ? isAccountRecentlyUpdated(accountUpdatedAt, payout.createdAt)
    : false;

  useEffect(() => {
    if (isOpen) {
      previouslyFocusedRef.current = document.activeElement as HTMLElement;
      setPaymentMethod('bank_transfer');
      setPaymentReference('');
      setPaymentNote('');
      setRefTouched(false);
      setNoteTouched(false);
      setSubmitError(null);
      setConfirmOpen(false);
    } else if (previouslyFocusedRef.current) {
      previouslyFocusedRef.current.focus();
    }
  }, [isOpen, payout?.id]);

  useEffect(() => {
    if (!isOpen || confirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !markPaidMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmOpen, markPaidMutation.isPending, onClose]);

  if (!isOpen || !payout) return null;

  const refError = validateMarkPaidReference(paymentReference);
  const noteError = validateMarkPaidNote(paymentNote);
  const isBusy = markPaidMutation.isPending;

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setRefTouched(true);
    setNoteTouched(true);
    setSubmitError(null);
    if (refError || noteError) return;
    setConfirmOpen(true);
  };

  const handleConfirmMarkPaid = async () => {
    if (!payout) return;
    setSubmitError(null);
    try {
      const updated = await markPaidMutation.mutateAsync({
        id: payout.id,
        body: {
          paymentMethod,
          paymentReference: paymentReference.trim(),
          paymentNote: paymentNote.trim() ? paymentNote.trim() : undefined,
        },
      });
      onSuccess(updated);
      onClose();
    } catch (err) {
      const message = getErrorMessage(err);
      setSubmitError(message);
      onErrorToast(message);
      throw err;
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 max-sm:items-end max-sm:p-0 pm-overlay transition-opacity"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isBusy) {
            onClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="w-full max-w-lg pm-dialog text-[var(--text)] max-sm:rounded-b-none max-sm:rounded-t-[28px] max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
        >
          <div className="px-6 py-4 border-b border-[var(--hairline)] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <h2 id={titleId} className="type-card-title text-[var(--text)]">
                Mark payout as paid
              </h2>
              <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5">
                {payout.payoutReference} · {payout.hostName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              aria-label="Close mark payout as paid dialog"
              className="pm-btn-ghost-pill !px-0 w-[44px] !min-h-[44px] shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmitForm} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Summary box */}
              <div className="p-3.5 pm-inner flex items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[var(--text-muted)] block">Transfer amount</span>
                  <span className="font-semibold text-[var(--text)]">
                    {payout.linesCount} payment {payout.linesCount === 1 ? 'line' : 'lines'}
                  </span>
                </div>
                <span className="text-lg font-bold text-[var(--text)] tabular-nums">
                  {formatINR(payout.amount)}
                </span>
              </div>

              {accountRecentlyUpdated && (
                <div className="pm-alert-warn p-3 text-xs flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Host payout details were updated recently (
                    {formatRevenueIstDateTime(accountUpdatedAt)}). Verify the beneficiary account before confirming this transfer.
                  </span>
                </div>
              )}

              {payout.hasCancelledBookings && (
                <div className="pm-alert-warn p-3 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    This payout contains {payout.cancelledBookingsCount} cancelled{' '}
                    {payout.cancelledBookingsCount === 1 ? 'booking' : 'bookings'}. Confirm only if this adjustment is intentional.
                  </span>
                </div>
              )}

              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                Record the external bank transfer or UPI settlement reference after completing the payment to the host.
              </p>

              {/* Payment method */}
              <div className="space-y-1.5">
                <label htmlFor={methodId} className="block text-xs font-medium text-[var(--text)]">
                  Payment method
                </label>
                <select
                  id={methodId}
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as AdminPayoutPaymentMethod)}
                  disabled={isBusy}
                  className="pm-select text-base sm:text-xs"
                >
                  <option value="bank_transfer">Bank transfer</option>
                  <option value="upi">UPI</option>
                  <option value="other">Other</option>
                </select>
              </div>

              {/* Payment reference */}
              <div className="space-y-1.5">
                <label htmlFor={refId} className="block text-xs font-medium text-[var(--text)]">
                  Payment reference (UTR / transaction ID)
                </label>
                <input
                  id={refId}
                  type="text"
                  maxLength={64}
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  onBlur={() => setRefTouched(true)}
                  disabled={isBusy}
                  placeholder="e.g. UTR329847120938"
                  aria-invalid={refTouched && Boolean(refError)}
                  aria-describedby={refTouched && refError ? refErrorId : undefined}
                  className="pm-input font-mono text-base sm:text-xs"
                />
                {refTouched && refError && (
                  <p id={refErrorId} role="alert" className="pm-field-error">
                    {refError}
                  </p>
                )}
              </div>

              {/* Payment note */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={noteId} className="block text-xs font-medium text-[var(--text)]">
                    Note (optional)
                  </label>
                  <span className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                    {paymentNote.length}/300
                  </span>
                </div>
                <textarea
                  id={noteId}
                  rows={2}
                  maxLength={300}
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  onBlur={() => setNoteTouched(true)}
                  disabled={isBusy}
                  placeholder="Optional internal settlement note"
                  aria-invalid={noteTouched && Boolean(noteError)}
                  aria-describedby={noteTouched && noteError ? noteErrorId : undefined}
                  className="pm-input text-base sm:text-xs resize-y"
                />
                {noteTouched && noteError && (
                  <p id={noteErrorId} role="alert" className="pm-field-error">
                    {noteError}
                  </p>
                )}
              </div>

              {submitError && (
                <div role="alert" className="pm-alert-bad p-3 text-xs font-medium">
                  {submitError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 flex items-center justify-end gap-3 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0">
              <button
                type="button"
                onClick={onClose}
                disabled={isBusy}
                className="pm-btn-secondary-pill"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="pm-btn-primary-pill"
              >
                {isBusy ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                )}
                <span>Mark as paid</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation step */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmMarkPaid}
        title="Confirm payout payment"
        description={`Confirm that ${formatINR(payout.amount)} was transferred to ${payout.hostName}. This can't be undone.`}
        summaryRows={[
          { label: 'Payout reference', value: payout.payoutReference },
          {
            label: 'Method',
            value:
              paymentMethod === 'bank_transfer'
                ? 'Bank transfer'
                : paymentMethod === 'upi'
                ? 'UPI'
                : 'Other',
          },
          { label: 'Reference', value: paymentReference.trim() },
        ]}
        confirmLabel="Confirm transfer"
        variant="primary"
        isLoading={isBusy}
      />
    </>
  );
};
