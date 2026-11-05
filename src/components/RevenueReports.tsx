import React, { useState } from 'react';
import {
  FileSpreadsheet,
  TrendingUp,
  CreditCard,
  Clock,
  Printer,
  Percent,
  Receipt,
  X,
  CheckCircle,
  ArrowRight,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { HostPayout } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import {
  computeMonthlyRevenueStats,
  formatINR,
  generateRevenueCSV,
} from '../utils/revenue';

export const RevenueReports: React.FC = () => {
  const { bookings, payouts, disbursePayout, disburseAllPendingPayouts, companyDetails } = useAdmin();

  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');
  const [showTaxStatementModal, setShowTaxStatementModal] = useState<boolean>(false);
  const [payoutToDisburse, setPayoutToDisburse] = useState<HostPayout | null>(null);
  const [showDisburseAllModal, setShowDisburseAllModal] = useState<boolean>(false);
  const [isProcessingDisburse, setIsProcessingDisburse] = useState<boolean>(false);

  const stats = computeMonthlyRevenueStats(bookings, payouts, selectedMonth);

  const currentPayouts = selectedMonth === 'ALL'
    ? payouts
    : payouts.filter((p) => p.month === selectedMonth);

  const pendingPayoutsList = currentPayouts.filter((p) => p.status === 'pending');

  const handleExportCSV = () => {
    const filteredBookings = selectedMonth === 'ALL'
      ? bookings
      : bookings.filter((b) => b.createdAt.startsWith(selectedMonth));

    const csvContent = generateRevenueCSV(
      filteredBookings,
      selectedMonth === 'ALL' ? 'All Time' : selectedMonth
    );

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `ParkMitra_Revenue_Report_${selectedMonth}_${new Date().toISOString().slice(0, 10)}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Header & Month Filter Controls */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--text)] flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-[var(--text-subtle)]" />
            <span>Monthly Revenue & Host Settlement Reports</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Gross Booking Value (GBV), ParkMitra commission splits, GST compliance, and automated host payouts.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Month Selector */}
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select Billing Month"
            className="h-11 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs font-semibold text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
          >
            <option value="2026-11">November 2026 (Current)</option>
            <option value="2026-10">October 2026</option>
            <option value="2026-09">September 2026</option>
            <option value="ALL">All Time Cumulative</option>
          </select>

          {/* Export CSV button */}
          <button
            onClick={handleExportCSV}
            className="h-11 flex items-center gap-1.5 px-3.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] border border-[var(--border)] rounded-lg hover:bg-[var(--surface)] transition-colors cursor-pointer touch-manipulation"
          >
            <FileSpreadsheet className="w-4 h-4 text-[var(--text-subtle)]" />
            <span>Export CSV</span>
          </button>

          {/* Tax & Platform Statement button (ONE primary button) */}
          <button
            onClick={() => setShowTaxStatementModal(true)}
            className="h-11 flex items-center gap-1.5 px-3.5 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors shadow-xs cursor-pointer touch-manipulation"
          >
            <Receipt className="w-4 h-4" />
            <span>Generate Statement</span>
          </button>
        </div>
      </div>

      {/* 4 Financial KPI Tiles: Fluid responsive columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: GBV */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">Gross Booking Value (GBV)</span>
            <TrendingUp className="w-4 h-4 text-[var(--text-subtle)]" />
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(stats.grossBookingValueINR)}
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] flex items-center justify-between">
            <span>Total Bookings:</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {stats.totalBookingsCount} orders
            </span>
          </div>
        </div>

        {/* Metric 2: Platform Revenue */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">ParkMitra Commission</span>
            <Percent className="w-4 h-4 text-[var(--text-subtle)]" />
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(stats.platformCommissionINR)}
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>GST (18% on fee):</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.gstCollectedINR)}
            </span>
          </div>
        </div>

        {/* Metric 3: Host Payouts Total */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">Host Net Disbursements</span>
            <CreditCard className="w-4 h-4 text-[var(--text-subtle)]" />
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(stats.hostPayoutsTotalINR)}
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>Avg / Booking:</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.averageBookingValueINR)}
            </span>
          </div>
        </div>

        {/* Metric 4: Settlement Status */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span className="font-medium">Settlement Status</span>
            <Clock className="w-4 h-4 text-[var(--text-subtle)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(stats.pendingPayoutsINR)}
            </span>
            <span className="text-xs text-[var(--text-muted)] font-sans">pending</span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>Settled Payouts:</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.paidPayoutsINR)}
            </span>
          </div>
        </div>
      </div>

      {/* Host Payouts & Settlements Container */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs transition-colors">
        <div className="px-5 py-4 border-b border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Host Settlement Ledger ({selectedMonth})
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Disbursements to registered space owners via Bank NEFT / Instant UPI
            </p>
          </div>

          {pendingPayoutsList.length > 0 && (
            <button
              onClick={() => setShowDisburseAllModal(true)}
              className="h-10 px-4 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors cursor-pointer touch-manipulation shadow-xs"
            >
              Disburse All Pending ({pendingPayoutsList.length})
            </button>
          )}
        </div>

        {/* 1. Mobile Card Stack (< 768px) */}
        <div className="md:hidden divide-y divide-[var(--border)]">
          {currentPayouts.length === 0 ? (
            <div className="py-10 text-center text-[var(--text-muted)] text-xs p-4">
              No payout records for {selectedMonth}.
            </div>
          ) : (
            currentPayouts.map((p) => (
              <div key={p.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="font-bold text-[var(--text)] text-xs">{p.hostName}</h4>
                    <span className="font-mono text-[10px] text-[var(--text-subtle)]">
                      {p.bankAccountMasked} · {p.ifscCode}
                    </span>
                  </div>
                  <div>
                    {p.status === 'paid' ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                        <CheckCircle className="w-3 h-3" />
                        Settled
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
                        <Clock className="w-3 h-3" />
                        Pending
                      </span>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 py-2 border-y border-[var(--border)] text-center text-xs">
                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">Gross</span>
                    <span className="font-mono text-[var(--text-muted)]">{formatINR(p.grossBookingsINR)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">Fee</span>
                    <span className="font-mono text-[var(--text-muted)]">-{formatINR(p.commissionDeductedINR)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">Net Payout</span>
                    <span className="font-mono font-bold text-[var(--text)]">{formatINR(p.netPayoutINR)}</span>
                  </div>
                </div>

                {p.status === 'pending' && (
                  <button
                    onClick={() => setPayoutToDisburse(p)}
                    className="w-full min-h-[40px] text-xs font-semibold text-[var(--status-success)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded-lg transition-colors cursor-pointer touch-manipulation"
                  >
                    Disburse Now
                  </button>
                )}
                {p.transactionRef && (
                  <div className="text-[10px] text-[var(--text-subtle)] font-mono text-center">
                    Ref: {p.transactionRef}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* 2. Desktop High-Density Table (>= 768px) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider sticky top-0">
                <th className="py-3.5 px-4">Payout ID</th>
                <th className="py-3.5 px-4">Host Details</th>
                <th className="py-3.5 px-4">Bank / UPI Route</th>
                <th className="py-3.5 px-4 text-right">Gross</th>
                <th className="py-3.5 px-4 text-right">Platform Fee</th>
                <th className="py-3.5 px-4 text-right">Net Payout</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {currentPayouts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[var(--text-muted)] text-xs">
                    No payout records for {selectedMonth}.
                  </td>
                </tr>
              ) : (
                currentPayouts.map((p) => (
                  <tr
                    key={p.id}
                    className="hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <td className="py-3.5 px-4 font-mono font-medium text-[var(--text)]">
                      {p.id}
                      <div className="text-[10px] text-[var(--text-subtle)] font-sans">
                        Month: {p.month}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[var(--text)]">
                        {p.hostName}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {p.hostPhone}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[var(--text)] font-medium">
                        {p.bankAccountMasked}
                      </div>
                      <div className="text-[10px] text-[var(--text-subtle)] font-mono">
                        {p.ifscCode} · {p.upiId}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums font-mono text-[var(--text-muted)]">
                      {formatINR(p.grossBookingsINR)}
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums font-mono text-[var(--text-muted)] font-medium">
                      -{formatINR(p.commissionDeductedINR)}
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums font-mono font-bold text-[var(--text)]">
                      {formatINR(p.netPayoutINR)}
                    </td>

                    <td className="py-3.5 px-4">
                      {p.status === 'paid' ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                          <CheckCircle className="w-3 h-3 text-[var(--status-success)]" />
                          Settled
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
                          <Clock className="w-3 h-3 text-[var(--status-warning)]" />
                          Pending
                        </span>
                      )}
                      {p.transactionRef && (
                        <div className="text-[10px] text-[var(--text-subtle)] font-mono mt-0.5">
                          {p.transactionRef}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {p.status === 'pending' ? (
                        <button
                          onClick={() => setPayoutToDisburse(p)}
                          className="min-h-[32px] px-2.5 py-1 text-xs font-semibold text-[var(--status-success)] bg-[var(--status-success-bg)] border border-[var(--status-success-border)] rounded hover:opacity-90 transition-opacity cursor-pointer"
                        >
                          Disburse
                        </button>
                      ) : (
                        <span className="text-[11px] text-[var(--text-subtle)]">Disbursed</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Official Monthly Tax Statement Modal (Printable) */}
      {showTaxStatementModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-t-2xl sm:rounded-xl shadow-2xl max-w-2xl w-full max-h-[95dvh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200">
            <div className="px-5 sm:px-6 py-4 border-b border-[var(--border)] flex items-center justify-between print:hidden shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[var(--accent-text)]" />
                <h3 className="text-sm font-bold text-[var(--text)]">
                  ParkMitra Monthly Tax & Revenue Statement
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[var(--text)] bg-[var(--surface-2)] border border-[var(--border)] rounded-lg hover:bg-[var(--surface)] flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setShowTaxStatementModal(false)}
                  className="w-9 h-9 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg cursor-pointer"
                  aria-label="Close statement"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Statement Document (Forces clean white bg & dark text on print) */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-[var(--text)] flex-1">
              {/* Entity Header */}
              <div className="flex items-start justify-between border-b border-[var(--border)] pb-4">
                <div>
                  <h1 className="text-base font-bold text-[var(--text)]">
                    {companyDetails?.legalName || 'ParkMitra Urban Mobility Private Limited'}
                  </h1>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                    CIN: {companyDetails?.cin || 'U63090KA2024PTC184920'}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)] font-mono">
                    GSTIN: {companyDetails?.gstin || '29AAACP1234M1Z5'} · {companyDetails?.city}, {companyDetails?.state} {companyDetails?.pincode}
                  </p>
                </div>
                <div className="text-right">
                  <span className="font-mono text-xs font-bold text-[var(--text)] block">
                    PERIOD: {selectedMonth}
                  </span>
                  <span className="text-[10px] text-[var(--text-subtle)] block mt-0.5 font-mono">
                    ISSUED: {new Date().toLocaleDateString('en-IN')}
                  </span>
                </div>
              </div>

              {/* Statement Summary Table */}
              <div className="space-y-2">
                <h4 className="font-semibold text-xs text-[var(--text)]">
                  Executive Financial Ledger Summary
                </h4>
                <div className="border border-[var(--border)] rounded-lg overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[var(--border)]">
                      <tr className="bg-[var(--surface-2)]">
                        <td className="py-2.5 px-4 font-medium text-[var(--text)]">Gross Booking Value (GBV)</td>
                        <td className="py-2.5 px-4 text-right font-mono font-bold text-[var(--text)]">
                          {formatINR(stats.grossBookingValueINR)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          ParkMitra Platform Commission (15% Net)
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--accent-text)] font-semibold">
                          {formatINR(stats.platformCommissionINR)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          GST Collected (18% on Intermediary Service Fee)
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text)]">
                          {formatINR(stats.gstCollectedINR)}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 px-4 text-[var(--text-muted)]">
                          Host Net Earnings Disbursable
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono font-semibold text-[var(--text)]">
                          {formatINR(stats.hostPayoutsTotalINR)}
                        </td>
                      </tr>
                      <tr className="bg-[var(--surface-2)] font-bold">
                        <td className="py-2.5 px-4 text-[var(--text)]">Already Disbursed to Host Bank Accounts</td>
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--status-success)]">
                          {formatINR(stats.paidPayoutsINR)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Legal Note */}
              <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text-muted)]">
                Intermediary electronic commerce statement generated in accordance with Section 9(5) of the CGST Act and TDS provisions under Section 194-O of the Income Tax Act.
              </div>

              {/* Signoff */}
              <div className="pt-4 flex justify-between items-end text-xs">
                <div>
                  <p className="font-semibold text-[var(--text)]">Prepared by:</p>
                  <p className="text-[var(--text-muted)]">Kunal Verma (Lead Ops & Accounts)</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-[10px] text-[var(--text-subtle)]">AUTHORIZED DIGITAL SEAL</div>
                  <div className="font-bold text-[var(--accent-text)]">ParkMitra Finance HQ</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Single Payout Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!payoutToDisburse}
        onClose={() => setPayoutToDisburse(null)}
        onConfirm={async () => {
          if (!payoutToDisburse) return;
          setIsProcessingDisburse(true);
          try {
            await disbursePayout(payoutToDisburse.id);
            setPayoutToDisburse(null);
          } finally {
            setIsProcessingDisburse(false);
          }
        }}
        title="Disburse Host Settlement"
        description={
          payoutToDisburse
            ? `Release net payout of ${formatINR(payoutToDisburse.netPayoutINR)} to ${payoutToDisburse.hostName} (${payoutToDisburse.bankAccountMasked || payoutToDisburse.upiId}) for month ${payoutToDisburse.month}?`
            : ''
        }
        confirmLabel="Confirm Disbursement"
        variant="primary"
        isLoading={isProcessingDisburse}
      />

      {/* Bulk Payout Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDisburseAllModal}
        onClose={() => setShowDisburseAllModal(false)}
        onConfirm={async () => {
          setIsProcessingDisburse(true);
          try {
            await disburseAllPendingPayouts(selectedMonth);
            setShowDisburseAllModal(false);
          } finally {
            setIsProcessingDisburse(false);
          }
        }}
        title="Disburse All Pending Settlements"
        description={`You are about to release bank disbursements for all ${pendingPayoutsList.length} pending hosts totaling ${formatINR(
          pendingPayoutsList.reduce((acc, p) => acc + p.netPayoutINR, 0)
        )} for billing cycle ${selectedMonth}. Type CONFIRM to proceed with the transaction batch.`}
        confirmLabel="Disburse All Pending"
        variant="danger"
        requiresConfirmText="CONFIRM"
        isLoading={isProcessingDisburse}
      />
    </div>
  );
};
