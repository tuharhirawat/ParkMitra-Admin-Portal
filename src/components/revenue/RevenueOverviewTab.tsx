import React from 'react';
import {
  ArrowRight,
  Download,
  FileText,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { AdminRevenueOverview } from '../../types';
import { getErrorMessage } from '../../services/apiClient';
import { PayoutStatus, RefundStatus } from '../../constants/statuses';
import {
  RevenueMonthOption,
  RevenueTab,
  formatINR,
  formatRevenueMonthLabel,
  formatRevenuePlainDate,
} from '../../utils/revenue';
import { formatDashboardGrowth, formatDashboardIstTime } from '../../utils/dashboard';
import { DeltaChip } from '../common/DeltaChip';
import { ErrorState } from '../common/ErrorState';
import { InfoTip } from '../common/InfoTip';
import { LiveChip } from '../common/LiveChip';
import { Skeleton } from '../common/Skeletons';
import { RevenueDailyChart } from './RevenueDailyChart';

export interface RevenueOverviewTabProps {
  month: string;
  monthOptions: RevenueMonthOption[];
  onMonthChange: (nextMonth: string) => void;
  data?: AdminRevenueOverview;
  isLoading: boolean;
  isFetching: boolean;
  isPlaceholderData: boolean;
  isError: boolean;
  error: unknown;
  onRefresh: () => void;
  onDownloadCsv: () => void;
  isDownloadingCsv: boolean;
  onOpenStatement: () => void;
  onNavigateTab: (tab: RevenueTab, status?: PayoutStatus | RefundStatus) => void;
}

const RevenueOverviewSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading revenue overview">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
      {Array.from({ length: 3 }).map((_, idx) => (
        <div key={idx} className="p-[22px] min-h-[188px] pm-card space-y-4">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-9 w-32" />
          <Skeleton className="h-3.5 w-44" />
          <Skeleton className="h-3.5 w-40" />
        </div>
      ))}
    </div>
    <div className="pm-card-solid p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <Skeleton className="h-48 w-full rounded-[16px]" />
    </div>
    <div className="pm-card-solid p-5 sm:p-6 space-y-4">
      <Skeleton className="h-5 w-40" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {Array.from({ length: 6 }).map((_, idx) => (
          <div key={idx} className="p-4 pm-inner space-y-2.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-6 w-24" />
            <Skeleton className="h-3 w-36" />
          </div>
        ))}
      </div>
    </div>
  </div>
);

export const RevenueOverviewTab: React.FC<RevenueOverviewTabProps> = ({
  month,
  monthOptions,
  onMonthChange,
  data,
  isLoading,
  isFetching,
  isPlaceholderData,
  isError,
  error,
  onRefresh,
  onDownloadCsv,
  isDownloadingCsv,
  onOpenStatement,
  onNavigateTab,
}) => {
  const monthLabel = formatRevenueMonthLabel(data?.month || month);
  const errorStatus = (error as any)?.response?.status ?? (error as any)?.status;
  const isForbidden = isError && errorStatus === 403;
  const errorMessage = isError ? getErrorMessage(error) : null;

  const totals = data?.totals;
  const position = data?.position;
  const growthInfo = formatDashboardGrowth(totals?.gbvGrowthPercent ?? null);
  const growthDeltaToken =
    growthInfo.direction === 'up' && totals?.gbvGrowthPercent != null
      ? `+${Math.abs(totals.gbvGrowthPercent).toFixed(1)}%`
      : growthInfo.direction === 'down' && totals?.gbvGrowthPercent != null
      ? `-${Math.abs(totals.gbvGrowthPercent).toFixed(1)}%`
      : '0.0%';

  const showFeeBreakdown =
    totals ? totals.serviceFee > 0 || totals.gst > 0 : false;

  return (
    <div className="space-y-6">
      {/* Controls strip */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="relative">
            <label htmlFor="revenue-month-select" className="sr-only">
              Select billing month
            </label>
            <select
              id="revenue-month-select"
              value={month}
              onChange={(e) => onMonthChange(e.target.value)}
              className="pm-select !rounded-full !w-auto min-w-[180px] pr-8 font-medium cursor-pointer"
            >
              {monthOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={onRefresh}
            disabled={isFetching}
            aria-label="Refresh revenue overview"
            title="Refresh"
            className="pm-btn-secondary-pill !w-[44px] !min-h-[44px] !px-0 shrink-0 touch-manipulation"
          >
            <RefreshCw
              className={`w-4 h-4 text-[var(--text-muted)] ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
          </button>

          {data?.generatedAt && !isError && (
            <LiveChip label={`Updated ${formatDashboardIstTime(data.generatedAt)}`} />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDownloadCsv}
            disabled={isDownloadingCsv || isLoading || Boolean(isError && !data)}
            className="pm-btn-secondary-pill touch-manipulation"
          >
            {isDownloadingCsv ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Download className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
            )}
            <span>Download CSV</span>
          </button>

          <button
            type="button"
            onClick={onOpenStatement}
            disabled={isLoading || Boolean(isError && !data)}
            className="pm-btn-primary-pill touch-manipulation"
          >
            <FileText className="w-4 h-4" aria-hidden="true" />
            <span>Monthly statement</span>
          </button>
        </div>
      </div>

      {/* First load skeleton */}
      {isLoading && <RevenueOverviewSkeleton />}

      {/* Blocking error state */}
      {!isLoading && isError && errorMessage && (!data || isPlaceholderData) && (
        <ErrorState
          title={isForbidden ? 'Access Restricted' : 'Unable to Load Revenue Overview'}
          message={errorMessage}
          onRetry={isForbidden ? undefined : onRefresh}
        />
      )}

      {/* Non-blocking background refresh error */}
      {!isLoading && isError && errorMessage && data && !isPlaceholderData && (
        <div
          role="alert"
          className="p-4 pm-alert-bad flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="type-body">{errorMessage}</p>
          {!isForbidden && (
            <button
              type="button"
              onClick={onRefresh}
              className="pm-btn-secondary-pill shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Main Content */}
      {!isLoading && !(isError && (!data || isPlaceholderData)) && data && totals && position && (
        <div
          aria-busy={isFetching}
          className={`space-y-6 transition-opacity duration-200 ${
            isPlaceholderData || isFetching ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {/* 3 Tinted KPI Cards */}
          <section aria-labelledby="revenue-kpis-heading">
            <h2 id="revenue-kpis-heading" className="sr-only">
              Monthly revenue summary
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
              {/* Card 1: Gross bookings (--tint-1) */}
              <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-1)] text-[var(--on-tint-1)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
                <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                  <span style={{ color: 'var(--on-tint-1-muted)' }}>
                    Gross bookings ({monthLabel})
                  </span>
                  <InfoTip
                    label="About gross bookings"
                    content="Total paid by customers in this month (IST). Platform commission, host earnings, service fee and GST count only bookings that were not cancelled."
                    align="right"
                    tone="tint1"
                  />
                </div>

                <div className="min-h-[56px] flex items-center justify-between gap-3">
                  <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                    {formatINR(totals.gbv)}
                  </span>
                </div>

                <div className="min-h-[24px] mt-2 flex flex-wrap items-center gap-1.5 text-xs">
                  {growthInfo.direction !== 'none' ? (
                    <>
                      <DeltaChip
                        value={growthDeltaToken}
                        direction={growthInfo.direction}
                        variant="kpi1"
                      />
                      <span style={{ color: 'var(--on-tint-1-muted)' }}>
                        vs previous month
                      </span>
                    </>
                  ) : (
                    <span style={{ color: 'var(--on-tint-1-muted)' }}>
                      {growthInfo.text}
                    </span>
                  )}
                </div>

                <div
                  className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[13px] font-medium tabular-nums"
                  style={{ color: 'var(--on-tint-1-muted)' }}
                >
                  <span>
                    Bookings this month:{' '}
                    <span className="font-semibold text-[var(--on-tint-1)]">
                      {totals.bookingsCount.toLocaleString('en-IN')}
                    </span>
                  </span>
                  {totals.refunded > 0 && (
                    <span className="text-xs font-medium whitespace-nowrap">
                      Refunded {formatINR(totals.refunded)}
                    </span>
                  )}
                </div>
              </div>

              {/* Card 2: Platform commission (--tint-2) */}
              <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-2)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
                <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                  <span style={{ color: 'var(--on-tint-muted)' }}>
                    Platform commission
                  </span>
                  <InfoTip
                    label="About platform commission"
                    content="Commission earned by ParkMitra across confirmed customer payments in this month."
                    align="right"
                    tone="tint"
                  />
                </div>

                <div className="min-h-[56px] flex items-center justify-between gap-3">
                  <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                    {formatINR(totals.platformCommission)}
                  </span>
                </div>

                <div
                  className="min-h-[24px] mt-2 flex items-center gap-1.5 text-xs tabular-nums"
                  style={{ color: 'var(--on-tint-muted)' }}
                >
                  <span>Previous month GBV:</span>
                  <span className="font-semibold text-[var(--on-tint)]">
                    {formatINR(totals.previousMonthGbv)}
                  </span>
                </div>

                <div
                  className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium tabular-nums"
                  style={{ color: 'var(--on-tint-muted)' }}
                >
                  {showFeeBreakdown ? (
                    <>
                      <span className="whitespace-nowrap">
                        Service fee {formatINR(totals.serviceFee)}
                      </span>
                      <span aria-hidden="true">-</span>
                      <span className="whitespace-nowrap">
                        GST {formatINR(totals.gst)}
                      </span>
                    </>
                  ) : (
                    <span>Commission retained from booking base</span>
                  )}
                </div>
              </div>

              {/* Card 3: Host payouts (--tint-3) */}
              <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-3)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
                <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                  <span style={{ color: 'var(--on-tint-muted)' }}>
                    Host payouts
                  </span>
                  <InfoTip
                    label="About host payouts"
                    content="Total net host share generated in this month after platform commission."
                    align="right"
                    tone="tint"
                  />
                </div>

                <div className="min-h-[56px] flex items-center justify-between gap-3">
                  <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                    {formatINR(totals.hostPayouts)}
                  </span>
                </div>

                <div
                  className="min-h-[24px] mt-2 flex items-center gap-1.5 text-xs tabular-nums"
                  style={{ color: 'var(--on-tint-muted)' }}
                >
                  <span>Paid in {monthLabel}:</span>
                  <span className="font-semibold text-[var(--on-tint)]">
                    {formatINR(position.paidInMonth.amount)}
                  </span>
                </div>

                <div
                  className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center justify-between text-[13px] font-medium tabular-nums"
                  style={{ color: 'var(--on-tint-muted)' }}
                >
                  <span>
                    Ready to pay:{' '}
                    <span className="font-semibold text-[var(--on-tint)]">
                      {formatINR(position.readyToPay.amount)}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('ready')}
                    className="inline-flex items-center gap-1 underline underline-offset-4 text-[var(--on-tint)] cursor-pointer hover:opacity-80"
                  >
                    <span>Review</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Daily chart */}
          <RevenueDailyChart month={data.month || month} daily={data.daily} />

          {/* Payout position (6 cards) */}
          <section
            aria-labelledby="payout-position-heading"
            className="pm-card-solid p-5 sm:p-6 space-y-4"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 id="payout-position-heading" className="type-card-title text-[var(--text)]">
                  Payout position
                </h2>
                <p className="type-meta text-[var(--text-muted)] mt-0.5">
                  Bookings become eligible {position.settlementDelayDays} days after the booking date (currently through{' '}
                  <span className="font-medium text-[var(--text)]">
                    {formatRevenuePlainDate(position.eligibleThroughDate)}
                  </span>
                  ).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* 1. Ready to pay */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Ready to pay
                    </span>
                    <InfoTip
                      label="About ready to pay"
                      content="Eligible host earnings past the settlement window that have not yet been grouped into a payout."
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.readyToPay.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.readyToPay.hosts} {position.readyToPay.hosts === 1 ? 'host' : 'hosts'} ·{' '}
                    {position.readyToPay.count} {position.readyToPay.count === 1 ? 'payment line' : 'payment lines'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('ready')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)] underline underline-offset-4 hover:opacity-80 self-start cursor-pointer"
                >
                  <span>Go to Ready to pay</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* 2. Pending payouts */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Pending payouts
                    </span>
                    <InfoTip
                      label="About pending payouts"
                      content="Created payout batches waiting for bank or UPI transfer confirmation."
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.pendingPayouts.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.pendingPayouts.count}{' '}
                    {position.pendingPayouts.count === 1 ? 'payout' : 'payouts'} awaiting transfer
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('payouts', PayoutStatus.pending)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)] underline underline-offset-4 hover:opacity-80 self-start cursor-pointer"
                >
                  <span>View pending payouts</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* 3. On hold */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      On hold
                    </span>
                    <InfoTip
                      label="About payouts on hold"
                      content="Payouts paused for review. Release the hold before marking them as paid."
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.onHoldPayouts.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.onHoldPayouts.count}{' '}
                    {position.onHoldPayouts.count === 1 ? 'payout' : 'payouts'} on hold
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('payouts', PayoutStatus.onhold)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)] underline underline-offset-4 hover:opacity-80 self-start cursor-pointer"
                >
                  <span>View on hold</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {/* 4. Paid in month */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Paid in {monthLabel}
                    </span>
                    <InfoTip
                      label="About paid payouts"
                      content="Total payouts marked as paid during the selected month."
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.paidInMonth.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.paidInMonth.count}{' '}
                    {position.paidInMonth.count === 1 ? 'payout' : 'payouts'} settled
                  </p>
                </div>
              </div>

              {/* 5. Not yet eligible */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Not yet eligible
                    </span>
                    <InfoTip
                      label="About not yet eligible earnings"
                      content={`Recent bookings still within the ${position.settlementDelayDays}-day settlement delay window.`}
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.notYetEligible.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.notYetEligible.count}{' '}
                    {position.notYetEligible.count === 1 ? 'payment line' : 'payment lines'} within window
                  </p>
                </div>
              </div>

              {/* 6. Refunds to process */}
              <div className="p-4 pm-inner flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-[var(--text-muted)]">
                      Refunds to process
                    </span>
                    <InfoTip
                      label="About refunds to process"
                      content="Customer cancellation refunds awaiting manual processing and confirmation in Razorpay."
                      align="right"
                    />
                  </div>
                  <div className="mt-2 text-2xl font-bold text-[var(--text)] tabular-nums">
                    {formatINR(position.refundsPending.amount)}
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                    {position.refundsPending.count} waiting
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigateTab('refunds', RefundStatus.pending)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text)] underline underline-offset-4 hover:opacity-80 self-start cursor-pointer"
                >
                  <span>Open refunds</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
