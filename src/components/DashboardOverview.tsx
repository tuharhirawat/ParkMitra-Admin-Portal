import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  Bike,
  ArrowRight,
  AlertTriangle,
  Zap,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { isRealApi } from '../config/integration';
import { useAdminDashboard } from '../hooks/useAdminDashboard';
import { computeMonthlyRevenueStats, formatINR } from '../utils/revenue';
import { formatWallClockTime } from '../utils/bookings';
import {
  computeCityBarPercent,
  computeOccupancyPercent,
  formatDashboardGrowth,
  formatDashboardIstDate,
  formatDashboardIstTime,
  formatDashboardMonthLabel,
  formatSpaceBaysSummary,
  getCurrentIstYearMonth,
  getDashboardMonthOptions,
  resolveDashboardMonthFromSearch,
} from '../utils/dashboard';
import { getErrorMessage } from '../services/apiClient';
import { SafeImage } from './common/SafeImage';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { Skeleton } from './common/Skeletons';
import { Avatar } from './common/Avatar';
import { DeltaChip } from './common/DeltaChip';
import { LiveChip } from './common/LiveChip';
import { InfoTip } from './common/InfoTip';
import { HatchedProgress } from './common/HatchedProgress';

const OccupancyRing: React.FC<{ percent: number }> = ({ percent }) => {
  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - percent / 100);

  return (
    <div
      role="img"
      aria-label={`${percent}% of bays in use`}
      className="relative w-14 h-14 shrink-0 flex items-center justify-center"
    >
      <svg viewBox="0 0 56 56" className="w-full h-full -rotate-90" aria-hidden="true">
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          className="pm-ring-track"
          strokeWidth="6"
        />
        <circle
          cx="28"
          cy="28"
          r={radius}
          fill="none"
          className="pm-ring-arc transition-all duration-300"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
        />
      </svg>
      <span
        aria-hidden="true"
        className="absolute text-[11px] font-semibold leading-none tabular-nums"
      >
        {percent}%
      </span>
    </div>
  );
};

const OverviewSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading operations overview">
    {/* Action banner skeleton */}
    <div className="p-4 sm:p-5 pm-card-solid flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 flex-1">
        <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <Skeleton className="h-10 w-32 rounded-full shrink-0" />
    </div>

    {/* 4 KPI card skeletons */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="p-5 sm:p-6 pm-card space-y-3"
        >
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>

    {/* 3 list card skeletons (2 side-by-side + 1 wide) */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
      {Array.from({ length: 2 }).map((_, cardIdx) => (
        <div
          key={cardIdx}
          className="pm-card-solid overflow-hidden"
        >
          <div className="p-5 sm:px-6 border-b border-[var(--border)] flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="p-5 sm:p-6 space-y-3">
            {Array.from({ length: 3 }).map((__, rowIdx) => (
              <div
                key={rowIdx}
                className="p-3.5 pm-inner flex items-center justify-between gap-3"
              >
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-8 w-16 rounded-full shrink-0" />
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="pm-card-solid p-5 sm:p-6 lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="space-y-3.5">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-32" />
              </div>
              <Skeleton className="h-3 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </div>
);

const RealDashboardOverview: React.FC = () => {
  const { navigate } = useAdmin();

  const monthOptions = useMemo(() => getDashboardMonthOptions(), []);
  const currentIstMonth = useMemo(() => getCurrentIstYearMonth().key, []);

  const [selectedMonth, setSelectedMonth] = useState<string>(() =>
    typeof window !== 'undefined'
      ? resolveDashboardMonthFromSearch(window.location.search, getDashboardMonthOptions())
      : getCurrentIstYearMonth().key
  );

  // Sync invalid/future ?month=... on mount and listen to browser back/forward navigation
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const params = new URLSearchParams(window.location.search);
    const rawMonth = params.get('month');
    const resolved = resolveDashboardMonthFromSearch(window.location.search, monthOptions);

    if (rawMonth !== null && rawMonth !== resolved) {
      params.delete('month');
      const nextSearch = params.toString();
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`
      );
      setSelectedMonth(resolved);
    }

    const handlePopState = () => {
      setSelectedMonth(resolveDashboardMonthFromSearch(window.location.search, monthOptions));
    };

    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [monthOptions]);

  const handleMonthChange = (nextMonth: string) => {
    const valid = monthOptions.some((opt) => opt.value === nextMonth)
      ? nextMonth
      : currentIstMonth;
    setSelectedMonth(valid);

    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      params.set('month', valid);
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}?${params.toString()}`
      );
    }
  };

  const {
    data,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useAdminDashboard(selectedMonth);

  const selectedMonthLabel = formatDashboardMonthLabel(selectedMonth);
  const isErrorForbidden = (error as any)?.response?.status === 403;
  const errorInfo = isError
    ? { message: getErrorMessage(error), isForbidden: isErrorForbidden }
    : null;

  const revenue = data?.revenue ?? null;
  const operations = data?.operations ?? null;
  const verification = data?.verification ?? null;

  const allSectionsNull =
    !!data && revenue === null && operations === null && verification === null;

  const visibleKpiCount =
    (revenue ? 2 : 0) + (operations ? 1 : 0) + (verification ? 1 : 0);

  const kpiGridColsClass =
    visibleKpiCount === 1
      ? 'grid-cols-1'
      : visibleKpiCount === 2
      ? 'grid-cols-1 sm:grid-cols-2'
      : visibleKpiCount === 3
      ? 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
      : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4';

  const visibleListCount =
    (operations ? 1 : 0) + (verification ? 1 : 0) + (revenue ? 1 : 0);

  const listGridColsClass =
    visibleListCount === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2';

  const growthInfo = formatDashboardGrowth(revenue?.gbvGrowthPercent);
  const growthDeltaToken = growthInfo.text.split(' vs ')[0];
  const topCities = (revenue?.topCities || []).slice(0, 5);
  const maxCityGbv = topCities.reduce((max, c) => (c.gbv > max ? c.gbv : max), 0);
  const totalCitiesGbv = topCities.reduce((sum, c) => sum + c.gbv, 0);
  const cityShareBase = revenue && revenue.gbv > 0 ? revenue.gbv : totalCitiesGbv;
  const occupancyPct = operations
    ? computeOccupancyPercent(operations.parkedNowCount, operations.totalBays)
    : 0;

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="type-page-title text-[var(--text)]">
            Operations Overview
          </h1>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-1">
            Live parking activity, booking revenue and the verification queue.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3 shrink-0">
          <div className="relative">
            <label htmlFor="dashboard-month-select" className="sr-only">
              Select month
            </label>
            <select
              id="dashboard-month-select"
              value={selectedMonth}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="pm-select !rounded-full !w-auto min-w-[160px] pr-8 font-medium cursor-pointer"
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
            onClick={() => refetch()}
            disabled={isFetching}
            aria-label="Refresh overview data"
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
      </div>

      {/* First load skeleton */}
      {isLoading && <OverviewSkeleton />}

      {/* Error State (no data or failed month switch) */}
      {!isLoading && isError && errorInfo && (!data || isPlaceholderData) && (
        <ErrorState
          title={errorInfo.isForbidden ? 'Access Restricted' : 'Unable to Load Overview'}
          message={errorInfo.message}
          onRetry={errorInfo.isForbidden ? undefined : () => refetch()}
        />
      )}

      {/* Non-blocking inline error banner if a background refresh failed while same-month data is visible */}
      {!isLoading && isError && errorInfo && data && !isPlaceholderData && (
        <div
          role="alert"
          className="p-4 pm-alert-bad flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="type-body">{errorInfo.message}</p>
          {!errorInfo.isForbidden && (
            <button
              type="button"
              onClick={() => refetch()}
              className="pm-btn-secondary-pill shrink-0"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Loaded empty-by-role state */}
      {!isLoading && !(isError && (!data || isPlaceholderData)) && allSectionsNull && (
        <section
          aria-labelledby="overview-empty-role-heading"
          className="p-6 sm:p-8 pm-card-solid text-center max-w-lg mx-auto my-8"
        >
          <h2
            id="overview-empty-role-heading"
            className="type-card-title text-[var(--text)]"
          >
            Overview
          </h2>
          <p className="type-body text-[var(--text-muted)] mt-2">
            There is nothing to show on the overview for your role yet.
          </p>
        </section>
      )}

      {/* Main Dashboard Content */}
      {!isLoading &&
        !(isError && (!data || isPlaceholderData)) &&
        data &&
        !allSectionsNull && (
          <div
            aria-busy={isFetching}
            className={`space-y-6 transition-opacity duration-200 ${
              isPlaceholderData || isFetching ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {/* 1. Action Banner (verification !== null && pendingCount > 0) */}
            {verification && verification.pendingCount > 0 && (
              <section
                aria-labelledby="overview-action-banner-heading"
                className="p-4 sm:px-6 pm-card border-l-[3px] border-l-[var(--dot-warn)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--text)] transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    aria-hidden="true"
                    className="w-9 h-9 rounded-full bg-[var(--warn-bg)] flex items-center justify-center shrink-0"
                  >
                    <AlertTriangle className="w-4 h-4 text-[var(--warn)]" />
                  </div>
                  <div className="type-body text-[var(--text)] min-w-0">
                    <h2 id="overview-action-banner-heading" className="sr-only">
                      Pending verification alert
                    </h2>
                    <span className="font-semibold text-[var(--text)]">Action required: </span>
                    <span className="text-[var(--text-muted)] tabular-nums">
                      {verification.pendingCount} parking space(s) awaiting review.
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigate('/parking-spaces?status=pending')}
                    className="pm-btn-secondary-pill touch-manipulation"
                  >
                    Review spaces
                  </button>
                </div>
              </section>
            )}

            {/* 2. KPI Cards Strip */}
            {visibleKpiCount > 0 && (
              <section aria-labelledby="overview-kpi-heading">
                <h2 id="overview-kpi-heading" className="sr-only">
                  Key metrics
                </h2>
                <div className={`grid ${kpiGridColsClass} gap-4 lg:gap-5`}>
                  {/* KPI 1: Gross bookings (--tint-1 / --on-tint-1) */}
                  {revenue && (
                    <div
                      data-testid="overview-hero-kpi"
                      className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-1)] text-[var(--on-tint-1)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors"
                    >
                      <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                        <span style={{ color: 'var(--on-tint-1-muted)' }}>
                          Gross bookings ({selectedMonthLabel})
                        </span>
                        <InfoTip
                          label="About gross bookings"
                          content="Total paid by customers in this month, including fees and taxes. Bookings cancelled later are not deducted until refunds are processed."
                          align="right"
                          tone="tint1"
                        />
                      </div>

                      <div className="min-h-[56px] flex items-center justify-between gap-3">
                        <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                          {formatINR(revenue.gbv)}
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
                        className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center text-[13px] font-medium tabular-nums"
                        style={{ color: 'var(--on-tint-1-muted)' }}
                      >
                        <span>
                          Bookings this month:{' '}
                          <span className="font-semibold text-[var(--on-tint-1)]">
                            {revenue.bookingsCount.toLocaleString('en-IN')}
                          </span>
                        </span>
                      </div>
                    </div>
                  )}

                  {/* KPI 2: Platform commission (--tint-2 / --on-tint) */}
                  {revenue && (
                    <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-2)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
                      <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                        <span style={{ color: 'var(--on-tint-muted)' }}>
                          Platform commission
                        </span>
                        <InfoTip
                          label="About platform commission"
                          content="Net commission retained by ParkMitra alongside host payouts and collected taxes."
                          align="right"
                          tone="tint"
                        />
                      </div>

                      <div className="min-h-[56px] flex items-center justify-between gap-3">
                        <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                          {formatINR(revenue.platformCommission)}
                        </span>
                      </div>

                      <div
                        className="min-h-[24px] mt-2 flex items-center gap-1.5 text-xs tabular-nums"
                        style={{ color: 'var(--on-tint-muted)' }}
                      >
                        <span>Host payouts</span>
                        <span className="font-semibold text-[var(--on-tint)]">
                          {formatINR(revenue.hostPayouts)}
                        </span>
                      </div>

                      <div
                        className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[13px] font-medium tabular-nums"
                        style={{ color: 'var(--on-tint-muted)' }}
                      >
                        <span className="whitespace-nowrap">
                          Service fee {formatINR(revenue.serviceFee)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="whitespace-nowrap">
                          GST {formatINR(revenue.gst)}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* KPI 3: Parked now (--tint-3 / --on-tint + 56px utilization ring) */}
                  {operations && (
                    <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-3)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
                      <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                        <span style={{ color: 'var(--on-tint-muted)' }}>Parked now</span>
                        <InfoTip
                          label="About parked now"
                          content="Vehicles currently parked inside an active reservation window."
                          align="right"
                          tone="tint"
                        />
                      </div>

                      <div className="min-h-[56px] flex items-center justify-between gap-3">
                        <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                          {operations.parkedNowCount.toLocaleString('en-IN')}
                        </span>
                        {operations.totalBays > 0 && (
                          <OccupancyRing percent={occupancyPct} />
                        )}
                      </div>

                      <div
                        className="min-h-[24px] mt-2 flex items-center text-xs tabular-nums"
                        style={{ color: 'var(--on-tint-muted)' }}
                      >
                        in {operations.liveSpaces.toLocaleString('en-IN')} live spaces
                      </div>

                      <div
                        className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center text-[13px] font-medium tabular-nums"
                        style={{ color: 'var(--on-tint-muted)' }}
                      >
                        <span>
                          <span className="font-semibold text-[var(--on-tint)]">
                            {operations.totalBays.toLocaleString('en-IN')}
                          </span>{' '}
                          bays in total
                        </span>
                      </div>
                    </div>
                  )}

                  {/* KPI 4: Verification queue (--tint-4 when pendingCount > 0, else .pm-card) */}
                  {verification && (
                    <div
                      className={`p-[22px] min-h-[188px] rounded-[24px] flex flex-col justify-between transition-colors ${
                        verification.pendingCount > 0
                          ? 'bg-[var(--tint-4)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)]'
                          : 'pm-card text-[var(--text)]'
                      }`}
                    >
                      <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
                        <span
                          style={{
                            color:
                              verification.pendingCount > 0
                                ? 'var(--on-tint-muted)'
                                : 'var(--text-muted)',
                          }}
                        >
                          Verification queue
                        </span>
                        <InfoTip
                          label="About verification queue"
                          content="Host parking spaces submitted and waiting for verification approval."
                          align="right"
                          tone={verification.pendingCount > 0 ? 'tint' : 'default'}
                        />
                      </div>

                      <div className="min-h-[56px] flex items-center justify-between gap-3">
                        <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
                          {verification.pendingCount.toLocaleString('en-IN')}
                        </span>
                      </div>

                      <div
                        className="min-h-[24px] mt-2 flex items-center text-xs"
                        style={{
                          color:
                            verification.pendingCount > 0
                              ? 'var(--on-tint-muted)'
                              : 'var(--text-muted)',
                        }}
                      >
                        spaces awaiting review
                      </div>

                      <div className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center">
                        <button
                          type="button"
                          onClick={() => navigate('/parking-spaces?status=pending')}
                          className="inline-flex items-center gap-1 text-[13px] font-medium underline underline-offset-3 hover:opacity-78 cursor-pointer"
                        >
                          <span>Review spaces</span>
                          <ArrowRight
                            className="w-3.5 h-3.5"
                            aria-hidden="true"
                          />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* 3. Lists & Top Cities */}
            {visibleListCount > 0 && (
              <div className={`grid ${listGridColsClass} gap-4 lg:gap-5`}>
                {/* Parked now list (operations) */}
                {operations && (
                  <section
                    aria-labelledby="overview-parked-now-heading"
                    className="pm-card-solid overflow-hidden flex flex-col"
                  >
                    <div className="p-5 sm:px-6 border-b border-[var(--border)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h2
                            id="overview-parked-now-heading"
                            className="type-card-title text-[var(--text)]"
                          >
                            Parked now
                          </h2>
                          <LiveChip label="Live" />
                          <InfoTip
                            label="About live parked list"
                            content="Active reservations currently inside their parking time window."
                          />
                        </div>
                        <p className="type-meta text-[var(--text-muted)] mt-0.5">
                          Live vehicles inside their booking window
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/bookings?status=active')}
                        className="pm-link-more shrink-0"
                      >
                        <span>View all</span>
                        <ArrowRight
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="p-5 sm:p-6 flex-1 space-y-2.5">
                      {operations.parkedNow.length === 0 ? (
                        <div className="py-8 text-center">
                          <Car
                            className="w-7 h-7 text-[var(--text-subtle)] mx-auto mb-2"
                            aria-hidden="true"
                          />
                          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
                            No vehicles are parked right now.
                          </p>
                        </div>
                      ) : (
                        operations.parkedNow.slice(0, 5).map((item) => {
                          const targetHref = `/bookings?status=active&search=${encodeURIComponent(
                            item.reference
                          )}`;
                          const isBike = item.vehicleType === 'bike';

                          return (
                            <a
                              key={item.bookingId}
                              href={targetHref}
                              onClick={(e) => {
                                e.preventDefault();
                                navigate(targetHref);
                              }}
                              className="min-h-[44px] p-3.5 rounded-[18px] transition-colors hover:bg-[color-mix(in_srgb,var(--text)_4%,transparent)] flex flex-col sm:flex-row sm:items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <Avatar
                                  id={item.bookingId || item.driverName}
                                  name={item.driverName}
                                  size="sm"
                                />
                                <div className="space-y-1 min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--text)] px-2.5 py-0.5 rounded-full bg-[var(--input)] whitespace-nowrap">
                                      {isBike ? (
                                        <Bike
                                          className="w-3.5 h-3.5 text-[var(--text-muted)]"
                                          aria-hidden="true"
                                        />
                                      ) : (
                                        <Car
                                          className="w-3.5 h-3.5 text-[var(--text-muted)]"
                                          aria-hidden="true"
                                        />
                                      )}
                                      <span>{item.vehicleNumber || 'No plate'}</span>
                                    </span>
                                    <span className="type-body font-semibold text-[var(--text)] truncate">
                                      {item.driverName}
                                    </span>
                                  </div>
                                  <div className="type-meta text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                                    <span className="truncate">{item.spaceTitle}</span>
                                    {item.spaceCity && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span>{item.spaceCity}</span>
                                      </>
                                    )}
                                    {item.slotLabel && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <span className="font-mono font-medium text-[var(--text)]">
                                          Slot {item.slotLabel}
                                        </span>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div className="type-meta font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
                                Until {formatWallClockTime(item.endTime)}
                              </div>
                            </a>
                          );
                        })
                      )}
                    </div>
                  </section>
                )}

                {/* Verification queue preview (verification) */}
                {verification && (
                  <section
                    aria-labelledby="overview-verification-queue-heading"
                    className="pm-card-solid overflow-hidden flex flex-col"
                  >
                    <div className="p-5 sm:px-6 border-b border-[var(--border)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2
                            id="overview-verification-queue-heading"
                            className="type-card-title text-[var(--text)]"
                          >
                            Verification queue
                          </h2>
                          <InfoTip
                            label="About verification queue list"
                            content="Pending parking space submissions waiting for checklist review."
                          />
                        </div>
                        <p className="type-meta text-[var(--text-muted)]">
                          Submissions awaiting approval
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/parking-spaces?status=pending')}
                        className="pm-link-more shrink-0"
                      >
                        <span>Open queue</span>
                        <ArrowRight
                          className="w-3.5 h-3.5"
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="p-5 sm:p-6 flex-1 space-y-3">
                      {verification.pendingSpaces.length === 0 ? (
                        <div className="py-8 text-center">
                          <CheckCircle2
                            className="w-7 h-7 text-[var(--text-subtle)] mx-auto mb-2"
                            aria-hidden="true"
                          />
                          <p className="type-body text-[var(--text-muted)]">
                            No spaces are waiting for review.
                          </p>
                        </div>
                      ) : (
                        verification.pendingSpaces.slice(0, 3).map((space) => {
                          const reviewTarget = `/parking-spaces?status=pending&search=${encodeURIComponent(
                            space.reference
                          )}`;
                          const baysSummary = formatSpaceBaysSummary(
                            space.city,
                            space.carSlots,
                            space.bikeSlots
                          );

                          return (
                            <div
                              key={space.id}
                              className="p-3.5 rounded-[18px] transition-colors hover:bg-[color-mix(in_srgb,var(--text)_4%,transparent)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <SafeImage
                                  src={space.imageUrl || undefined}
                                  alt={`Photo of ${space.title}`}
                                  hideFallbackText
                                  className="w-12 h-10 sm:w-14 sm:h-12 rounded-xl object-cover shrink-0 bg-[var(--input)]"
                                  loading="lazy"
                                />
                                <div className="space-y-0.5 min-w-0">
                                  <h3 className="type-body font-semibold text-[var(--text)] truncate">
                                    {space.title}
                                  </h3>
                                  {baysSummary && (
                                    <div className="type-meta text-[var(--text-muted)] truncate tabular-nums">
                                      {baysSummary}
                                    </div>
                                  )}
                                  <div className="type-meta text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
                                    <Avatar id={space.hostName} name={space.hostName} size="sm" className="!w-5 !h-5 !text-[9px]" />
                                    <span>Host: {space.hostName}</span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      Waiting since {formatDashboardIstDate(space.createdAt)}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => navigate(reviewTarget)}
                                className="pm-btn-secondary-pill shrink-0 touch-manipulation"
                              >
                                Review
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>
                )}

                {/* Top cities this month (Hero tone) */}
                {revenue && (
                  <section
                    aria-labelledby="overview-top-cities-heading"
                    className={`p-5 sm:p-6 rounded-[24px] bg-[var(--hero)] text-[var(--on-hero)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] transition-colors ${
                      visibleListCount === 3 ? 'lg:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-5">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2
                            id="overview-top-cities-heading"
                            className="type-card-title text-[var(--on-hero)]"
                          >
                            Top cities this month
                          </h2>
                          <InfoTip
                            label="About top cities"
                            content="Top 5 cities ranked by gross booking value for the selected billing month."
                            onHero
                          />
                        </div>
                        <p className="type-meta text-[var(--on-hero-muted)] mt-0.5">
                          Gross booking share compared against the leading city
                        </p>
                      </div>
                      <span className="type-meta font-medium text-[var(--on-hero-muted)] tabular-nums">
                        {selectedMonthLabel}
                      </span>
                    </div>

                    <div className="space-y-4">
                      {topCities.length === 0 ? (
                        <p className="text-xs sm:text-sm text-[var(--on-hero-muted)] py-4 text-center">
                          No paid bookings in this month yet.
                        </p>
                      ) : (
                        topCities.map((city, idx) => {
                          const percent = computeCityBarPercent(city.gbv, maxCityGbv);
                          const sharePercent =
                            cityShareBase > 0
                              ? Math.min(100, Math.max(0, Math.round((city.gbv / cityShareBase) * 100)))
                              : 0;
                          const isTopCity = idx === 0 && percent > 0;

                          return (
                            <div key={city.city} className="group space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span className="font-semibold text-[var(--on-hero)] truncate">
                                    {city.city}
                                  </span>
                                  {isTopCity && (
                                    <span className="text-[11px] font-medium text-[var(--on-hero-muted)] shrink-0">
                                      · Peak city
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 tabular-nums shrink-0">
                                  <span className="text-[var(--on-hero-muted)]">
                                    {city.bookings.toLocaleString('en-IN')} bookings
                                  </span>
                                  <span className="font-bold text-[var(--on-hero)]">
                                    {formatINR(city.gbv)}
                                  </span>
                                </div>
                              </div>

                              <div className="relative">
                                {/* Floating detail tooltip on row hover */}
                                <div
                                  aria-hidden="true"
                                  className="pm-tooltip hidden sm:flex items-center gap-2 !py-1.5 !px-3 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-20 whitespace-nowrap"
                                >
                                  <span>{city.city}</span>
                                  <span className="opacity-65">·</span>
                                  <span className="tabular-nums">{sharePercent}% of total</span>
                                </div>

                                <HatchedProgress
                                  variant="hero"
                                  percent={percent}
                                  ariaLabel={`${city.city}: ${formatINR(city.gbv)} (${sharePercent}% of total)`}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </section>
                )}
              </div>
            )}
          </div>
        )}
    </div>
  );
};

const MockDashboardOverview: React.FC = () => {
  const {
    spots,
    bookings,
    payouts,
    setActiveTab,
    navigate,
    setSelectedSpotForReview,
    setSelectedBookingForDetail,
  } = useAdmin();

  const currentStats = computeMonthlyRevenueStats(bookings, payouts, '2026-11');

  const pendingSpots = spots.filter(
    (s) => s.verificationStatus === 'pending' || s.verificationStatus === 'under_review'
  );

  const activeBookings = bookings.filter((b) => b.status === 'active');

  const totalSlotsCount = spots.reduce(
    (acc, s) => acc + s.capacity.fourWheeler + s.capacity.twoWheeler + s.capacity.evCharging,
    0
  );

  const occupancyPct = computeOccupancyPercent(activeBookings.length, totalSlotsCount);
  const cityEntries = Object.entries(currentStats.cityBreakdown);
  const maxMockCityRevenue = cityEntries.reduce(
    (max, [, d]) => (d.revenue > max ? d.revenue : max),
    0
  );

  return (
    <div className="space-y-6">
      {/* Primary Semantic Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="type-page-title text-[var(--text)]">
            Operations Overview
          </h1>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-1">
            Real-time facility occupancy, booking transactions, and verification queue
          </p>
        </div>
      </div>

      {/* Top Banner Alert */}
      {pendingSpots.length > 0 && (
        <div className="p-4 sm:px-6 pm-card border-l-[3px] border-l-[var(--dot-warn)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--text)] transition-colors">
          <div className="flex items-center gap-3">
            <div
              aria-hidden="true"
              className="w-9 h-9 rounded-full bg-[var(--warn-bg)] flex items-center justify-center shrink-0"
            >
              <AlertTriangle className="w-4 h-4 text-[var(--warn)]" />
            </div>
            <div className="type-body text-[var(--text)]">
              <span className="font-semibold text-[var(--text)]">Action Required: </span>
              <span className="text-[var(--text-muted)]">
                {pendingSpots.length} parking spot(s) awaiting safety inspection.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="pm-btn-secondary-pill touch-manipulation"
            >
              Inspect Spots
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-5">
        <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-1)] text-[var(--on-tint-1)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
          <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
            <span style={{ color: 'var(--on-tint-1-muted)' }}>
              Gross Bookings (Nov 2026)
            </span>
            <InfoTip
              label="About gross bookings"
              content="Total paid by customers in this billing period including fees and taxes."
              align="right"
              tone="tint1"
            />
          </div>
          <div className="min-h-[56px] flex items-center justify-between gap-3">
            <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
              {formatINR(currentStats.grossBookingValueINR)}
            </span>
          </div>
          <div className="min-h-[24px] mt-2 flex items-center gap-1.5 text-xs">
            <DeltaChip value="+24.8%" direction="up" variant="kpi1" />
            <span style={{ color: 'var(--on-tint-1-muted)' }}>
              vs previous month
            </span>
          </div>
          <div
            className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center text-[13px] font-medium tabular-nums"
            style={{ color: 'var(--on-tint-1-muted)' }}
          >
            <span>
              Bookings recorded:{' '}
              <span className="font-semibold text-[var(--on-tint-1)]">
                {bookings.length}
              </span>
            </span>
          </div>
        </div>

        <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-2)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
          <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
            <span style={{ color: 'var(--on-tint-muted)' }}>Platform Commission (15%)</span>
            <InfoTip
              label="About platform commission"
              content="Commission retained by ParkMitra alongside GST collected on intermediary fees."
              align="right"
              tone="tint"
            />
          </div>
          <div className="min-h-[56px] flex items-center justify-between gap-3">
            <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em]">
              {formatINR(currentStats.platformCommissionINR)}
            </span>
          </div>
          <div
            className="min-h-[24px] mt-2 flex items-center text-xs tabular-nums"
            style={{ color: 'var(--on-tint-muted)' }}
          >
            Host payouts{' '}
            <span className="ml-1 font-semibold text-[var(--on-tint)]">
              {formatINR(currentStats.hostPayoutsTotalINR)}
            </span>
          </div>
          <div
            className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center text-[13px] font-medium"
            style={{ color: 'var(--on-tint-muted)' }}
          >
            <span>
              GST (18% on fee):{' '}
              <span className="tabular-nums font-semibold text-[var(--on-tint)]">
                {formatINR(currentStats.gstCollectedINR)}
              </span>
            </span>
          </div>
        </div>

        <div className="p-[22px] min-h-[188px] rounded-[24px] bg-[var(--tint-3)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] flex flex-col justify-between transition-colors">
          <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
            <span style={{ color: 'var(--on-tint-muted)' }}>Active Parked Vehicles</span>
            <InfoTip
              label="About active parked vehicles"
              content="Vehicles currently checked in across live registered parking bays."
              align="right"
              tone="tint"
            />
          </div>
          <div className="min-h-[56px] flex items-center justify-between gap-3">
            <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
              {activeBookings.length}
            </span>
            {totalSlotsCount > 0 && <OccupancyRing percent={occupancyPct} />}
          </div>
          <div
            className="min-h-[24px] mt-2 flex items-center text-xs tabular-nums"
            style={{ color: 'var(--on-tint-muted)' }}
          >
            in {spots.filter((s) => s.isLive).length} live hubs
          </div>
          <div
            className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center text-[13px] font-medium"
            style={{ color: 'var(--on-tint-muted)' }}
          >
            <span>
              Total slots:{' '}
              <span className="font-semibold text-[var(--on-tint)] tabular-nums">
                {totalSlotsCount} bays
              </span>
            </span>
          </div>
        </div>

        <div
          className={`p-[22px] min-h-[188px] rounded-[24px] flex flex-col justify-between transition-colors ${
            pendingSpots.length > 0
              ? 'bg-[var(--tint-4)] text-[var(--on-tint)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)]'
              : 'pm-card text-[var(--text)]'
          }`}
        >
          <div className="min-h-[36px] flex items-start justify-between gap-2 text-[13px] font-medium leading-[1.35]">
            <span
              style={{
                color: pendingSpots.length > 0 ? 'var(--on-tint-muted)' : 'var(--text-muted)',
              }}
            >
              Spot Verification Queue
            </span>
            <InfoTip
              label="About verification queue"
              content="Parking spaces submitted by hosts awaiting safety inspection."
              align="right"
              tone={pendingSpots.length > 0 ? 'tint' : 'default'}
            />
          </div>
          <div className="min-h-[56px] flex items-center justify-between gap-3">
            <span className="text-[34px] leading-[1.08] font-[650] tabular-nums tracking-[-0.02em] block">
              {pendingSpots.length}
            </span>
          </div>
          <div
            className="min-h-[24px] mt-2 flex items-center text-xs"
            style={{
              color: pendingSpots.length > 0 ? 'var(--on-tint-muted)' : 'var(--text-muted)',
            }}
          >
            lots awaiting review
          </div>
          <div className="mt-3 pt-3 border-t border-dashed border-[color-mix(in_srgb,currentColor_18%,transparent)] min-h-[34px] flex items-center">
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="inline-flex items-center gap-1 text-[13px] font-medium underline underline-offset-3 hover:opacity-78 cursor-pointer"
            >
              <span>Review spaces</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 lg:gap-5">
        <div className="pm-card-solid overflow-hidden flex flex-col">
          <div className="p-5 sm:px-6 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="type-card-title text-[var(--text)]">Parked now</h2>
                <LiveChip label="Live" />
              </div>
              <p className="type-meta text-[var(--text-muted)] mt-0.5">
                Real-time parked sessions across lots
              </p>
            </div>
            <button
              onClick={() => setActiveTab('bookings')}
              className="pm-link-more"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
            {activeBookings.length === 0 ? (
              <EmptyState
                icon={Car}
                title="No Vehicles Parked Now"
                description="There are currently no active parking sessions at this hour across registered hubs."
                actionLabel="Create Booking"
                onAction={() => setActiveTab('bookings')}
              />
            ) : (
              activeBookings.map((b) => (
                <div
                  key={b.id}
                  className="p-3.5 rounded-[18px] transition-colors hover:bg-[color-mix(in_srgb,var(--text)_4%,transparent)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar id={b.id || b.customerName} name={b.customerName} size="sm" />
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[var(--text)] px-2.5 py-0.5 rounded-full bg-[var(--input)] whitespace-nowrap">
                          {b.vehicleNumber}
                        </span>
                        <span className="type-body text-[var(--text-muted)] truncate hidden sm:inline">
                          {b.vehicleModel}
                        </span>
                        {b.vehicleType === 'ev_charging' && (
                          <span className="text-[10px] font-medium text-[var(--ok)] flex items-center gap-0.5 shrink-0">
                            <Zap className="w-3 h-3" /> EV Bay
                          </span>
                        )}
                      </div>
                      <div className="type-meta text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                        <span className="truncate">{b.spotTitle}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-medium text-[var(--text)] shrink-0">
                          {b.slotNumber}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setSelectedBookingForDetail(b);
                        setActiveTab('bookings');
                      }}
                      className="pm-btn-secondary-pill touch-manipulation"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="pm-card-solid overflow-hidden flex flex-col">
          <div className="p-5 sm:px-6 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="type-card-title text-[var(--text)]">Spot Verification Queue</h2>
              <p className="type-meta text-[var(--text-muted)]">Submissions awaiting safety review</p>
            </div>
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="pm-link-more"
            >
              <span>Open queue</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="p-5 sm:p-6 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
            {pendingSpots.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="Inspection Backlog Clear"
                description="All submitted parking spaces have completed review. New listings will automatically appear here."
              />
            ) : (
              pendingSpots.map((spot) => (
                <div
                  key={spot.id}
                  className="p-3.5 rounded-[18px] transition-colors hover:bg-[color-mix(in_srgb,var(--text)_4%,transparent)] flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={spot.photos[0]}
                      alt={`Facility photo of ${spot.title} in ${spot.city}`}
                      className="w-12 h-10 sm:w-14 sm:h-12 rounded-xl object-cover shrink-0 bg-[var(--input)]"
                      loading="lazy"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="type-body font-semibold text-[var(--text)] truncate">
                        {spot.title}
                      </h3>
                      <div className="type-meta text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                        <Avatar id={spot.hostId || spot.hostName} name={spot.hostName} size="sm" className="!w-5 !h-5 !text-[9px]" />
                        <span>{spot.hostName}</span>
                        <span aria-hidden="true">·</span>
                        <span>{spot.city}</span>
                        <span aria-hidden="true">·</span>
                        <span>{spot.capacity.fourWheeler} bays</span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedSpotForReview(spot);
                      navigate('/parking-spaces?status=pending');
                    }}
                    className="pm-btn-secondary-pill shrink-0 touch-manipulation"
                  >
                    Inspect
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Metro Hub Breakdown & Payment Gateways */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 lg:gap-5">
        <div className="p-5 sm:p-6 rounded-[24px] bg-[var(--hero)] text-[var(--on-hero)] shadow-[var(--shadow-card)] border-0 dark:border dark:border-[var(--hairline)] lg:col-span-2 transition-colors">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2">
              <h3 className="type-card-title text-[var(--on-hero)]">
                Metro Hub Booking Volumes &amp; Revenue
              </h3>
              <InfoTip
                label="About metro hub breakdown"
                content="Monthly booking volumes and revenue contribution by city."
                onHero
              />
            </div>
            <span className="type-meta text-[var(--on-hero-muted)]">Current Month</span>
          </div>

          <div className="space-y-4">
            {cityEntries.length === 0 ? (
              <p className="type-body text-[var(--on-hero-muted)]">No city transactions recorded yet.</p>
            ) : (
              cityEntries.map(([city, data]) => {
                const percent = computeCityBarPercent(data.revenue, maxMockCityRevenue);
                const totalRev = currentStats.grossBookingValueINR || 1;
                const sharePct = Math.min(100, Math.max(0, Math.round((data.revenue / totalRev) * 100)));
                return (
                  <div key={city} className="group space-y-1.5">
                    <div className="flex items-center justify-between type-body">
                      <span className="font-semibold text-[var(--on-hero)]">{city}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="type-meta text-[var(--on-hero-muted)]">{data.bookings} bookings</span>
                        <span className="font-bold text-[var(--on-hero)] font-mono">
                          {formatINR(data.revenue)}
                        </span>
                      </div>
                    </div>
                    <div className="relative">
                      <div
                        aria-hidden="true"
                        className="pm-tooltip hidden sm:flex items-center gap-2 !py-1.5 !px-3 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-20 whitespace-nowrap"
                      >
                        <span>{city}</span>
                        <span className="opacity-65">·</span>
                        <span className="tabular-nums">{sharePct}% of total</span>
                      </div>
                      <HatchedProgress
                        variant="hero"
                        percent={Math.max(percent, 8)}
                        ariaLabel={`${city} revenue share: ${sharePct}%`}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-5 sm:p-6 pm-card-solid">
          <h3 className="type-card-title text-[var(--text)] mb-4">
            Payment Mode Distribution
          </h3>
          <div className="space-y-3">
            {Object.entries(currentStats.paymentBreakdown).map(([mode, amount]) => {
              const total = currentStats.grossBookingValueINR || 1;
              const pct = Math.round((amount / total) * 100);
              return (
                <div
                  key={mode}
                  className="flex items-center justify-between type-body py-2.5 border-b border-[var(--border)] last:border-0"
                >
                  <span className="font-medium text-[var(--text)]">{mode}</span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-[var(--text)] font-mono">
                      {formatINR(amount)}
                    </span>
                    <span className="type-meta text-[var(--text-muted)]">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DashboardOverview: React.FC = () => {
  return isRealApi('dashboard') ? <RealDashboardOverview /> : <MockDashboardOverview />;
};
