import React, { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Check, CheckCircle2, Copy, Loader2, X } from 'lucide-react';
import { AdminRefundItem } from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { useMarkRefunded } from '../../hooks/useAdminRevenue';
import {
  formatINR,
  validateMarkPaidNote,
  validateMarkRefundedReference,
} from '../../utils/revenue';
import { ConfirmDialog } from '../ConfirmDialog';

export interface MarkRefundedDialogProps {
  refund: AdminRefundItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (updated: AdminRefundItem) => void;
  onErrorToast: (message: string) => void;
}

export const MarkRefundedDialog: React.FC<MarkRefundedDialogProps> = ({
  refund,
  isOpen,
  onClose,
  onSuccess,
  onErrorToast,
}) => {
  const [reference, setReference] = useState('');
  const [note, setNote] = useState('');
  const [refTouched, setRefTouched] = useState(false);
  const [noteTouched, setNoteTouched] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [copiedField, setCopiedField] = useState<'paymentId' | 'amount' | null>(null);

  const titleId = useId();
  const refId = useId();
  const refErrorId = useId();
  const noteId = useId();
  const noteErrorId = useId();

  const dialogRef = useRef<HTMLDivElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const markRefundedMutation = useMarkRefunded();

  useEffect(() => {
    if (isOpen) {
      previouslyFocusedRef.current = document.activeElement as HTMLElement;
      setReference('');
      setNote('');
      setRefTouched(false);
      setNoteTouched(false);
      setSubmitError(null);
      setConfirmOpen(false);
      setCopiedField(null);
    } else if (previouslyFocusedRef.current) {
      previouslyFocusedRef.current.focus();
    }
  }, [isOpen, refund?.paymentId]);

  useEffect(() => {
    if (!copiedField) return;
    const timer = window.setTimeout(() => setCopiedField(null), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedField]);

  useEffect(() => {
    if (!isOpen || confirmOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !markRefundedMutation.isPending) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, confirmOpen, markRefundedMutation.isPending, onClose]);

  if (!isOpen || !refund) return null;

  const refError = validateMarkRefundedReference(reference);
  const noteError = validateMarkPaidNote(note);
  const isBusy = markRefundedMutation.isPending;

  const handleCopy = async (field: 'paymentId' | 'amount', value: string | null) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(field);
    } catch {
      // ignore clipboard errors in restricted contexts
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    setRefTouched(true);
    setNoteTouched(true);
    setSubmitError(null);
    if (refError || noteError) return;
    setConfirmOpen(true);
  };

  const handleConfirmMarkRefunded = async () => {
    if (!refund) return;
    setSubmitError(null);
    try {
      const updated = await markRefundedMutation.mutateAsync({
        paymentId: refund.paymentId,
        body: {
          reference: reference.trim(),
          note: note.trim() ? note.trim() : undefined,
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

  const amountFormatted = formatINR(refund.amount);

  const modal = (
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
                Mark as refunded
              </h2>
              <p className="text-xs text-[var(--text-muted)] font-mono mt-0.5 truncate">
                {refund.reference} · {refund.bookingReference} · {refund.customerName}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              aria-label="Close mark as refunded dialog"
              className="pm-btn-ghost-pill !px-0 w-[44px] !min-h-[44px] shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSubmitForm} className="flex flex-col flex-1 overflow-hidden">
            <div className="p-6 overflow-y-auto space-y-4">
              {/* Instructions */}
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {refund.razorpayPaymentId
                  ? `Refund ${amountFormatted} to ${refund.customerName} on Razorpay payment ${refund.razorpayPaymentId} in your Razorpay dashboard, then record the Razorpay refund ID here. The portal does not send money.`
                  : `Refund ${amountFormatted} to ${refund.customerName} in your Razorpay dashboard, then record the Razorpay refund ID here. The portal does not send money.`}
              </p>

              {/* Missing Razorpay Payment ID warning */}
              {!refund.razorpayPaymentId && (
                <div role="alert" className="pm-alert-warn p-3 text-xs flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    This payment has no Razorpay ID. Check the payment in the database before refunding.
                  </span>
                </div>
              )}

              {/* Refund Summary & Copy Buttons */}
              <div className="p-3.5 pm-inner space-y-2.5 text-xs">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <span className="text-[var(--text-muted)] block">Refund amount</span>
                    <span className="text-lg font-bold text-[var(--text)] tabular-nums">
                      {amountFormatted}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopy('amount', String(refund.amount))}
                    className="pm-btn-ghost-pill !min-h-[36px] !px-3 text-xs touch-manipulation"
                    aria-label="Copy refund amount"
                  >
                    {copiedField === 'amount' ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[var(--ok)]" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Copy amount</span>
                      </>
                    )}
                  </button>
                </div>

                {refund.razorpayPaymentId && (
                  <div className="pt-2.5 border-t border-[var(--hairline)] flex items-center justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <span className="text-[var(--text-muted)] block">Razorpay payment ID</span>
                      <span className="font-mono font-semibold text-[var(--text)] break-all">
                        {refund.razorpayPaymentId}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('paymentId', refund.razorpayPaymentId)}
                      className="pm-btn-ghost-pill !min-h-[36px] !px-3 text-xs touch-manipulation shrink-0"
                      aria-label="Copy Razorpay payment ID"
                    >
                      {copiedField === 'paymentId' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[var(--ok)]" aria-hidden="true" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copy ID</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                <div className="pt-2 border-t border-[var(--hairline)] flex items-center justify-between gap-2 text-[var(--text-muted)] tabular-nums">
                  <span>Paid {formatINR(refund.amountPaid)}</span>
                  <span>{refund.refundPercent}% back</span>
                </div>
              </div>

              {/* Razorpay refund ID */}
              <div className="space-y-1.5">
                <label htmlFor={refId} className="block text-xs font-medium text-[var(--text)]">
                  Razorpay refund ID <span className="text-[var(--bad)]">*</span>
                </label>
                <input
                  id={refId}
                  type="text"
                  maxLength={64}
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  onBlur={() => setRefTouched(true)}
                  disabled={isBusy}
                  placeholder="e.g. rfnd_PqR123456789"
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

              {/* Note */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={noteId} className="block text-xs font-medium text-[var(--text)]">
                    Note (optional)
                  </label>
                  <span className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                    {note.length}/300
                  </span>
                </div>
                <textarea
                  id={noteId}
                  rows={2}
                  maxLength={300}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  onBlur={() => setNoteTouched(true)}
                  disabled={isBusy}
                  placeholder="Optional internal refund note"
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
                <span>Mark as refunded</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Confirmation step */}
      <ConfirmDialog
        isOpen={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirmMarkRefunded}
        title="Confirm refund recorded"
        description={`Confirm that ${amountFormatted} was refunded to ${refund.customerName}. This can't be undone.`}
        summaryRows={[
          { label: 'Refund reference', value: refund.reference },
          { label: 'Booking', value: refund.bookingReference },
          { label: 'Razorpay refund ID', value: reference.trim() },
        ]}
        confirmLabel="Confirm refund"
        variant="primary"
        isLoading={isBusy}
      />
    </>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
