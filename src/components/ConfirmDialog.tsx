import React, { useEffect, useRef, useState, useId } from 'react';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';

export interface ConfirmDialogSummaryRow {
  label: string;
  value: React.ReactNode;
}

export interface ConfirmDialogSummaryRow {
  label: string;
  value: React.ReactNode;
}

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  consequence?: string;
  description?: string;
  summaryRows?: ConfirmDialogSummaryRow[];
  confirmText?: string;
  confirmLabel?: string;
  cancelText?: string;
  variant?: 'danger' | 'primary';
  requiresConfirmText?: boolean | string;
  confirmMatchText?: string; // e.g. "CONFIRM"
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  consequence,
  description,
  summaryRows,
  confirmText = 'Confirm',
  confirmLabel,
  cancelText = 'Cancel',
  variant = 'danger',
  requiresConfirmText = false,
  confirmMatchText = 'CONFIRM',
  isLoading = false,
}) => {
  const [typedConfirm, setTypedConfirm] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const titleId = useId();
  const descId = useId();

  const message = consequence || description || '';
  const finalConfirmText = confirmLabel || confirmText;
  const needTyped = Boolean(requiresConfirmText);
  const expectedMatch = typeof requiresConfirmText === 'string' ? requiresConfirmText : confirmMatchText;

  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);

  // Reset confirmation input when opened/closed
  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElementRef.current = document.activeElement as HTMLElement;
      setTypedConfirm('');
      setIsSubmitting(false);

      // Default focus on Cancel button
      const timer = setTimeout(() => {
        cancelButtonRef.current?.focus();
      }, 50);
      return () => clearTimeout(timer);
    } else {
      if (previouslyFocusedElementRef.current) {
        previouslyFocusedElementRef.current.focus();
      }
    }
  }, [isOpen]);

  // Handle Esc key and focus trap
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isLoading && !isSubmitting) {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusableElements = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusableElements || focusableElements.length === 0) return;

        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isLoading, isSubmitting, onClose]);

  if (!isOpen) return null;

  const isConfirmDisabled =
    isLoading ||
    isSubmitting ||
    (needTyped && typedConfirm.trim() !== expectedMatch);

  const handleConfirm = async () => {
    if (isConfirmDisabled) return;
    try {
      setIsSubmitting(true);
      await onConfirm();
      onClose();
    } catch {
      // Error handled by caller
    } finally {
      setIsSubmitting(false);
    }
  };

  const isBusy = isLoading || isSubmitting;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 max-sm:items-end max-sm:p-0 bg-black/60 backdrop-blur-xs transition-opacity"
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
        aria-describedby={descId}
        className="w-full max-w-md bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:max-h-[90vh] shadow-2xl p-6 overflow-y-auto animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="flex items-start gap-3">
          <div
            className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
              variant === 'danger'
                ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20'
                : 'bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--border)]'
            }`}
          >
            {variant === 'danger' ? (
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Info className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 id={titleId} className="text-base font-semibold leading-tight">
              {title}
            </h2>
            <p id={descId} className="mt-1 text-sm text-[var(--text-muted)] leading-relaxed">
              {message}
            </p>
          </div>
        </div>

        {/* Optional summary rows */}
        {summaryRows && summaryRows.length > 0 && (
          <div className="mt-4 p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg space-y-2 text-xs">
            {summaryRows.map((row, idx) => (
              <div key={idx} className="flex justify-between items-center gap-2">
                <span className="text-[var(--text-muted)] font-medium">{row.label}</span>
                <span className="text-[var(--text)] font-semibold text-right truncate">
                  {row.value}
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Optional "Type CONFIRM to proceed" field */}
        {needTyped && (
          <div className="mt-4 space-y-1.5">
            <label
              htmlFor="confirm-match-input"
              className="block text-xs font-medium text-[var(--text-muted)]"
            >
              Please type <span className="font-mono font-bold text-[var(--text)]">{expectedMatch}</span> to proceed:
            </label>
            <input
              id="confirm-match-input"
              type="text"
              value={typedConfirm}
              onChange={(e) => setTypedConfirm(e.target.value)}
              disabled={isBusy}
              placeholder={expectedMatch}
              className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors font-mono min-h-[44px]"
            />
          </div>
        )}

        {/* Action buttons */}
        <div className="mt-6 flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)]">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="px-4 py-2 min-h-[44px] text-sm font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isConfirmDisabled}
            className={`px-4 py-2 min-h-[44px] text-sm font-medium rounded-lg transition-colors flex items-center gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
              variant === 'danger'
                ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-xs'
                : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold shadow-xs'
            }`}
          >
            {isBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
            {finalConfirmText}
          </button>
        </div>
      </div>
    </div>
  );
};
