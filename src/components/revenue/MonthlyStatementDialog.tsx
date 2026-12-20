import React, { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, FileText, Printer, Settings, X } from 'lucide-react';
import { getErrorMessage } from '../../services/apiClient';
import { useAdminRevenueStatement } from '../../hooks/useAdminRevenue';
import {
  formatINR,
  formatRevenueIstDateTime,
  formatRevenueMonthLabel,
} from '../../utils/revenue';
import { ErrorState } from '../common/ErrorState';
import { Skeleton } from '../common/Skeletons';

export interface MonthlyStatementDialogProps {
  month: string;
  isOpen: boolean;
  canConfigureCompany: boolean;
  onClose: () => void;
  onGoToCompanySettings: () => void;
}

export const MonthlyStatementDialog: React.FC<MonthlyStatementDialogProps> = ({
  month,
  isOpen,
  canConfigureCompany,
  onClose,
  onGoToCompanySettings,
}) => {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const {
    data: statement,
    isLoading,
    isError,
    error,
    refetch,
  } = useAdminRevenueStatement(month, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    document.body.classList.add('pm-printing-statement');
    return () => {
      document.body.classList.remove('pm-printing-statement');
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement;
    const timer = window.setTimeout(() => closeBtnRef.current?.focus(), 40);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      if (previouslyFocusedRef.current) {
        previouslyFocusedRef.current.focus();
      }
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const errorStatus = (error as any)?.response?.status ?? (error as any)?.status;
  const isForbidden = isError && errorStatus === 403;
  const errorMessage = isError ? getErrorMessage(error) : null;
  const monthLabel = formatRevenueMonthLabel(statement?.month || month);
  const company = statement?.company;
  const totals = statement?.totals;

  const addressParts = [
    company?.address,
    company?.city,
    company?.state,
    company?.pincode,
  ].filter(Boolean);

  const modal = (
    <div
      className="pm-statement-print-root fixed inset-0 z-50 pm-overlay flex items-end sm:items-center justify-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="pm-statement-sheet pm-dialog rounded-t-[28px] sm:rounded-[28px] max-w-3xl w-full max-h-[95dvh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200"
      >
        {/* Top Bar (hidden on print) */}
        <div className="px-5 sm:px-6 py-4 border-b border-[var(--hairline)] flex items-center justify-between gap-3 print:hidden shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="w-4 h-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <h2 id={titleId} className="type-card-title text-[var(--text)] truncate">
              Monthly revenue statement · {monthLabel}
            </h2>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              disabled={isLoading || Boolean(isError && !statement)}
              className="pm-btn-secondary-pill touch-manipulation"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              ref={closeBtnRef}
              type="button"
              onClick={onClose}
              aria-label="Close statement"
              className="pm-btn-ghost-pill !px-0 w-[44px] !min-h-[44px]"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Printable Document Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-[var(--text)] flex-1">
          {isLoading && (
            <div className="space-y-4" aria-busy="true" aria-label="Loading monthly statement">
              <Skeleton className="h-20 w-full rounded-[16px]" />
              <Skeleton className="h-36 w-full rounded-[16px]" />
              <Skeleton className="h-48 w-full rounded-[16px]" />
            </div>
          )}

          {!isLoading && isError && errorMessage && (
            <ErrorState
              title="Unable to Load Statement"
              message={errorMessage}
              onRetry={isForbidden ? undefined : () => refetch()}
            />
          )}

          {!isLoading && !isError && statement && totals && company && (
            <>
              {/* Missing company details banner */}
              {!company.isConfigured && (
                <div className="pm-alert-warn p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <div className="font-semibold">Company billing details are not configured</div>
                      <p className="mt-0.5 leading-relaxed">
                        Add your legal name, CIN, GSTIN, and registered address in Settings before issuing statements.
                      </p>
                    </div>
                  </div>
                  {canConfigureCompany && (
                    <button
                      type="button"
                      onClick={onGoToCompanySettings}
                      className="pm-btn-secondary-pill shrink-0"
                    >
                      <Settings className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Configure company details</span>
                    </button>
                  )}
                </div>
              )}

              {/* Company & Statement Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-[var(--hairline)] pb-4">
                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[var(--text)]">
                    {company.legalName || 'ParkMitra'}
                  </h3>
                  {company.cin && (
                    <p className="text-[11px] text-[var(--text-muted)] font-mono">
                      CIN: {company.cin}
                    </p>
                  )}
                  {company.gstin && (
                    <p className="text-[11px] text-[var(--text-muted)] font-mono">
                      GSTIN: {company.gstin}
                    </p>
                  )}
                  {addressParts.length > 0 && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {addressParts.join(', ')}
                    </p>
                  )}
                  {(company.supportEmail || company.supportPhone || company.website) && (
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {[company.supportEmail, company.supportPhone, company.website]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  )}
                </div>

                <div className="sm:text-right space-y-1 shrink-0">
                  <div className="text-xs font-bold text-[var(--text)] uppercase tracking-wide">
                    Monthly Revenue Statement
                  </div>
                  <div className="font-mono text-xs font-semibold text-[var(--text)]">
                    Period: {monthLabel} ({statement.month})
                  </div>
                  <div className="text-[11px] text-[var(--text-subtle)] tabular-nums">
                    Generated: {formatRevenueIstDateTime(statement.generatedAt)}
                  </div>
                </div>
              </div>

              {/* Totals Summary */}
              <div className="space-y-2">
                <h4 className="font-semibold text-xs text-[var(--text)]">
                  Platform revenue summary
                </h4>
                <div className="border border-[var(--hairline)] rounded-[18px] overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[var(--hairline)]">
                      <tr>
                        <td className="py-2.5 px-4 font-medium text-[var(--text)]">
                          Gross booking value (GBV)
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold tabular-nums text-[var(--text)]">
                          {formatINR(totals.gbv)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          Confirmed bookings
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-[var(--text)]">
                          {totals.bookingsCount.toLocaleString('en-IN')}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          Previous month GBV
                        </td>
                        <td className="py-2.5 px-4 text-right tabular-nums text-[var(--text-muted)]">
                          {formatINR(totals.previousMonthGbv)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          Platform commission
                        </td>
                        <td className="py-2.5 px-4 text-right font-semibold tabular-nums text-[var(--text)]">
                          {formatINR(totals.platformCommission)}
                        </td>
                      </tr>
                      {(totals.serviceFee > 0 || totals.gst > 0) && (
                        <>
                          <tr>
                            <td className="py-2.5 px-4 text-[var(--text-muted)]">
                              Service fee
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-[var(--text)]">
                              {formatINR(totals.serviceFee)}
                            </td>
                          </tr>
                          <tr>
                            <td className="py-2.5 px-4 text-[var(--text-muted)]">
                              GST
                            </td>
                            <td className="py-2.5 px-4 text-right tabular-nums text-[var(--text)]">
                              {formatINR(totals.gst)}
                            </td>
                          </tr>
                        </>
                      )}
                      <tr>
                        <td className="py-2.5 px-4 font-medium text-[var(--text)]">
                          Host payouts generated
                        </td>
                        <td className="py-2.5 px-4 text-right font-bold tabular-nums text-[var(--text)]">
                          {formatINR(totals.hostPayouts)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Host Breakdown Table */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-semibold text-xs text-[var(--text)]">
                    Host breakdown
                  </h4>
                  {statement.hostsTruncated && (
                    <span className="text-[11px] font-medium text-[var(--text-muted)]">
                      Showing the top 500 hosts
                    </span>
                  )}
                </div>

                {statement.hosts.length === 0 ? (
                  <div className="p-4 pm-inner text-xs text-[var(--text-muted)] text-center">
                    No host bookings recorded for {monthLabel}.
                  </div>
                ) : (
                  <div className="overflow-x-auto border border-[var(--hairline)] rounded-[18px]">
                    <table className="pm-table text-xs">
                      <thead>
                        <tr>
                          <th className="py-2.5 px-3">Host</th>
                          <th className="py-2.5 px-3 text-right">Bookings</th>
                          <th className="py-2.5 px-3 text-right">Base total</th>
                          <th className="py-2.5 px-3 text-right">Commission</th>
                          <th className="py-2.5 px-3 text-right">Host payout</th>
                        </tr>
                      </thead>
                      <tbody>
                        {statement.hosts.map((host) => (
                          <tr key={host.hostId}>
                            <td className="py-2.5 px-3 font-medium text-[var(--text)]">
                              {host.hostName}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                              {host.bookings.toLocaleString('en-IN')}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                              {formatINR(host.baseTotal)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-muted)]">
                              -{formatINR(host.commissionTotal)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[var(--text)]">
                              {formatINR(host.payoutTotal)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Legal Footnote */}
              <div className="p-3.5 pm-inner text-[11px] text-[var(--text-muted)] leading-relaxed">
                Figures are taken from confirmed customer payments. Tax treatment is not calculated here.
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modal, document.body) : modal;
};
