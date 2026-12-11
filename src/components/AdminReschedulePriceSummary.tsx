import React from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { formatINR } from '../utils/revenue';

export interface AdminReschedulePriceSummaryProps {
  originalAmount: number;
  newAmount: number;
  differenceAmount: number;
  requiresCustomerPayment: boolean;
  conflictReason?: string;
}

export const AdminReschedulePriceSummary: React.FC<AdminReschedulePriceSummaryProps> = ({
  originalAmount,
  newAmount,
  differenceAmount,
  requiresCustomerPayment,
  conflictReason,
}) => {
  return (
    <div className="space-y-3 pt-3 border-t border-[var(--hairline)]">
      {/* Conflict message if slot is occupied */}
      {conflictReason && (
        <div className="p-3 pm-alert-bad text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{conflictReason}</span>
        </div>
      )}

      {/* Customer extension payment requirement notice */}
      {requiresCustomerPayment && (
        <div className="p-3 pm-alert-warn text-xs flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Customer payment required</p>
            <p className="mt-0.5 opacity-90">
              This extension needs {formatINR(differenceAmount)} additional payment from the customer. Ask the customer to extend from the ParkMitra app.
            </p>
          </div>
        </div>
      )}

      {/* Price breakdown table */}
      <div className="p-3.5 pm-inner space-y-2 text-xs">
        <div className="flex justify-between items-center">
          <span className="text-[var(--text-muted)]">Original Total Paid</span>
          <span className="font-semibold text-[var(--text)] font-mono tabular-nums">{formatINR(originalAmount)}</span>
        </div>
        <div className="flex justify-between items-center">
          <span className="text-[var(--text-muted)]">Recalculated Total</span>
          <span className="font-semibold text-[var(--text)] font-mono tabular-nums">{formatINR(newAmount)}</span>
        </div>
        <div className="pt-2 border-t border-[var(--hairline)] flex justify-between items-center text-sm font-semibold">
          <span>Net Difference</span>
          <span className={`font-mono tabular-nums ${differenceAmount > 0 ? 'text-[var(--warn)]' : 'text-[var(--ok)]'}`}>
            {differenceAmount > 0
              ? `+${formatINR(differenceAmount)} (Unpaid)`
              : differenceAmount < 0
              ? `${formatINR(differenceAmount)} (Non-refundable)`
              : '₹0 (Even)'}
          </span>
        </div>
      </div>

      {!requiresCustomerPayment && !conflictReason && (
        <div className="flex items-center gap-1.5 text-xs text-[var(--ok)]">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>Slot is available and no additional fee is due.</span>
        </div>
      )}
    </div>
  );
};
