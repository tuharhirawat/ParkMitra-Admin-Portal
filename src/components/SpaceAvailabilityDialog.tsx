import React, { useState, useEffect, useRef, useId } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, AlertCircle, CheckCircle2, Loader2, X, Power } from 'lucide-react';
import { AdminSpaceListItem, AdminSpaceDetail } from '../types';
import { useAdmin } from '../context/AdminContext';
import { useAdminSpace, useToggleSpaceAvailability } from '../hooks/useAdminSpaces';
import {
  SPACE_REASON_MIN_LENGTH,
  SPACE_REASON_MAX_LENGTH,
  extractSpaceErrorCode,
  formatSpaceErrorMessage,
} from '../utils/spaces';

export interface SpaceAvailabilityDialogProps {
  isOpen: boolean;
  mode: 'disable' | 'enable';
  space: AdminSpaceListItem | AdminSpaceDetail | null;
  knownDetail?: AdminSpaceDetail | null;
  onClose: () => void;
  onCompleted: (updated: AdminSpaceDetail, mode: 'disable' | 'enable') => void;
}

export const SpaceAvailabilityDialog: React.FC<SpaceAvailabilityDialogProps> = ({
  isOpen,
  mode,
  space,
  knownDetail,
  onClose,
  onCompleted,
}) => {
  const { currentUser } = useAdmin();
  const queryClient = useQueryClient();
  const titleId = useId();
  const descId = useId();
  const reasonId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);

  const [reason, setReason] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Fetch space detail when disabling if we don't already have upcomingBookingsCount
  const needsDetailFetch =
    isOpen && mode === 'disable' && Boolean(space?.id) && (!knownDetail || knownDetail.id !== space?.id);

  const {
    data: fetchedDetail,
    isLoading: isDetailLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminSpace(needsDetailFetch ? space?.id || null : null);

  const resolvedDetail =
    knownDetail && space && knownDetail.id === space.id
      ? knownDetail
      : fetchedDetail;

  const toggleMutation = useToggleSpaceAvailability();
  const isSaving = toggleMutation.isPending;

  useEffect(() => {
    if (isOpen) {
      setReason('');
      setErrorMessage(null);
      const timer = setTimeout(() => {
        cancelButtonRef.current?.focus();
      }, 40);
      return () => clearTimeout(timer);
    }
  }, [isOpen, space?.id, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isSaving, onClose]);

  if (!isOpen || !space) return null;

  const trimmedLen = reason.trim().length;
  const isReasonValid =
    mode === 'enable' ||
    (trimmedLen >= SPACE_REASON_MIN_LENGTH && trimmedLen <= SPACE_REASON_MAX_LENGTH);

  const upcomingBookingsCount = resolvedDetail?.upcomingBookingsCount ?? 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSaving) return;

    if (mode === 'disable') {
      if (trimmedLen < SPACE_REASON_MIN_LENGTH) {
        setErrorMessage(`Please enter a reason of at least ${SPACE_REASON_MIN_LENGTH} characters.`);
        return;
      }
      if (trimmedLen > SPACE_REASON_MAX_LENGTH) {
        setErrorMessage(`Reason must not exceed ${SPACE_REASON_MAX_LENGTH} characters.`);
        return;
      }
    }

    setErrorMessage(null);
    const adminName = currentUser?.fullName || currentUser?.name || 'Admin';

    try {
      const updated = await toggleMutation.mutateAsync({
        id: space.id,
        payload:
          mode === 'disable'
            ? { available: false, reason: reason.trim() }
            : { available: true },
        adminName,
      });
      onCompleted(updated, mode);
    } catch (err: any) {
      const code = extractSpaceErrorCode(err);
      setErrorMessage(formatSpaceErrorMessage(err, 'availability'));
      if (code === 'SPACE_NOT_APPROVED') {
        queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 max-sm:p-0 pm-overlay"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="w-full max-w-md pm-dialog text-[var(--text)] max-sm:rounded-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:max-w-none overflow-hidden flex flex-col max-h-[90dvh]"
      >
        {/* Sticky Header */}
        <header className="px-5 py-4 border-b border-[var(--hairline)] flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 border ${
                mode === 'disable'
                  ? 'bg-[var(--bad-bg)] text-[var(--bad)] border-[color-mix(in_srgb,var(--bad)_24%,transparent)]'
                  : 'bg-[var(--tint-1)] text-[var(--on-tint-1)] border-[var(--hairline)]'
              }`}
            >
              {mode === 'disable' ? (
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Power className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <h2 id={titleId} className="type-section-title leading-tight text-[var(--text)]">
                {mode === 'disable' ? 'Disable parking space?' : 'Enable parking space?'}
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">{space.title}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close dialog"
            className="pm-btn-ghost-pill !p-0 !w-[44px] !min-h-[44px] -mr-2 -mt-1 shrink-0"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </header>

        {/* Scrollable Body */}
        <form
          id="space-availability-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4"
        >
          {mode === 'disable' ? (
            <>
              {needsDetailFetch && isDetailLoading ? (
                <div
                  className="p-3 pm-inner space-y-2 animate-pulse"
                  aria-busy="true"
                >
                  <div className="h-3.5 w-3/4 bg-[var(--track)] rounded" />
                  <div className="h-3 w-full bg-[var(--track)] rounded" />
                </div>
              ) : needsDetailFetch && detailError ? (
                <div
                  role="alert"
                  className="p-3 pm-alert-bad text-xs flex items-center justify-between gap-2"
                >
                  <span>{formatSpaceErrorMessage(detailError, 'detail')}</span>
                  <button
                    type="button"
                    onClick={() => refetchDetail()}
                    className="pm-btn-secondary-pill !min-h-[36px] shrink-0"
                  >
                    Retry
                  </button>
                </div>
              ) : (
                <div
                  id={descId}
                  className="p-3.5 pm-alert-warn text-xs leading-relaxed space-y-1"
                >
                  <p className="font-semibold">
                    This space has {upcomingBookingsCount} upcoming booking(s). They are NOT
                    cancelled.
                  </p>
                  <p className="opacity-90">
                    The space stops appearing in search and can&apos;t be booked until it is enabled
                    again.
                  </p>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 pm-alert-bad text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor={reasonId} className="block text-xs font-semibold text-[var(--text)]">
                    Reason for disabling <span className="text-[var(--bad)]">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      trimmedLen > SPACE_REASON_MAX_LENGTH
                        ? 'text-[var(--bad)] font-semibold'
                        : trimmedLen >= SPACE_REASON_MIN_LENGTH
                        ? 'text-[var(--ok)]'
                        : 'text-[var(--text-subtle)]'
                    }`}
                  >
                    {trimmedLen}/{SPACE_REASON_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id={reasonId}
                  rows={3}
                  required
                  minLength={SPACE_REASON_MIN_LENGTH}
                  maxLength={SPACE_REASON_MAX_LENGTH}
                  disabled={isSaving}
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Explain why this parking space is being disabled (10–500 characters)..."
                  className="pm-textarea disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-subtle)]">
                  Shown to ParkMitra staff only
                </p>
              </div>
            </>
          ) : (
            <>
              <p id={descId} className="text-sm text-[var(--text-muted)] leading-relaxed">
                This space will appear in search again and can be booked.
              </p>

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 pm-alert-bad text-xs flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{errorMessage}</span>
                </div>
              )}
            </>
          )}
        </form>

        {/* Sticky Footer */}
        <footer className="px-5 py-3.5 border-t border-[var(--hairline)] flex items-center justify-end gap-3 shrink-0 pb-[max(14px,env(safe-area-inset-bottom))]">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="pm-btn-secondary-pill"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="space-availability-form"
            disabled={
              isSaving ||
              !isReasonValid ||
              (mode === 'disable' && needsDetailFetch && isDetailLoading)
            }
            className={mode === 'disable' ? 'pm-btn-destructive' : 'pm-btn-primary'}
          >
            {isSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {mode === 'disable' ? (
              <>
                {!isSaving && <Power className="w-4 h-4" aria-hidden="true" />}
                <span>Disable space</span>
              </>
            ) : (
              <>
                {!isSaving && <CheckCircle2 className="w-4 h-4" aria-hidden="true" />}
                <span>Enable space</span>
              </>
            )}
          </button>
        </footer>
      </div>
    </div>
  );
};
