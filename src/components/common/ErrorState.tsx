import React from 'react';
import { AlertCircle, RotateCcw } from 'lucide-react';
import { getFriendlyErrorMessage } from '../../utils/errorMessages';

export interface ErrorStateProps {
  error?: unknown;
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  error,
  title,
  message,
  onRetry,
  className = '',
}) => {
  const friendly = getFriendlyErrorMessage(error, title || 'Unable to Load Data');
  const finalTitle = title || friendly.title;
  const finalMessage = message || friendly.message;

  return (
    <div
      className={`p-6 sm:p-8 pm-card-solid border-l-[3px] border-l-[var(--bad)] text-center flex flex-col items-center justify-center max-w-md mx-auto my-6 ${className}`}
      role="alert"
    >
      <div className="w-12 h-12 rounded-[14px] bg-[var(--bad-bg)] text-[var(--bad)] flex items-center justify-center mb-3">
        <AlertCircle className="w-6 h-6" aria-hidden="true" />
      </div>
      <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
        {finalTitle}
      </h3>
      <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed max-w-sm">
        {finalMessage}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 pm-btn-secondary-pill"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
};
