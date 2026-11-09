import React, { useState, useEffect } from 'react';
import { X, Calendar, Clock, Loader2, AlertCircle } from 'lucide-react';
import { Booking, PreviewRescheduleResponse } from '../types';
import { bookingsService, computeBookingStatus } from '../services/bookingsService';
import { STEP_DURATION } from '../constants/bookingConstants';
import { AdminReschedulePriceSummary } from './AdminReschedulePriceSummary';
import { ReduceTimeConfirmation } from './ReduceTimeConfirmation';
import { useAdmin } from '../context/AdminContext';

export interface AdminRescheduleDialogProps {
  isOpen: boolean;
  onClose: () => void;
  booking: Booking | null;
  onSuccess: (updated: Booking) => void;
}

export const AdminRescheduleDialog: React.FC<AdminRescheduleDialogProps> = (props) => {
  if (!props.isOpen || !props.booking) return null;
  return <AdminRescheduleDialogInner {...props} booking={props.booking} />;
};

interface AdminRescheduleDialogInnerProps extends AdminRescheduleDialogProps {
  booking: Booking;
}

const AdminRescheduleDialogInner: React.FC<AdminRescheduleDialogInnerProps> = ({
  isOpen,
  onClose,
  booking,
  onSuccess,
}) => {
  const { currentAdmin, logAudit } = useAdmin();

  const currentStatus = computeBookingStatus(booking);
  const isActiveBooking = currentStatus === 'active';

  // Original booking details
  const originalStartISO = booking.startTime;
  const originalEndISO = booking.endTime;
  const originalStartMs = new Date(originalStartISO).getTime();
  const originalEndMs = new Date(originalEndISO).getTime();
  const originalDurationMins = Math.max(30, Math.round((originalEndMs - originalStartMs) / 60000));

  // Form states
  const initialDate = originalStartISO.slice(0, 10);
  const initialStartTime = originalStartISO.includes('T')
    ? originalStartISO.split('T')[1].slice(0, 5)
    : '09:00';

  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStartTime);
  const [durationMinutes, setDurationMinutes] = useState(originalDurationMins);

  const [preview, setPreview] = useState<PreviewRescheduleResponse | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reduce time confirmation dialog
  const [showReduceTimeModal, setShowReduceTimeModal] = useState(false);
  const [hasConfirmedReduction, setHasConfirmedReduction] = useState(false);

  const [reason, setReason] = useState('Administrative reschedule requested by customer');

  // Compute end time string
  const getEndTime = (sTime: string, durMins: number) => {
    const sMinutes = parseInt(sTime.split(':')[0] || '0', 10) * 60 + parseInt(sTime.split(':')[1] || '0', 10);
    const endMinutes = Math.min(1440, sMinutes + durMins);
    if (endMinutes >= 1440) return '23:59:59';
    const hh = Math.floor(endMinutes / 60).toString().padStart(2, '0');
    const mm = (endMinutes % 60).toString().padStart(2, '0');
    return `${hh}:${mm}:00`;
  };

  // Fetch reschedule preview whenever date, time or duration changes
  useEffect(() => {
    let isCancelled = false;

    const runPreview = async () => {
      setIsPreviewLoading(true);
      setError(null);
      try {
        const sTime = startTime.slice(0, 5);
        const eTime = getEndTime(sTime, durationMinutes);
        const res = await bookingsService.previewReschedule({
          bookingId: booking.id,
          bookingDate: date,
          startTime: `${sTime}:00`,
          endTime: eTime,
          applyGraceExtension: false,
        });
        if (!isCancelled) {
          setPreview(res);
        }
      } catch (err) {
        if (!isCancelled) {
          setError(err instanceof Error ? err.message : 'Failed to preview reschedule');
        }
      } finally {
        if (!isCancelled) {
          setIsPreviewLoading(false);
        }
      }
    };

    runPreview();
    return () => {
      isCancelled = true;
    };
  }, [booking.id, date, startTime, durationMinutes]);

  const handleDurationStep = (direction: 'increase' | 'decrease') => {
    setDurationMinutes((prev) => {
      const next = direction === 'increase' ? prev + STEP_DURATION : prev - STEP_DURATION;
      return Math.max(30, next);
    });
    setHasConfirmedReduction(false);
  };

  const handleConfirmClick = () => {
    if (preview?.isReducedDuration && !hasConfirmedReduction) {
      setShowReduceTimeModal(true);
      return;
    }
    executeReschedule();
  };

  const executeReschedule = async () => {
    setIsSubmitting(true);
    setError(null);
    try {
      const sTime = startTime.slice(0, 5);
      const eTime = getEndTime(sTime, durationMinutes);
      const res = await bookingsService.confirmReschedule({
        bookingId: booking.id,
        bookingDate: date,
        startTime: `${sTime}:00`,
        endTime: eTime,
        applyGraceExtension: false,
        reason: reason.trim() || 'Administrative reschedule requested by customer',
      });

      if (res.booking) {
        logAudit(
          'BOOKING_RESCHEDULED',
          'booking',
          booking.id,
          `Rescheduled by ${currentAdmin?.fullName || currentAdmin?.name || 'Admin'}. New window: ${res.booking.startTime} to ${res.booking.endTime}. Reason: ${reason}`
        );
        onSuccess(res.booking);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to reschedule booking');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Convert duration to human text
  const durationHours = Math.floor(durationMinutes / 60);
  const durationRemainderMins = durationMinutes % 60;
  const durationDisplay =
    durationHours > 0
      ? `${durationHours} hr${durationHours > 1 ? 's' : ''}${durationRemainderMins > 0 ? ` ${durationRemainderMins}m` : ''}`
      : `${durationRemainderMins} mins`;

  const isConfirmDisabled =
    !preview ||
    preview.paymentRequired ||
    reason.trim().length < 10 ||
    isPreviewLoading ||
    isSubmitting;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isSubmitting) onClose();
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          className="w-full max-w-lg bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl shadow-2xl p-6 space-y-5 animate-in zoom-in-95 duration-150 overflow-hidden"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">
                Reschedule Booking #{booking.id}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isActiveBooking ? 'Active parking session: start time and date are locked.' : 'Upcoming reservation reschedule.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Booking Context Pill */}
          <div className="p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs flex items-center justify-between">
            <div>
              <span className="font-semibold text-[var(--text)]">{booking.customerName}</span>
              <span className="text-[var(--text-muted)]"> • {booking.vehicleNumber} ({booking.vehicleModel})</span>
            </div>
            <span className="font-mono font-semibold px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)]">
              Slot {booking.slotNumber}
            </span>
          </div>

          {error && (
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-lg text-xs text-rose-500 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-4">
            {/* Date Selection */}
            <div className="space-y-1">
              <label htmlFor="reschedule-date" className="block text-xs font-medium text-[var(--text-muted)]">
                Booking Date
              </label>
              <div className="relative">
                <input
                  id="reschedule-date"
                  type="date"
                  value={date}
                  disabled={isActiveBooking || isSubmitting}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setHasConfirmedReduction(false);
                  }}
                  className={`w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] rounded-lg transition-colors ${
                    isActiveBooking ? 'opacity-60 cursor-not-allowed bg-[var(--surface-2)]' : 'focus:border-[var(--focus-ring)]'
                  }`}
                />
              </div>
              {isActiveBooking && (
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Active booking: date is fixed and cannot be changed.
                </p>
              )}
            </div>

            {/* Start Time & Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Start Time */}
              <div className="space-y-1">
                <label htmlFor="reschedule-start" className="block text-xs font-medium text-[var(--text-muted)]">
                  Start Time
                </label>
                <div className="relative">
                  <input
                    id="reschedule-start"
                    type="time"
                    step="1800"
                    value={startTime}
                    disabled={isActiveBooking || isSubmitting}
                    onChange={(e) => {
                      setStartTime(e.target.value);
                      setHasConfirmedReduction(false);
                    }}
                    className={`w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] rounded-lg transition-colors ${
                      isActiveBooking ? 'opacity-60 cursor-not-allowed bg-[var(--surface-2)]' : 'focus:border-[var(--focus-ring)]'
                    }`}
                  />
                </div>
                {isActiveBooking && (
                  <p className="text-[11px] text-[var(--text-subtle)]">
                    Session already started.
                  </p>
                )}
              </div>

              {/* Duration with +/- STEP_DURATION */}
              <div className="space-y-1">
                <label className="block text-xs font-medium text-[var(--text-muted)]">
                  Duration (30 min steps)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDurationStep('decrease')}
                    disabled={durationMinutes <= 30 || isSubmitting}
                    className="w-10 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <div className="flex-1 py-1.5 px-3 bg-[var(--bg)] border border-[var(--border)] rounded-lg text-center font-mono text-sm font-semibold">
                    {durationDisplay}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDurationStep('increase')}
                    disabled={durationMinutes >= 1440 || isSubmitting}
                    className="w-10 h-9 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {/* Reschedule Reason */}
            <div className="space-y-1">
              <label htmlFor="reschedule-reason" className="block text-xs font-medium text-[var(--text-muted)]">
                Reason for Reschedule (min 10 characters)
              </label>
              <input
                id="reschedule-reason"
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Administrative reschedule requested by customer"
                className="w-full px-3 py-2 text-xs bg-[var(--bg)] border border-[var(--border)] rounded-lg focus:border-[var(--focus-ring)]"
              />
              {reason.trim().length < 10 && (
                <p className="text-[11px] text-rose-500">Reason must be at least 10 characters.</p>
              )}
            </div>

            {/* Price Summary & Conflict alerts */}
            {preview && (
              <AdminReschedulePriceSummary
                originalAmount={preview.currentBookingPrice}
                newAmount={preview.newBookingTotal}
                differenceAmount={preview.totalPayable}
                requiresCustomerPayment={preview.paymentRequired}
                conflictReason={preview.conflictReason}
              />
            )}
          </div>

          {/* Action buttons */}
          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-medium bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirmClick}
              disabled={isConfirmDisabled}
              className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg shadow-xs transition-colors flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Confirm Reschedule
            </button>
          </div>
        </div>
      </div>

      {/* Reduce Time Warning Modal */}
      <ReduceTimeConfirmation
        isOpen={showReduceTimeModal}
        onClose={() => setShowReduceTimeModal(false)}
        onConfirm={() => {
          setHasConfirmedReduction(true);
          executeReschedule();
        }}
        originalMinutes={originalDurationMins}
        newMinutes={durationMinutes}
      />
    </>
  );
};
