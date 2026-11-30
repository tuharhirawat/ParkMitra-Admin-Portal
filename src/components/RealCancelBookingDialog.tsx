import React, { useState, useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, AlertTriangle, Loader2, X, AlertCircle } from 'lucide-react';
import {
  AdminBookingListItem,
  AdminBookingDetail,
  AdminCancelBookingResponse,
} from '../types';
import { bookingsService } from '../services/bookingsService';
import {
  extractBookingErrorCode,
  formatCancelBookingErrorMessage,
  formatWallClockDate,
  formatWallClockTime,
} from '../utils/bookings';
import { formatINR } from '../utils/revenue';

export interface RealCancelBookingDialogProps {
  isOpen: boolean;
  booking: AdminBookingListItem | AdminBookingDetail | null;
  onClose: () => void;
  onCancelled: (result: AdminCancelBookingResponse, bookingId: string) => void;
}

const MIN_REASON_LEN = 10;
const MAX_REASON_LEN = 500;

export const RealCancelBookingDialog: React.FC<RealCancelBookingDialogProps> = ({
  isOpen,
  booking,
  onClose,
  onCancelled,
}) => {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setIsSaving(false);
      setErrorMessage(null);
    }
  }, [isOpen, booking?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || !booking) return null;

  const trimmedLength = reason.trim().length;
  const isReasonValid = trimmedLength >= MIN_REASON_LEN && trimmedLength <= MAX_REASON_LEN;
  const displayRef = booking.bookingReference || booking.id;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (trimmedLength < MIN_REASON_LEN) {
      setErrorMessage(`Cancellation reason must be at least ${MIN_REASON_LEN} characters.`);
      return;
    }
    if (trimmedLength > MAX_REASON_LEN) {
      setErrorMessage(`Cancellation reason must not exceed ${MAX_REASON_LEN} characters.`);
      return;
    }

    setErrorMessage(null);
    setIsSaving(true);

    try {
      const result = await bookingsService.cancelAdminBooking(booking.id, reason.trim());
      await queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
      onCancelled(result, booking.id);
    } catch (err: any) {
      const code = extractBookingErrorCode(err);
      const status = err?.response?.status ?? err?.status;
      setErrorMessage(formatCancelBookingErrorMessage(err));

      if (code === 'BOOKING_NOT_CANCELLABLE' || status === 409) {
        // Keep modal readable with the conflict notice while refreshing stale list/detail caches
        queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="real-cancel-booking-title"
        className="w-full max-w-md bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] flex items-center justify-center shrink-0">
              <Ban className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="real-cancel-booking-title" className="text-base font-semibold text-[var(--text)]">
                Cancel booking
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 font-mono truncate">
                #{displayRef}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close cancel dialog"
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer disabled:opacity-40"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {/* Booking summary */}
          <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5 text-xs">
            <div className="flex justify-between gap-3">
              <span className="text-[var(--text-subtle)]">Reference</span>
              <span className="font-mono font-semibold text-[var(--text)]">{displayRef}</span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--text-subtle)]">Driver</span>
              <span className="font-medium text-[var(--text)] text-right truncate">
                {booking.driverName}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--text-subtle)]">Hub &amp; Slot</span>
              <span className="font-medium text-[var(--text)] text-right truncate">
                {booking.spaceTitle} · {booking.slotLabel ? `Slot ${booking.slotLabel}` : '-'}
              </span>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-[var(--text-subtle)]">Window</span>
              <span className="font-mono text-[var(--text)] text-right">
                {formatWallClockDate(booking.bookingDate)} · {formatWallClockTime(booking.startTime)}–
                {formatWallClockTime(booking.endTime)}
              </span>
            </div>
            <div className="flex justify-between gap-3 pt-1 border-t border-[var(--border)]">
              <span className="text-[var(--text-subtle)]">Amount Paid</span>
              <span className="font-mono font-bold text-[var(--text)] tabular-nums">
                {formatINR(booking.totalAmount)}
              </span>
            </div>
          </div>

          {/* Active status notice */}
          {booking.status === 'active' && (
            <div
              role="status"
              className="p-3 bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] rounded-lg text-xs text-[var(--status-warning)] flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-semibold">This vehicle is currently parked.</span>
            </div>
          )}

          {/* Consequence explanation */}
          <p className="text-xs text-[var(--text-muted)] leading-relaxed">
            This booking will be cancelled and cannot be restored. No refund is processed automatically yet.
          </p>

          {/* Error banner */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-start gap-2"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Mandatory Reason (10-500 chars) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="real-cancel-reason"
                className="block text-xs font-medium text-[var(--text)]"
              >
                Cancellation Reason <span className="text-[var(--status-danger)]">*</span>
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  trimmedLength > MAX_REASON_LEN
                    ? 'text-[var(--status-danger)] font-semibold'
                    : trimmedLength >= MIN_REASON_LEN
                    ? 'text-[var(--status-success)]'
                    : 'text-[var(--text-subtle)]'
                }`}
              >
                {trimmedLength}/{MAX_REASON_LEN}
              </span>
            </div>
            <textarea
              id="real-cancel-reason"
              rows={3}
              required
              minLength={MIN_REASON_LEN}
              maxLength={MAX_REASON_LEN}
              disabled={isSaving}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="Explain why this booking is being cancelled (10–500 characters)..."
              className="w-full p-2.5 text-base sm:text-xs bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors disabled:opacity-60"
            />
            <p className="text-[11px] text-[var(--text-subtle)]">
              Minimum 10 characters required.
            </p>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="min-h-[44px] px-4 py-2 text-xs font-medium bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Go Back
            </button>
            <button
              type="submit"
              disabled={isSaving || !isReasonValid}
              className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--status-danger)] hover:opacity-90 text-white rounded-lg shadow-xs transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Cancelling...</span>
                </>
              ) : (
                <span>Confirm Cancel</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
