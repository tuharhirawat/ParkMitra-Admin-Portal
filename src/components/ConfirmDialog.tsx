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

export interface ConfirmDialogReasonField {
  label: string;
  placeholder?: string;
  minLength?: number;
  maxLength?: number;
  helperText?: string;
  required?: boolean;
}

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason?: string) => Promise<void> | void;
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
  reasonField?: ConfirmDialogReasonField;
  errorMessage?: string | null;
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
  reasonField,
  errorMessage = null,
  isLoading = false,
}) => {
  const [typedConfirm, setTypedConfirm] = useState('');
  const [reasonValue, setReasonValue] = useState('');
  const [reasonTouched, setReasonTouched] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const titleId = useId();
  const descId = useId();
  const reasonId = useId();
  const reasonErrorId = useId();

  const message = consequence || description || '';
  const finalConfirmText = confirmLabel || confirmText;
  const needTyped = Boolean(requiresConfirmText);
  const expectedMatch = typeof requiresConfirmText === 'string' ? requiresConfirmText : confirmMatchText;

  const minReasonLen = reasonField?.minLength ?? (reasonField?.required ? 1 : 0);
  const maxReasonLen = reasonField?.maxLength ?? 500;
  const trimmedReason = reasonValue.trim();
  const reasonError = reasonField
    ? trimmedReason.length < minReasonLen
      ? `Enter a reason of at least ${minReasonLen} characters.`
      : reasonValue.length > maxReasonLen
      ? `Reason must be ${maxReasonLen} characters or fewer.`
      : null
    : null;

  const dialogRef = useRef<HTMLDivElement>(null);
  const cancelButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedElementRef = useRef<HTMLElement | null>(null);

  // Reset confirmation input when opened/closed
  useEffect(() => {
    if (isOpen) {
      previouslyFocusedElementRef.current = document.activeElement as HTMLElement;
      setTypedConfirm('');
      setReasonValue('');
      setReasonTouched(false);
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
    (needTyped && typedConfirm.trim() !== expectedMatch) ||
    Boolean(reasonField && reasonError);

  const handleConfirm = async () => {
    if (reasonField) {
      setReasonTouched(true);
    }
    if (isConfirmDisabled) return;
    try {
      setIsSubmitting(true);
      await onConfirm(reasonField ? trimmedReason : undefined);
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
        aria-describedby={descId}
        className="w-full max-w-md pm-dialog text-[var(--text)] max-sm:rounded-b-none max-sm:rounded-t-[28px] max-sm:max-h-[90vh] overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
      >
        <div className="p-6 overflow-y-auto space-y-4">
          <div className="flex items-start gap-3">
            <div
              className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                variant === 'danger'
                  ? 'pm-alert-bad'
                  : 'bg-[var(--tint-1)] text-[var(--on-tint-1)] border border-[var(--hairline)]'
              }`}
            >
              {variant === 'danger' ? (
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              ) : (
                <Info className="w-5 h-5" aria-hidden="true" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h2 id={titleId} className="type-card-title leading-tight">
                {title}
              </h2>
              <p id={descId} className="mt-1 type-body text-[var(--text-muted)] leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          {/* Optional summary rows */}
          {summaryRows && summaryRows.length > 0 && (
            <div className="p-3 pm-inner space-y-2 text-xs">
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

          {/* Optional reason textarea */}
          {reasonField && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={reasonId}
                  className="block text-xs font-medium text-[var(--text)]"
                >
                  {reasonField.label}
                </label>
                <span className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                  {reasonValue.length}/{maxReasonLen}
                </span>
              </div>
              <textarea
                id={reasonId}
                rows={3}
                maxLength={maxReasonLen}
                value={reasonValue}
                onChange={(e) => setReasonValue(e.target.value)}
                onBlur={() => setReasonTouched(true)}
                disabled={isBusy}
                placeholder={reasonField.placeholder}
                aria-invalid={reasonTouched && Boolean(reasonError)}
                aria-describedby={reasonTouched && reasonError ? reasonErrorId : undefined}
                className="pm-input text-base sm:text-xs resize-y min-h-[84px]"
              />
              {reasonTouched && reasonError ? (
                <p id={reasonErrorId} role="alert" className="pm-field-error">
                  {reasonError}
                </p>
              ) : (
                reasonField.helperText && (
                  <p className="text-[11px] text-[var(--text-subtle)]">
                    {reasonField.helperText}
                  </p>
                )
              )}
            </div>
          )}

          {/* Optional "Type CONFIRM to proceed" field */}
          {needTyped && (
            <div className="space-y-1.5">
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
                className="pm-input font-mono"
              />
            </div>
          )}

          {errorMessage && (
            <div role="alert" className="pm-alert-bad p-3 text-xs font-medium">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Sticky Footer Action buttons */}
        <div className="px-6 py-4 flex items-center justify-end gap-3 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0">
          <button
            ref={cancelButtonRef}
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="pm-btn-secondary-pill"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isConfirmDisabled}
            className={variant === 'danger' ? 'pm-btn-destructive-pill' : 'pm-btn-primary-pill'}
          >
            {isBusy ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              variant === 'danger' && <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{finalConfirmText}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

