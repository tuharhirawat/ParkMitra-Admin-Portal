import React, { useEffect, useState } from 'react';
import { CreditCard, CheckCircle2, X, AlertCircle, Loader2, Building, Car, User, Clock, ShieldCheck } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import { formatINR } from '../utils/revenue';

export const DemoPaymentModal: React.FC = () => {
  const [session, setSession] = useState(() => paymentService.getSession());

  useEffect(() => {
    const unsubscribe = paymentService.subscribe(() => {
      setSession(paymentService.getSession());
    });
    return unsubscribe;
  }, []);

  if (!session) return null;

  const { draft, isSaving } = session;

  const handleConfirm = () => {
    paymentService.confirmPayment();
  };

  const handleCancel = () => {
    paymentService.cancelPayment();
  };

  return (
    <div
      className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-50 duration-150"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) {
          handleCancel();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-payment-title"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl shadow-2xl max-w-md w-full overflow-hidden flex flex-col animate-in zoom-in-95 duration-150"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--accent-subtle)] border border-[var(--border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 id="demo-payment-title" className="text-sm font-bold text-[var(--text)]">
                  Payment Verification
                </h3>
                <span className="text-[10px] font-mono font-semibold uppercase px-2 py-0.5 rounded bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                  Demo
                </span>
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Confirm payment settlement before reserving parking bay
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="w-8 h-8 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg hover:bg-[var(--surface-2)] transition-colors cursor-pointer disabled:opacity-40"
            aria-label="Cancel payment"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 space-y-4 overflow-y-auto text-xs">
          {/* Reservation Summary Card */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
            <span className="text-[10px] uppercase font-bold text-[var(--text-subtle)] tracking-wider block">
              Reservation Summary
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div className="flex items-start gap-2">
                <Building className="w-3.5 h-3.5 mt-0.5 text-[var(--text-muted)] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-[var(--text-subtle)] block">Facility & Bay</span>
                  <span className="font-semibold text-[var(--text)] truncate block">
                    {draft.facilityTitle}
                  </span>
                  <span className="font-mono text-[11px] font-bold text-[var(--accent-text)]">
                    Bay: {draft.slotCode}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Clock className="w-3.5 h-3.5 mt-0.5 text-[var(--text-muted)] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-[var(--text-subtle)] block">Time Window</span>
                  <span className="font-medium text-[var(--text)] text-[11px] block">
                    {draft.timeWindow}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <User className="w-3.5 h-3.5 mt-0.5 text-[var(--text-muted)] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-[var(--text-subtle)] block">Driver</span>
                  <span className="font-semibold text-[var(--text)] truncate block">
                    {draft.driverName}
                  </span>
                  <span className="font-mono text-[11px] text-[var(--text-muted)]">
                    {draft.driverMobile}
                  </span>
                </div>
              </div>

              <div className="flex items-start gap-2">
                <Car className="w-3.5 h-3.5 mt-0.5 text-[var(--text-muted)] shrink-0" />
                <div className="min-w-0">
                  <span className="text-[10px] text-[var(--text-subtle)] block">Vehicle</span>
                  <span className="font-mono font-semibold text-[var(--text)] uppercase block">
                    {draft.vehiclePlate}
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)] truncate block">
                    {draft.vehicleName}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Amount Breakdown Card */}
          <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
            <span className="text-[10px] uppercase font-bold text-[var(--text-subtle)] tracking-wider block">
              Fee Breakdown
            </span>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between items-center text-[var(--text-muted)]">
                <span>Base Parking Tariff</span>
                <span className="font-mono tabular-nums text-[var(--text)]">
                  {formatINR(draft.baseAmount)}
                </span>
              </div>
              <div className="flex justify-between items-center text-[var(--text-muted)]">
                <span>Platform Commission</span>
                <span className="font-mono tabular-nums text-[var(--text)]">
                  {formatINR(draft.platformFee)}
                </span>
              </div>
              <div className="flex justify-between items-center text-[var(--text-muted)]">
                <span>GST (Goods & Services Tax)</span>
                <span className="font-mono tabular-nums text-[var(--text)]">
                  {formatINR(draft.taxAmount)}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center">
                <span className="font-bold text-xs text-[var(--text)]">Total Payable</span>
                <span className="text-base font-bold font-mono text-[var(--text)] tabular-nums">
                  {formatINR(draft.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Gateway Simulation Notice */}
          <div className="p-2.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[11px] text-[var(--text-subtle)] flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--status-info)] shrink-0" />
            <span>
              Demo settlement: Clicking "Mark as fully paid" records payment status as paid via demo channel.
            </span>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 border-t border-[var(--border)] flex items-center justify-end gap-2.5 bg-[var(--surface)] shrink-0">
          <button
            type="button"
            onClick={handleCancel}
            disabled={isSaving}
            className="min-h-[40px] px-4 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Cancel payment
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isSaving}
            className="min-h-[40px] px-5 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors cursor-pointer touch-manipulation shadow-xs flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                <span>Processing & creating booking...</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Mark as fully paid & create booking</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
