import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Ban, AlertTriangle, Loader2, X, AlertCircle } from 'lucide-react';
import {
  AdminBookingListItem,
  AdminBookingDetail,
  AdminCancelBookingResponse,
} from '../types';
import { bookingsService } from '../services/bookingsService';
import {
  formatWallClockDate,
  formatWallClockTime,
} from '../utils/bookings';
import { getErrorMessage } from '../services/apiClient';
import { BookingStatus } from '../constants/statuses';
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
  const [fullRefund, setFullRefund] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setFullRefund(false);
      setIsSaving(false);
      setErrorMessage(null);
    }
  }, [isOpen, booking?.id]);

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
      const result = await bookingsService.cancelAdminBooking(
        booking.id,
        reason.trim(),
        fullRefund
      );
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['adminBookings'] }),
        queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'refunds'] }),
        queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'overview'] }),
      ]);
      onCancelled(result, booking.id);
    } catch (err: any) {
      setErrorMessage(getErrorMessage(err));
      queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
      queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'refunds'] });
      queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'overview'] });
    } finally {
      setIsSaving(false);
    }
  };

  const dialogContent = (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 sm:p-6 pm-overlay"
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="real-cancel-booking-title"
        className="w-full max-w-md pm-dialog text-[var(--text)] max-h-[min(90vh,calc(100dvh-2rem))] sm:max-h-[min(90vh,calc(100dvh-3rem))] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--hairline)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-[var(--bad-bg)] text-[var(--bad)] border border-[color-mix(in_srgb,var(--bad)_24%,transparent)] flex items-center justify-center shrink-0">
              <Ban className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h3 id="real-cancel-booking-title" className="type-section-title text-[var(--text)]">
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
            className="pm-btn-ghost-pill !p-0 !w-[44px] !min-h-[44px] -mr-2 -mt-1 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="p-5 space-y-4 overflow-y-auto flex-1 overscroll-contain">
          {/* Booking summary */}
          <div className="p-3.5 pm-inner space-y-1.5 text-xs">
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
          {booking.status === BookingStatus.active && (
            <div
              role="status"
              className="p-3 pm-alert-warn text-xs flex items-center gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-semibold">This vehicle is currently parked.</span>
            </div>
          )}

          {/* Consequence & refund policy explanation */}
          <div className="space-y-2.5">
            <p className="text-xs text-[var(--text-muted)] leading-relaxed">
              This booking will be cancelled and cannot be restored. The refund follows the current cancellation policy, which is set on the server.
            </p>
            <label className="flex items-start gap-2.5 p-3 pm-inner text-xs text-[var(--text)] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={fullRefund}
                onChange={(e) => setFullRefund(e.target.checked)}
                disabled={isSaving}
                className="mt-0.5 h-4 w-4 accent-[var(--ink)] shrink-0"
              />
              <span className="leading-snug">
                Give a full refund (the host or ParkMitra caused this cancellation)
              </span>
            </label>
          </div>

          {/* Error banner */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3 pm-alert-bad text-xs flex items-start gap-2"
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
                Cancellation Reason <span className="text-[var(--bad)]">*</span>
              </label>
              <span
                className={`text-[11px] font-mono tabular-nums ${
                  trimmedLength > MAX_REASON_LEN
                    ? 'text-[var(--bad)] font-semibold'
                    : trimmedLength >= MIN_REASON_LEN
                    ? 'text-[var(--ok)]'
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
              className="pm-textarea disabled:opacity-60"
            />
            <p className="text-[11px] text-[var(--text-subtle)]">
              Minimum 10 characters required.
            </p>
          </div>

          </div>

          {/* Actions */}
          <div className="px-5 py-4 border-t border-[var(--hairline)] bg-[var(--card-solid)] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="pm-btn-secondary-pill"
            >
              Go Back
            </button>
            <button
              type="submit"
              disabled={isSaving || !isReasonValid}
              className="pm-btn-destructive"
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>Cancelling...</span>
                </>
              ) : (
                <>
                  <Ban className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Confirm Cancel</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(dialogContent, document.body) : dialogContent;
};
