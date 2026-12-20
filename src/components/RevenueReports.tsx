import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileSpreadsheet,
  TrendingUp,
  CreditCard,
  Clock,
  Printer,
  Percent,
  Receipt,
  X,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { isRealApi } from '../config/integration';
import {
  AdminCreatePayoutResponse,
  AdminPayoutDetail,
  AdminPayoutListItem,
  AdminPayoutStatus,
  AdminRefundItem,
  AdminRefundStatus,
  HostPayout,
} from '../types';
import {
  useAdminRevenueOverview,
  useHoldPayout,
  useReleasePayout,
} from '../hooks/useAdminRevenue';
import { getErrorMessage } from '../services/apiClient';
import { PayoutStatus, RefundStatus } from '../constants/statuses';
import { revenueService } from '../services/revenueService';
import { ConfirmDialog } from './ConfirmDialog';
import { Avatar } from './common/Avatar';
import { StatusIndicator } from './common/StatusIndicator';
import { InfoTip } from './common/InfoTip';
import { RevenueOverviewTab } from './revenue/RevenueOverviewTab';
import { ReadyToPayTab } from './revenue/ReadyToPayTab';
import { PayoutsListTab } from './revenue/PayoutsListTab';
import { RefundsListTab } from './revenue/RefundsListTab';
import { PayoutDetailDrawer } from './revenue/PayoutDetailDrawer';
import { MarkPayoutPaidDialog } from './revenue/MarkPayoutPaidDialog';
import { MarkRefundedDialog } from './revenue/MarkRefundedDialog';
import { MonthlyStatementDialog } from './revenue/MonthlyStatementDialog';
import {
  RevenueTab,
  canActOnRevenue,
  canOpenCompanySettings,
  computeMonthlyRevenueStats,
  formatINR,
  generateRevenueCSV,
  getCurrentIstDateString,
  getRevenueMonthOptions,
  resolvePayoutStatusFromSearch,
  resolveRefundStatusFromSearch,
  resolveRevenueMonthFromSearch,
  resolveRevenueTabFromSearch,
} from '../utils/revenue';

const MockRevenueReports: React.FC = () => {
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
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-page-title text-[var(--text)]">
            Revenue &amp; Payouts
          </h1>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-1">
            Gross Booking Value (GBV), ParkMitra commission splits, GST compliance, and automated host payouts.
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Month Selector */}
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            aria-label="Select Billing Month"
            className="pm-select !w-auto min-w-[190px] font-medium cursor-pointer"
          >
            <option value="2026-11">November 2026 (Current)</option>
            <option value="2026-10">October 2026</option>
            <option value="2026-09">September 2026</option>
            <option value="ALL">All Time Cumulative</option>
          </select>

          {/* Export CSV button */}
          <button
            onClick={handleExportCSV}
            className="pm-btn-secondary-pill touch-manipulation"
          >
            <FileSpreadsheet className="w-4 h-4 text-[var(--text-subtle)]" />
            <span>Export CSV</span>
          </button>

          {/* Tax & Platform Statement button (ONE primary button) */}
          <button
            onClick={() => setShowTaxStatementModal(true)}
            className="pm-btn-primary-pill touch-manipulation"
          >
            <Receipt className="w-4 h-4" />
            <span>Generate Statement</span>
          </button>
        </div>
      </div>

      {/* 4 Financial KPI Tiles: Fluid responsive columns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        {/* Metric 1: GBV */}
        <div className="p-5 sm:p-6 rounded-3xl bg-[var(--hero)] text-[var(--on-hero)] float-elevated transition-colors">
          <div className="flex items-center justify-between gap-2 type-meta text-[var(--on-hero-muted)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium truncate">Gross Booking Value (GBV)</span>
              <InfoTip
                label="About GBV"
                content="Total booking payments collected in this billing period before commission and host payout deductions."
                onHero
              />
            </div>
            <TrendingUp className="w-4 h-4 text-[var(--on-hero-muted)] shrink-0" />
          </div>
          <div className="mt-3">
            <span className="type-kpi-hero text-[var(--on-hero)]">
              {formatINR(stats.grossBookingValueINR)}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--hero-track)] type-meta text-[var(--on-hero-muted)] flex items-center justify-between">
            <span>Total Bookings:</span>
            <span className="font-semibold text-[var(--on-hero)] tabular-nums">
              {stats.totalBookingsCount} orders
            </span>
          </div>
        </div>

        {/* Metric 2: Platform Revenue */}
        <div className="p-5 sm:p-6 pm-card transition-colors">
          <div className="flex items-center justify-between gap-2 type-meta text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium truncate">ParkMitra Commission</span>
              <InfoTip
                label="About ParkMitra commission"
                content="Net platform fee earned from host spaces, shown alongside collected GST."
              />
            </div>
            <Percent className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
          </div>
          <div className="mt-3">
            <span className="type-kpi text-[var(--text)]">
              {formatINR(stats.platformCommissionINR)}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--hairline)] type-meta text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>GST (18% on fee):</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.gstCollectedINR)}
            </span>
          </div>
        </div>

        {/* Metric 3: Host Payouts Total */}
        <div className="p-5 sm:p-6 pm-card transition-colors">
          <div className="flex items-center justify-between gap-2 type-meta text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium truncate">Host Net Disbursements</span>
              <InfoTip
                label="About host net disbursements"
                content="Total net settlement payable to space hosts after commission deduction."
              />
            </div>
            <CreditCard className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
          </div>
          <div className="mt-3">
            <span className="type-kpi text-[var(--text)]">
              {formatINR(stats.hostPayoutsTotalINR)}
            </span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--hairline)] type-meta text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>Avg / Booking:</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.averageBookingValueINR)}
            </span>
          </div>
        </div>

        {/* Metric 4: Settlement Status */}
        <div className="p-5 sm:p-6 pm-card transition-colors">
          <div className="flex items-center justify-between gap-2 type-meta text-[var(--text-muted)]">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-medium truncate">Settlement Status</span>
              <InfoTip
                label="About settlement status"
                content="Pending payouts awaiting transfer compared against already settled payouts."
                align="right"
              />
            </div>
            <Clock className="w-4 h-4 text-[var(--text-subtle)] shrink-0" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="type-kpi text-[var(--text)]">
              {formatINR(stats.pendingPayoutsINR)}
            </span>
            <span className="type-meta text-[var(--text-muted)] font-sans">pending</span>
          </div>
          <div className="mt-3 pt-3 border-t border-[var(--hairline)] type-meta text-[var(--text-muted)] flex items-center justify-between font-sans">
            <span>Settled Payouts:</span>
            <span className="font-semibold text-[var(--text)] tabular-nums">
              {formatINR(stats.paidPayoutsINR)}
            </span>
          </div>
        </div>
      </div>

      {/* Host Payouts & Settlements Container */}
      <div className="pm-table-card transition-colors">
        <div className="p-5 sm:px-6 border-b border-[var(--hairline)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="type-card-title text-[var(--text)]">
                Host Settlement Ledger ({selectedMonth})
              </h2>
              <InfoTip
                label="About settlement ledger"
                content="Monthly settlement queue per host, showing gross bookings, commission, and net payout."
              />
            </div>
            <p className="type-meta text-[var(--text-muted)] mt-0.5">
              Disbursements to registered space owners via Bank NEFT / Instant UPI
            </p>
          </div>

          {pendingPayoutsList.length > 0 && (
            <button
              onClick={() => setShowDisburseAllModal(true)}
              className="pm-btn-primary-pill touch-manipulation"
            >
              Disburse All Pending ({pendingPayoutsList.length})
            </button>
          )}
        </div>

        {/* 1. Mobile Card Stack (< 768px) */}
        <div className="md:hidden divide-y divide-[var(--hairline)]">
          {currentPayouts.length === 0 ? (
            <div className="py-10 text-center text-[var(--text-muted)] text-xs p-5">
              No payout records for {selectedMonth}.
            </div>
          ) : (
            currentPayouts.map((p) => (
              <div key={p.id} className={`p-5 space-y-3 ${p.status === 'pending' ? 'pm-card-action' : ''}`}>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar id={p.hostId || p.hostName} name={p.hostName} />
                    <div className="min-w-0">
                      <h4 className="font-bold text-[var(--text)] text-xs truncate">{p.hostName}</h4>
                      <span className="font-mono text-[10px] text-[var(--text-subtle)] block truncate">
                        {p.bankAccountMasked} · {p.ifscCode}
                      </span>
                    </div>
                  </div>
                  <StatusIndicator
                    label={p.status === 'paid' ? 'Settled' : 'Pending'}
                    tone={p.status === 'paid' ? 'ok' : 'warn'}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 p-2.5 pm-inner text-center text-xs">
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
                    className="pm-btn-secondary-pill w-full touch-manipulation"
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
          <table className="pm-table type-body">
            <thead>
              <tr>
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
            <tbody>
              {currentPayouts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[var(--text-muted)] type-body">
                    No payout records for {selectedMonth}.
                  </td>
                </tr>
              ) : (
                currentPayouts.map((p) => (
                  <tr
                    key={p.id}
                    className={p.status === 'pending' ? 'pm-row-action' : ''}
                  >
                    <td className="py-3.5 px-4 font-mono font-medium text-[var(--text)]">
                      {p.id}
                      <div className="text-[11px] text-[var(--text-subtle)] font-sans">
                        Month: {p.month}
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar id={p.hostId || p.hostName} name={p.hostName} />
                        <div>
                          <div className="font-semibold text-[var(--text)]">
                            {p.hostName}
                          </div>
                          <div className="type-meta text-[var(--text-muted)]">
                            {p.hostPhone}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-mono text-[var(--text)] font-medium">
                        {p.bankAccountMasked}
                      </div>
                      <div className="text-[11px] text-[var(--text-subtle)] font-mono">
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
                      <StatusIndicator
                        label={p.status === 'paid' ? 'Settled' : 'Pending'}
                        tone={p.status === 'paid' ? 'ok' : 'warn'}
                      />
                      {p.transactionRef && (
                        <div className="text-[11px] text-[var(--text-subtle)] font-mono mt-0.5">
                          {p.transactionRef}
                        </div>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      {p.status === 'pending' ? (
                        <button
                          onClick={() => setPayoutToDisburse(p)}
                          className="pm-btn-secondary-pill"
                        >
                          Disburse
                        </button>
                      ) : (
                        <span className="type-meta text-[var(--text-subtle)]">Disbursed</span>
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
        <div className="fixed inset-0 z-50 pm-overlay flex items-end sm:items-center justify-center sm:p-4">
          <div className="pm-dialog rounded-t-[28px] sm:rounded-[28px] max-w-2xl w-full max-h-[95dvh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200">
            <div className="px-5 sm:px-6 py-4 border-b border-[var(--hairline)] flex items-center justify-between print:hidden shrink-0">
              <div className="flex items-center gap-2">
                <Receipt className="w-4 h-4 text-[var(--text-muted)]" />
                <h3 className="type-card-title text-[var(--text)]">
                  ParkMitra Monthly Tax &amp; Revenue Statement
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => window.print()}
                  className="pm-btn-secondary-pill"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
                <button
                  onClick={() => setShowTaxStatementModal(false)}
                  className="pm-btn-ghost-pill !px-0 w-11"
                  aria-label="Close statement"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Printable Statement Document */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-6 text-xs text-[var(--text)] flex-1">
              {/* Entity Header */}
              <div className="flex items-start justify-between border-b border-[var(--hairline)] pb-4">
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
                <div className="border border-[var(--hairline)] rounded-[18px] overflow-hidden">
                  <table className="w-full text-xs">
                    <tbody className="divide-y divide-[var(--hairline)]">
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
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--text)] font-semibold">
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
                        <td className="py-2.5 px-4 text-right font-mono text-[var(--ok)]">
                          {formatINR(stats.paidPayoutsINR)}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Legal Note */}
              <div className="p-3.5 pm-inner text-[11px] text-[var(--text-muted)]">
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
                  <div className="font-bold text-[var(--text)]">ParkMitra Finance HQ</div>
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

interface RevenueToastState {
  type: 'success' | 'error';
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

const RealRevenueReports: React.FC = () => {
  const { currentUser, navigate } = useAdmin();
  const canAct = canActOnRevenue(currentUser?.role);
  const canConfigureCompany = canOpenCompanySettings(currentUser?.role);

  const monthOptions = useMemo(() => getRevenueMonthOptions(), []);
  const currentIstMonth = useMemo(() => getCurrentIstDateString().slice(0, 7), []);

  const [activeTab, setActiveTab] = useState<RevenueTab>(() =>
    typeof window !== 'undefined'
      ? resolveRevenueTabFromSearch(window.location.search)
      : 'revenue'
  );
  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    typeof window !== 'undefined'
      ? resolveRevenueMonthFromSearch(window.location.search, getRevenueMonthOptions())
      : getCurrentIstDateString().slice(0, 7)
  );
  const [payoutStatusFilter, setPayoutStatusFilter] = useState<'all' | AdminPayoutStatus>(() =>
    typeof window !== 'undefined'
      ? resolvePayoutStatusFromSearch(window.location.search)
      : 'all'
  );
  const [refundStatusFilter, setRefundStatusFilter] = useState<'all' | AdminRefundStatus>(() =>
    typeof window !== 'undefined'
      ? resolveRefundStatusFromSearch(window.location.search)
      : 'all'
  );
  const [refundsPendingCount, setRefundsPendingCount] = useState<number | undefined>(undefined);

  const [statementOpen, setStatementOpen] = useState(false);
  const [isDownloadingCsv, setIsDownloadingCsv] = useState(false);
  const [isDownloadingPendingCsv, setIsDownloadingPendingCsv] = useState(false);

  const [selectedPayoutId, setSelectedPayoutId] = useState<string | null>(null);
  const [payoutToMarkPaid, setPayoutToMarkPaid] = useState<
    AdminPayoutListItem | AdminPayoutDetail | null
  >(null);
  const [payoutToHold, setPayoutToHold] = useState<
    AdminPayoutListItem | AdminPayoutDetail | null
  >(null);
  const [payoutToRelease, setPayoutToRelease] = useState<
    AdminPayoutListItem | AdminPayoutDetail | null
  >(null);
  const [refundToMark, setRefundToMark] = useState<AdminRefundItem | null>(null);

  const [actionDialogError, setActionDialogError] = useState<string | null>(null);
  const [toast, setToast] = useState<RevenueToastState | null>(null);

  const tabRefs = useRef<Partial<Record<RevenueTab, HTMLButtonElement | null>>>({});

  const holdMutation = useHoldPayout();
  const releaseMutation = useReleasePayout();

  // Overview query powers the Revenue tab and provides badge counts for the tab bar
  const {
    data: overviewData,
    isLoading: isOverviewLoading,
    isFetching: isOverviewFetching,
    isPlaceholderData: isOverviewPlaceholder,
    isError: isOverviewError,
    error: overviewError,
    refetch: refetchOverview,
  } = useAdminRevenueOverview(selectedMonth);

  const showToast = useCallback((next: RevenueToastState) => {
    setToast(next);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const duration = toast.actionLabel ? 8000 : 5000;
    const timer = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const syncUrlState = useCallback(
    (
      nextTab: RevenueTab,
      nextMonth: string,
      nextPayoutStatus: 'all' | AdminPayoutStatus,
      nextRefundStatus: 'all' | AdminRefundStatus
    ) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams(window.location.search);
      params.set('tab', nextTab);

      if (nextTab === 'revenue') {
        params.set('month', nextMonth);
        params.delete('status');
      } else if (nextTab === 'ready') {
        params.delete('status');
      } else if (nextTab === 'payouts') {
        if (nextPayoutStatus !== 'all') {
          params.set('status', nextPayoutStatus);
        } else {
          params.delete('status');
        }
      } else if (nextTab === 'refunds') {
        if (nextRefundStatus !== 'all') {
          params.set('status', nextRefundStatus);
        } else {
          params.delete('status');
        }
      }

      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`
      );
    },
    []
  );

  // Listen to browser back/forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      setActiveTab(resolveRevenueTabFromSearch(window.location.search));
      setSelectedMonth(resolveRevenueMonthFromSearch(window.location.search, monthOptions));
      setPayoutStatusFilter(resolvePayoutStatusFromSearch(window.location.search));
      setRefundStatusFilter(resolveRefundStatusFromSearch(window.location.search));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [monthOptions]);

  const handleTabChange = (
    nextTab: RevenueTab,
    nextStatus?: 'all' | AdminPayoutStatus | AdminRefundStatus
  ) => {
    const resolvedPayoutStatus: 'all' | AdminPayoutStatus =
      nextTab === 'payouts' &&
      (nextStatus === 'all' ||
        nextStatus === PayoutStatus.pending ||
        nextStatus === PayoutStatus.onhold ||
        nextStatus === PayoutStatus.paid)
        ? nextStatus
        : payoutStatusFilter;
    const resolvedRefundStatus: 'all' | AdminRefundStatus =
      nextTab === 'refunds' &&
      (nextStatus === 'all' ||
        nextStatus === RefundStatus.pending ||
        nextStatus === RefundStatus.refunded)
        ? nextStatus
        : refundStatusFilter;

    setActiveTab(nextTab);
    if (nextTab === 'payouts' && nextStatus !== undefined) {
      setPayoutStatusFilter(resolvedPayoutStatus);
    }
    if (nextTab === 'refunds' && nextStatus !== undefined) {
      setRefundStatusFilter(resolvedRefundStatus);
    }
    syncUrlState(nextTab, selectedMonth, resolvedPayoutStatus, resolvedRefundStatus);
  };

  const handleMonthChange = (nextMonth: string) => {
    const valid = monthOptions.some((opt) => opt.value === nextMonth)
      ? nextMonth
      : currentIstMonth;
    setSelectedMonth(valid);
    syncUrlState(activeTab, valid, payoutStatusFilter, refundStatusFilter);
  };

  const handlePayoutStatusFilterChange = (nextStatus: 'all' | AdminPayoutStatus) => {
    setPayoutStatusFilter(nextStatus);
    syncUrlState('payouts', selectedMonth, nextStatus, refundStatusFilter);
  };

  const handleRefundStatusFilterChange = (nextStatus: 'all' | AdminRefundStatus) => {
    setRefundStatusFilter(nextStatus);
    syncUrlState('refunds', selectedMonth, payoutStatusFilter, nextStatus);
  };

  const handleTabKeyDown = (e: React.KeyboardEvent, currentId: RevenueTab) => {
    const tabs: RevenueTab[] = ['revenue', 'ready', 'payouts', 'refunds'];
    const currentIndex = tabs.indexOf(currentId);
    if (currentIndex === -1) return;

    let nextIndex = currentIndex;
    if (e.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % tabs.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = tabs.length - 1;
    } else {
      return;
    }

    e.preventDefault();
    const nextTab = tabs[nextIndex];
    handleTabChange(nextTab);
    tabRefs.current[nextTab]?.focus();
  };

  const handleDownloadMonthlyCsv = async () => {
    if (isDownloadingCsv) return;
    setIsDownloadingCsv(true);
    try {
      await revenueService.downloadRevenueCsv(selectedMonth);
    } catch (err) {
      showToast({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setIsDownloadingCsv(false);
    }
  };

  const handleDownloadPendingCsv = async () => {
    if (isDownloadingPendingCsv) return;
    setIsDownloadingPendingCsv(true);
    try {
      await revenueService.downloadPendingPayoutsCsv();
    } catch (err) {
      showToast({ type: 'error', message: getErrorMessage(err) });
    } finally {
      setIsDownloadingPendingCsv(false);
    }
  };

  const handlePayoutCreated = (res: AdminCreatePayoutResponse) => {
    showToast({
      type: 'success',
      message: `Payout ${res.reference} created for ${formatINR(res.totalPayout)}`,
      actionLabel: 'View payouts',
      onAction: () => handleTabChange('payouts', 'all'),
    });
  };

  const handleConfirmHold = async (reason?: string) => {
    if (!payoutToHold || !reason) return;
    setActionDialogError(null);
    try {
      const updated = await holdMutation.mutateAsync({
        id: payoutToHold.id,
        body: { reason },
      });
      showToast({
        type: 'success',
        message: `Payout ${updated.payoutReference} placed on hold.`,
      });
    } catch (err) {
      const message = getErrorMessage(err);
      setActionDialogError(message);
      showToast({ type: 'error', message });
      throw err;
    }
  };

  const handleConfirmRelease = async () => {
    if (!payoutToRelease) return;
    setActionDialogError(null);
    try {
      const updated = await releaseMutation.mutateAsync(payoutToRelease.id);
      showToast({
        type: 'success',
        message: `Hold released on payout ${updated.payoutReference}.`,
      });
    } catch (err) {
      const message = getErrorMessage(err);
      setActionDialogError(message);
      showToast({ type: 'error', message });
      throw err;
    }
  };

  const readyHostsCount = overviewData?.position.readyToPay.hosts;
  const pendingPayoutsCount = overviewData?.position.pendingPayouts.count;
  const pendingRefundsCount =
    refundsPendingCount ?? overviewData?.position.refundsPending?.count;

  const tabs: { id: RevenueTab; label: string; count?: number }[] = [
    { id: 'revenue', label: 'Revenue' },
    { id: 'ready', label: 'Ready to pay', count: readyHostsCount },
    { id: 'payouts', label: 'Payouts', count: pendingPayoutsCount },
    { id: 'refunds', label: 'Refunds', count: pendingRefundsCount },
  ];

  return (
    <div className="space-y-6 w-full min-w-0">
      {/* Page Header */}
      <div className="min-w-0">
        <h1 className="type-page-title text-[var(--text)]">Revenue &amp; Payouts</h1>
        <p className="type-page-subtitle text-[var(--text-muted)] mt-1">
          Monthly booking revenue, platform commission, and host payout batches.
        </p>
      </div>

      {/* Primary Segmented Tab Bar */}
      <div
        role="tablist"
        aria-label="Revenue and payouts sections"
        className="pm-tabs-track no-scrollbar snap-x max-w-full"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              onClick={() => handleTabChange(tab.id)}
              onKeyDown={(e) => handleTabKeyDown(e, tab.id)}
              className={`pm-tab snap-start touch-manipulation ${
                isActive ? 'pm-tab--active' : ''
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="pm-tab-count">{tab.count}</span>
              )}
            </button>
          );
        })}
      </div>

      {/* Tab Content */}
      {activeTab === 'revenue' && (
        <RevenueOverviewTab
          month={selectedMonth}
          monthOptions={monthOptions}
          onMonthChange={handleMonthChange}
          data={overviewData}
          isLoading={isOverviewLoading}
          isFetching={isOverviewFetching}
          isPlaceholderData={isOverviewPlaceholder}
          isError={isOverviewError}
          error={overviewError}
          onRefresh={() => refetchOverview()}
          onDownloadCsv={handleDownloadMonthlyCsv}
          isDownloadingCsv={isDownloadingCsv}
          onOpenStatement={() => setStatementOpen(true)}
          onNavigateTab={(tab, status) => handleTabChange(tab, status)}
        />
      )}

      {activeTab === 'ready' && (
        <ReadyToPayTab
          canAct={canAct}
          onPayoutCreated={handlePayoutCreated}
          onOpenBooking={(bookingReference) => {
            navigate(`/bookings?search=${encodeURIComponent(bookingReference)}`);
          }}
        />
      )}

      {activeTab === 'payouts' && (
        <PayoutsListTab
          canAct={canAct}
          statusFilter={payoutStatusFilter}
          onStatusFilterChange={handlePayoutStatusFilterChange}
          onViewPayout={(id) => setSelectedPayoutId(id)}
          onMarkPaid={(p) => setPayoutToMarkPaid(p)}
          onHold={(p) => {
            setActionDialogError(null);
            setPayoutToHold(p);
          }}
          onRelease={(p) => {
            setActionDialogError(null);
            setPayoutToRelease(p);
          }}
          onDownloadPendingCsv={handleDownloadPendingCsv}
          isDownloadingPendingCsv={isDownloadingPendingCsv}
        />
      )}

      {activeTab === 'refunds' && (
        <RefundsListTab
          canAct={canAct}
          statusFilter={refundStatusFilter}
          onStatusFilterChange={handleRefundStatusFilterChange}
          onOpenBooking={(bookingReference) => {
            navigate(`/bookings?search=${encodeURIComponent(bookingReference)}`);
          }}
          onMarkRefunded={(r) => setRefundToMark(r)}
          onPendingCountChange={(count) => setRefundsPendingCount(count)}
        />
      )}

      {/* Payout Detail Drawer */}
      <PayoutDetailDrawer
        payoutId={selectedPayoutId}
        canAct={canAct}
        onClose={() => setSelectedPayoutId(null)}
        onOpenBooking={(bookingReference) => {
          setSelectedPayoutId(null);
          navigate(`/bookings?search=${encodeURIComponent(bookingReference)}`);
        }}
        onMarkPaid={(p) => setPayoutToMarkPaid(p)}
        onHold={(p) => {
          setActionDialogError(null);
          setPayoutToHold(p);
        }}
        onRelease={(p) => {
          setActionDialogError(null);
          setPayoutToRelease(p);
        }}
      />

      {/* Mark Payout as Paid Dialog */}
      <MarkPayoutPaidDialog
        payout={payoutToMarkPaid}
        isOpen={Boolean(payoutToMarkPaid)}
        onClose={() => setPayoutToMarkPaid(null)}
        onSuccess={(updated) => {
          showToast({
            type: 'success',
            message: `Payout ${updated.payoutReference} marked as paid.`,
          });
        }}
        onErrorToast={(message) => showToast({ type: 'error', message })}
      />

      {/* Put on Hold ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(payoutToHold)}
        onClose={() => {
          setActionDialogError(null);
          setPayoutToHold(null);
        }}
        onConfirm={handleConfirmHold}
        title={payoutToHold ? `Put ${payoutToHold.payoutReference} on hold?` : 'Put payout on hold'}
        description={
          payoutToHold
            ? `Pauses payment for ${payoutToHold.hostName} (${formatINR(
                payoutToHold.amount
              )}) until the hold is released.`
            : ''
        }
        reasonField={{
          label: 'Reason for hold',
          placeholder: 'e.g. Verifying updated host bank account details',
          minLength: 10,
          maxLength: 500,
          required: true,
          helperText: 'Minimum 10 characters. Recorded in the payout audit trail.',
        }}
        errorMessage={actionDialogError}
        confirmLabel="Put on hold"
        variant="primary"
        isLoading={holdMutation.isPending}
      />

      {/* Release Hold ConfirmDialog */}
      <ConfirmDialog
        isOpen={Boolean(payoutToRelease)}
        onClose={() => {
          setActionDialogError(null);
          setPayoutToRelease(null);
        }}
        onConfirm={handleConfirmRelease}
        title={
          payoutToRelease
            ? `Release hold on ${payoutToRelease.payoutReference}?`
            : 'Release payout hold'
        }
        description="This returns the payout to Pending. It does not pay it."
        errorMessage={actionDialogError}
        confirmLabel="Release hold"
        variant="primary"
        isLoading={releaseMutation.isPending}
      />

      {/* Mark as Refunded Dialog */}
      <MarkRefundedDialog
        refund={refundToMark}
        isOpen={Boolean(refundToMark)}
        onClose={() => setRefundToMark(null)}
        onSuccess={(updated) => {
          showToast({
            type: 'success',
            message: `Refund ${updated.reference} marked as refunded.`,
          });
        }}
        onErrorToast={(message) => showToast({ type: 'error', message })}
      />

      {/* Monthly Statement Dialog */}
      <MonthlyStatementDialog
        month={selectedMonth}
        isOpen={statementOpen}
        canConfigureCompany={canConfigureCompany}
        onClose={() => setStatementOpen(false)}
        onGoToCompanySettings={() => {
          setStatementOpen(false);
          navigate('/settings?tab=company');
        }}
      />

      {/* Accessible Toast Region */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 sm:top-20 sm:bottom-auto sm:right-6 z-50 max-w-md w-[calc(100vw-2rem)] sm:w-auto"
        >
          <div
            className={`pm-card-solid p-4 shadow-[var(--shadow-float)] border flex items-start gap-3 ${
              toast.type === 'error'
                ? 'border-[var(--bad)]'
                : 'border-[var(--ok)]'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-[var(--bad)] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-[var(--ok)] shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="flex-1 min-w-0 text-xs text-[var(--text)] space-y-2">
              <p className="leading-relaxed font-medium">{toast.message}</p>
              {toast.actionLabel && toast.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toast.onAction?.();
                    setToast(null);
                  }}
                  className="font-semibold underline underline-offset-4 text-[var(--text)] hover:opacity-80 cursor-pointer"
                >
                  {toast.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="p-1 rounded-full text-[var(--text-subtle)] hover:text-[var(--text)] shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export const RevenueReports: React.FC = () => {
  if (isRealApi('revenue')) {
    return <RealRevenueReports />;
  }
  return <MockRevenueReports />;
};

