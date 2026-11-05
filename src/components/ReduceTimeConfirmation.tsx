import React from 'react';
import { AlertTriangle } from 'lucide-react';

export interface ReduceTimeConfirmationProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  originalMinutes: number;
  newMinutes: number;
}

export const ReduceTimeConfirmation: React.FC<ReduceTimeConfirmationProps> = ({
  isOpen,
  onClose,
  onConfirm,
  originalMinutes,
  newMinutes,
}) => {
  if (!isOpen) return null;

  const reducedBy = originalMinutes - newMinutes;
  const reducedHours = Math.floor(reducedBy / 60);
  const reducedRemainderMins = reducedBy % 60;
  const reductionText =
    reducedHours > 0
      ? `${reducedHours} hr${reducedHours > 1 ? 's' : ''}${reducedRemainderMins > 0 ? ` ${reducedRemainderMins} mins` : ''}`
      : `${reducedRemainderMins} mins`;

  return (
    <div
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-[var(--text)]">Reduce Booking Duration?</h3>
            <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
              You are reducing this reservation by <span className="font-semibold text-[var(--text)]">{reductionText}</span>.
            </p>
          </div>
        </div>

        <div className="p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs space-y-1.5">
          <p className="font-semibold text-rose-500">No refund will be issued for reduced time.</p>
          <p className="text-[var(--text-muted)]">
            Per ParkMitra policy, time released earlier than originally scheduled is non-refundable. The spot will be freed for other drivers.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
          >
            Go Back
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg shadow-xs transition-colors cursor-pointer"
          >
            Accept & Continue
          </button>
        </div>
      </div>
    </div>
  );
};
