import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Car,
  Bike,
  ArrowRight,
  AlertTriangle,
  Zap,
  CheckCircle2,
  RefreshCw,
  Info,
  TrendingUp,
  TrendingDown,
  Minus,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { isRealApi } from '../config/integration';
import { useAdminDashboard } from '../hooks/useAdminDashboard';
import { computeMonthlyRevenueStats, formatINR } from '../utils/revenue';
import { formatWallClockTime } from '../utils/bookings';
import {
  computeCityBarPercent,
  formatDashboardErrorMessage,
  formatDashboardGrowth,
  formatDashboardIstDate,
  formatDashboardIstTime,
  formatDashboardMonthLabel,
  formatSpaceBaysSummary,
  getCurrentIstYearMonth,
  getDashboardMonthOptions,
  resolveDashboardMonthFromSearch,
} from '../utils/dashboard';
import { SafeImage } from './common/SafeImage';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { Skeleton } from './common/Skeletons';

const OverviewSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading operations overview">
    {/* Action banner skeleton */}
    <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-3 flex-1">
        <Skeleton className="w-5 h-5 rounded shrink-0" />
        <Skeleton className="h-4 w-64 max-w-full" />
      </div>
      <Skeleton className="h-10 w-32 rounded-lg shrink-0" />
    </div>

    {/* 4 KPI card skeletons */}
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-3"
        >
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-3 w-40" />
        </div>
      ))}
    </div>

    {/* 3 list card skeletons (2 side-by-side + 1 wide) */}
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {Array.from({ length: 2 }).map((_, cardIdx) => (
        <div
          key={cardIdx}
          className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
            <div className="space-y-1.5">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-44" />
            </div>
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="p-4 space-y-3">
            {Array.from({ length: 3 }).map((__, rowIdx) => (
              <div
                key={rowIdx}
                className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-3"
              >
                <div className="space-y-2 flex-1">
                  <Skeleton className="h-4 w-40" />
                  <Skeleton className="h-3 w-56 max-w-full" />
                </div>
                <Skeleton className="h-8 w-16 rounded-lg shrink-0" />
              </div>
            ))}
          </div>
        </div>
      ))}

      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-5 lg:col-span-2 space-y-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3.5 w-28" />
                <Skeleton className="h-3.5 w-32" />
              </div>
              <Skeleton className="h-2 w-full rounded-full" />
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

  // Info tooltip state for Gross bookings (supports hover, keyboard focus, tap/click, Escape, outside click)
  const [isGbvClickOpen, setIsGbvClickOpen] = useState(false);
  const [isGbvHoverOpen, setIsGbvHoverOpen] = useState(false);
  const [isGbvFocusOpen, setIsGbvFocusOpen] = useState(false);
  const isGbvInfoOpen = isGbvClickOpen || isGbvHoverOpen || isGbvFocusOpen;
  const gbvInfoRef = useRef<HTMLDivElement>(null);

  const closeGbvInfo = () => {
    setIsGbvClickOpen(false);
    setIsGbvHoverOpen(false);
    setIsGbvFocusOpen(false);
  };

  useEffect(() => {
    if (!isGbvInfoOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (gbvInfoRef.current && !gbvInfoRef.current.contains(e.target as Node)) {
        closeGbvInfo();
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeGbvInfo();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [isGbvInfoOpen]);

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
  const errorInfo = isError ? formatDashboardErrorMessage(error) : null;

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
  const topCities = (revenue?.topCities || []).slice(0, 5);
  const maxCityGbv = topCities.reduce((max, c) => (c.gbv > max ? c.gbv : max), 0);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">
            Operations Overview
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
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
              className="min-h-[44px] pl-3 pr-8 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors cursor-pointer"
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
            className="min-h-[44px] px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:bg-[var(--surface-2)] hover:border-[var(--border-strong)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] disabled:opacity-60 transition-colors cursor-pointer inline-flex items-center gap-2 touch-manipulation"
          >
            <RefreshCw
              className={`w-4 h-4 text-[var(--text-muted)] ${isFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </button>

          {data?.generatedAt && !isError && (
            <span className="text-xs text-[var(--text-muted)] tabular-nums">
              Updated {formatDashboardIstTime(data.generatedAt)}
            </span>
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
          className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--status-danger-border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <p className="text-xs sm:text-sm text-[var(--text)]">{errorInfo.message}</p>
          {!errorInfo.isForbidden && (
            <button
              type="button"
              onClick={() => refetch()}
              className="min-h-[44px] px-3.5 py-2 text-xs font-semibold rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] transition-colors cursor-pointer shrink-0 inline-flex items-center justify-center"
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
          className="p-8 rounded-xl bg-[var(--surface)] border border-[var(--border)] text-center max-w-lg mx-auto my-8 shadow-xs"
        >
          <h2
            id="overview-empty-role-heading"
            className="text-sm sm:text-base font-semibold text-[var(--text)]"
          >
            Overview
          </h2>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-2">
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
                className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] border-l-[3px] border-l-[var(--status-warning)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--text)] shadow-xs transition-colors"
              >
                <div className="flex items-start sm:items-center gap-3 min-w-0">
                  <AlertTriangle
                    className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0 text-[var(--status-warning)]"
                    aria-hidden="true"
                  />
                  <div className="text-xs sm:text-sm text-[var(--text)] min-w-0">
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
                    className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg transition-colors cursor-pointer touch-manipulation inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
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
                <div className={`grid ${kpiGridColsClass} gap-4 sm:gap-6`}>
                  {/* KPI 1: Gross bookings */}
                  {revenue && (
                    <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
                      <div className="flex items-center justify-between gap-2 text-[var(--text-muted)] text-xs">
                        <span className="font-medium">
                          Gross bookings ({selectedMonthLabel})
                        </span>
                        <div
                          ref={gbvInfoRef}
                          className="relative shrink-0"
                          onMouseEnter={() => setIsGbvHoverOpen(true)}
                          onMouseLeave={() => setIsGbvHoverOpen(false)}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (isGbvClickOpen) {
                                closeGbvInfo();
                              } else {
                                setIsGbvClickOpen(true);
                              }
                            }}
                            onFocus={() => setIsGbvFocusOpen(true)}
                            onBlur={() => setIsGbvFocusOpen(false)}
                            aria-label="About gross bookings"
                            aria-expanded={isGbvInfoOpen}
                            aria-describedby={isGbvInfoOpen ? 'gbv-info-tooltip' : undefined}
                            className="min-w-[44px] min-h-[44px] -m-2.5 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] cursor-pointer"
                          >
                            <Info className="w-4 h-4" aria-hidden="true" />
                          </button>

                          {isGbvInfoOpen && (
                            <div
                              id="gbv-info-tooltip"
                              role="tooltip"
                              className="absolute right-0 top-full mt-1.5 z-30 w-64 max-w-[80vw] p-3 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] shadow-lg text-xs text-[var(--text)] leading-relaxed"
                            >
                              Total paid by customers in this month, including fees and taxes. Bookings cancelled later are not deducted until refunds are processed.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-3">
                        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                          {formatINR(revenue.gbv)}
                        </span>
                      </div>

                      <div className="mt-2 text-xs flex items-center gap-1.5">
                        {growthInfo.direction === 'up' && (
                          <TrendingUp
                            className="w-3.5 h-3.5 shrink-0 text-[var(--status-success)]"
                            aria-hidden="true"
                          />
                        )}
                        {growthInfo.direction === 'down' && (
                          <TrendingDown
                            className="w-3.5 h-3.5 shrink-0 text-[var(--status-danger)]"
                            aria-hidden="true"
                          />
                        )}
                        {(growthInfo.direction === 'flat' ||
                          growthInfo.direction === 'none') && (
                          <Minus
                            className="w-3.5 h-3.5 shrink-0 text-[var(--text-muted)]"
                            aria-hidden="true"
                          />
                        )}
                        <span
                          className={`font-medium ${
                            growthInfo.direction === 'up'
                              ? 'text-[var(--status-success)]'
                              : growthInfo.direction === 'down'
                              ? 'text-[var(--status-danger)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {growthInfo.text}
                        </span>
                      </div>

                      <div className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums">
                        Bookings this month: {revenue.bookingsCount.toLocaleString('en-IN')}
                      </div>
                    </div>
                  )}

                  {/* KPI 2: Platform commission */}
                  {revenue && (
                    <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
                      <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
                        <span className="font-medium">Platform commission</span>
                      </div>
                      <div className="mt-3">
                        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                          {formatINR(revenue.platformCommission)}
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
                        <span>Host payouts </span>
                        <span className="font-semibold text-[var(--text)]">
                          {formatINR(revenue.hostPayouts)}
                        </span>
                      </div>
                      {(revenue.serviceFee > 0 || revenue.gst > 0) && (
                        <div className="mt-1.5 text-xs text-[var(--text-muted)] tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="whitespace-nowrap">
                            Service fee {formatINR(revenue.serviceFee)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="whitespace-nowrap">
                            GST {formatINR(revenue.gst)}
                          </span>
                        </div>
                      )}
                    </div>
                  )}

                  {/* KPI 3: Parked now */}
                  {operations && (
                    <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
                      <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
                        <span className="font-medium">Parked now</span>
                      </div>
                      <div className="mt-3 flex items-baseline gap-2 flex-wrap">
                        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                          {operations.parkedNowCount.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-[var(--text-muted)] tabular-nums">
                          in {operations.liveSpaces.toLocaleString('en-IN')} live spaces
                        </span>
                      </div>
                      <div className="mt-2 text-xs text-[var(--text-muted)] tabular-nums">
                        <span className="font-medium text-[var(--text)]">
                          {operations.totalBays.toLocaleString('en-IN')}
                        </span>{' '}
                        bays in total
                      </div>
                    </div>
                  )}

                  {/* KPI 4: Verification queue */}
                  {verification && (
                    <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
                      <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
                        <span className="font-medium">Verification queue</span>
                      </div>
                      <div className="mt-3 flex items-baseline gap-2 flex-wrap">
                        <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
                          {verification.pendingCount.toLocaleString('en-IN')}
                        </span>
                        <span className="text-xs text-[var(--text-muted)]">
                          spaces awaiting review
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-center text-xs">
                        <button
                          type="button"
                          onClick={() => navigate('/parking-spaces?status=pending')}
                          className="min-h-[44px] -my-2.5 text-[var(--text)] hover:underline font-semibold inline-flex items-center gap-1 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] rounded"
                        >
                          <span>Review spaces</span>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-[var(--text-subtle)]"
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
              <div className={`grid ${listGridColsClass} gap-6`}>
                {/* Parked now list (operations) */}
                {operations && (
                  <section
                    aria-labelledby="overview-parked-now-heading"
                    className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors"
                  >
                    <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2
                          id="overview-parked-now-heading"
                          className="text-sm font-semibold text-[var(--text)]"
                        >
                          Parked now
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          Live vehicles inside their booking window
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/bookings?status=active')}
                        className="min-h-[44px] px-2 text-xs text-[var(--text)] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] rounded"
                      >
                        <span>View all</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[var(--text-subtle)]"
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="p-4 flex-1 space-y-2.5">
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
                              className="min-h-[44px] p-3.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface-2)] hover:bg-[var(--surface)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                            >
                              <div className="space-y-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[var(--text)] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-strong)] whitespace-nowrap">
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
                                  <span className="text-xs font-medium text-[var(--text)] truncate">
                                    {item.driverName}
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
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

                              <div className="text-xs font-medium text-[var(--text-muted)] tabular-nums whitespace-nowrap shrink-0">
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
                    className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors"
                  >
                    <div className="px-5 py-3.5 border-b border-[var(--border)] flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <h2
                          id="overview-verification-queue-heading"
                          className="text-sm font-semibold text-[var(--text)]"
                        >
                          Verification queue
                        </h2>
                        <p className="text-xs text-[var(--text-muted)]">
                          Submissions awaiting approval
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/parking-spaces?status=pending')}
                        className="min-h-[44px] px-2 text-xs text-[var(--text)] hover:underline font-medium inline-flex items-center gap-1 cursor-pointer shrink-0 focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] rounded"
                      >
                        <span>Open queue</span>
                        <ArrowRight
                          className="w-3.5 h-3.5 text-[var(--text-subtle)]"
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    <div className="p-4 flex-1 space-y-3">
                      {verification.pendingSpaces.length === 0 ? (
                        <div className="py-8 text-center">
                          <CheckCircle2
                            className="w-7 h-7 text-[var(--text-subtle)] mx-auto mb-2"
                            aria-hidden="true"
                          />
                          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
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
                              className="p-3.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface-2)] transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <SafeImage
                                  src={space.imageUrl || undefined}
                                  alt={`Photo of ${space.title}`}
                                  hideFallbackText
                                  className="w-12 h-10 sm:w-14 sm:h-12 rounded object-cover border border-[var(--border)] shrink-0 bg-[var(--surface)]"
                                  loading="lazy"
                                />
                                <div className="space-y-0.5 min-w-0">
                                  <h3 className="text-xs font-semibold text-[var(--text)] truncate">
                                    {space.title}
                                  </h3>
                                  {baysSummary && (
                                    <div className="text-[11px] text-[var(--text-muted)] truncate tabular-nums">
                                      {baysSummary}
                                    </div>
                                  )}
                                  <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 flex-wrap">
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
                                className="min-h-[44px] px-3.5 py-2 text-xs font-medium text-[var(--text)] bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-lg transition-colors shrink-0 cursor-pointer touch-manipulation inline-flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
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

                {/* Top cities this month (revenue) */}
                {revenue && (
                  <section
                    aria-labelledby="overview-top-cities-heading"
                    className={`p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors ${
                      visibleListCount === 3 ? 'lg:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 mb-4">
                      <h2
                        id="overview-top-cities-heading"
                        className="text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]"
                      >
                        Top cities this month
                      </h2>
                      <span className="text-xs text-[var(--text-muted)]">
                        {selectedMonthLabel}
                      </span>
                    </div>

                    <div className="space-y-3.5">
                      {topCities.length === 0 ? (
                        <p className="text-xs sm:text-sm text-[var(--text-muted)] py-4 text-center">
                          No paid bookings in this month yet.
                        </p>
                      ) : (
                        topCities.map((city) => {
                          const percent = computeCityBarPercent(city.gbv, maxCityGbv);
                          return (
                            <div key={city.city} className="space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-semibold text-[var(--text)] truncate">
                                  {city.city}
                                </span>
                                <div className="flex items-center gap-3 tabular-nums shrink-0">
                                  <span className="text-[var(--text-muted)]">
                                    {city.bookings.toLocaleString('en-IN')} bookings
                                  </span>
                                  <span className="font-bold text-[var(--text)] font-mono">
                                    {formatINR(city.gbv)}
                                  </span>
                                </div>
                              </div>
                              <div
                                className="w-full bg-[var(--surface-2)] h-2 rounded-full overflow-hidden border border-[var(--border)]"
                                role="progressbar"
                                aria-valuenow={percent}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-label={`${city.city}: ${formatINR(city.gbv)} (${percent}% of top city)`}
                              >
                                <div
                                  className="bg-[var(--accent)] h-full rounded-full transition-all duration-300"
                                  style={{ width: `${percent}%` }}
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

  return (
    <div className="space-y-6">
      {/* Primary Semantic Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">
            Operations Overview
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Real-time facility occupancy, booking transactions, and verification queue
          </p>
        </div>
      </div>

      {/* Top Banner Alert: Neutral surface with a 3px left border in --status-warning */}
      {pendingSpots.length > 0 && (
        <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] border-l-[3px] border-l-[var(--status-warning)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--text)] shadow-xs transition-colors">
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0 text-[var(--status-warning)]" />
            <div className="text-xs text-[var(--text)]">
              <span className="font-semibold text-[var(--text)]">Action Required: </span>
              <span className="text-[var(--text-muted)]">
                {pendingSpots.length} parking spot(s) awaiting safety inspection.
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="min-h-[44px] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg transition-colors cursor-pointer touch-manipulation inline-flex items-center justify-center"
            >
              Inspect Spots
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Gross Bookings (Nov 2026)</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(currentStats.grossBookingValueINR)}
            </span>
          </div>
          <div className="mt-2 text-xs flex items-center gap-1.5">
            <span className="text-[var(--status-success)] font-semibold">+24.8%</span>
            <span className="text-[var(--text-muted)]">vs last month</span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Platform Commission (15%)</span>
          </div>
          <div className="mt-3">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {formatINR(currentStats.platformCommissionINR)}
            </span>
          </div>
          <div className="mt-2 text-xs text-[var(--text-muted)] font-sans">
            <span>GST (18% on fee): </span>
            <span className="tabular-nums font-semibold text-[var(--text)]">
              {formatINR(currentStats.gstCollectedINR)}
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Active Parked Vehicles</span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {activeBookings.length}
            </span>
            <span className="text-xs font-sans text-[var(--text-muted)]">
              in {spots.filter((s) => s.isLive).length} live hubs
            </span>
          </div>
          <div className="mt-2 text-xs font-sans text-[var(--text-muted)]">
            <span>Total slots: </span>
            <span className="font-sans font-medium text-[var(--text)]">
              {totalSlotsCount} bays
            </span>
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Spot Verification Queue</span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {pendingSpots.length}
            </span>
            <span className="text-xs font-sans text-[var(--text-muted)]">
              lots awaiting review
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="text-[var(--text)] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Review submissions</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            </button>
          </div>
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Parked now</h2>
              <p className="text-xs text-[var(--text-muted)]">
                Real-time parked sessions across lots
              </p>
            </div>
            <button
              onClick={() => setActiveTab('bookings')}
              className="text-xs text-[var(--text)] hover:underline font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-3 h-3 text-[var(--text-subtle)]" />
            </button>
          </div>

          <div className="p-4 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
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
                  className="p-3.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface-2)] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--text)] px-2 py-0.5 rounded bg-[var(--surface)] border border-[var(--border-strong)] whitespace-nowrap">
                        {b.vehicleNumber}
                      </span>
                      <span className="text-xs text-[var(--text-muted)] truncate hidden sm:inline">
                        {b.vehicleModel}
                      </span>
                      {b.vehicleType === 'ev_charging' && (
                        <span className="text-[10px] font-medium text-[var(--status-success)] flex items-center gap-0.5 shrink-0">
                          <Zap className="w-3 h-3" /> EV Bay
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
                      <span className="truncate">{b.spotTitle}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-medium text-[var(--text)] shrink-0">
                        {b.slotNumber}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        setSelectedBookingForDetail(b);
                        setActiveTab('bookings');
                      }}
                      className="min-h-[44px] px-3 py-1 text-xs font-medium text-[var(--text)] hover:text-[var(--text)] border border-[var(--border-strong)] rounded-md bg-[var(--surface)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer touch-manipulation inline-flex items-center justify-center"
                    >
                      View
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Spot Verification Queue</h2>
              <p className="text-xs text-[var(--text-muted)]">Submissions awaiting safety review</p>
            </div>
            <button
              onClick={() => navigate('/parking-spaces?status=pending')}
              className="text-xs text-[var(--text)] hover:underline font-medium flex items-center gap-1 cursor-pointer"
            >
              <span>Open queue</span>
              <ArrowRight className="w-3 h-3 text-[var(--text-subtle)]" />
            </button>
          </div>

          <div className="p-4 flex-1 space-y-3 overflow-y-auto max-h-[380px]">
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
                  className="p-3.5 rounded-lg border border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface-2)] transition-colors flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <SafeImage
                      src={spot.photos[0]}
                      alt={`Facility photo of ${spot.title} in ${spot.city}`}
                      className="w-12 h-10 sm:w-14 sm:h-12 rounded object-cover border border-[var(--border)] shrink-0"
                      loading="lazy"
                    />
                    <div className="space-y-0.5 min-w-0">
                      <h3 className="text-xs font-semibold text-[var(--text)] truncate">
                        {spot.title}
                      </h3>
                      <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 truncate">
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
                    className="min-h-[44px] px-3 py-1.5 text-xs font-medium text-[var(--text)] bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-lg transition-colors shrink-0 cursor-pointer touch-manipulation inline-flex items-center justify-center"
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
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs lg:col-span-2 transition-colors">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)]">
              Metro Hub Booking Volumes & Revenue
            </h3>
            <span className="text-xs text-[var(--text-muted)]">Current Month</span>
          </div>

          <div className="space-y-3">
            {Object.entries(currentStats.cityBreakdown).length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No city transactions recorded yet.</p>
            ) : (
              Object.entries(currentStats.cityBreakdown).map(([city, data]) => {
                const percent =
                  currentStats.grossBookingValueINR > 0
                    ? Math.round((data.revenue / currentStats.grossBookingValueINR) * 100)
                    : 0;
                return (
                  <div key={city} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text)]">{city}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-[var(--text-muted)]">{data.bookings} bookings</span>
                        <span className="font-bold text-[var(--text)] font-mono">
                          {formatINR(data.revenue)}
                        </span>
                      </div>
                    </div>
                    <div
                      className="w-full bg-[var(--surface-2)] h-2 rounded-full overflow-hidden border border-[var(--border)]"
                      role="progressbar"
                      aria-valuenow={percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${city} revenue share: ${percent}%`}
                    >
                      <div
                        className="bg-[var(--accent)] h-full rounded-full transition-all duration-300"
                        style={{ width: `${Math.max(percent, 8)}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-subtle)] mb-4">
            Payment Mode Distribution
          </h3>
          <div className="space-y-3">
            {Object.entries(currentStats.paymentBreakdown).map(([mode, amount]) => {
              const total = currentStats.grossBookingValueINR || 1;
              const pct = Math.round((amount / total) * 100);
              return (
                <div
                  key={mode}
                  className="flex items-center justify-between text-xs py-2 border-b border-[var(--border)] last:border-0"
                >
                  <span className="font-medium text-[var(--text)]">{mode}</span>
                  <div className="flex items-center gap-2 tabular-nums">
                    <span className="font-bold text-[var(--text)] font-mono">
                      {formatINR(amount)}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">({pct}%)</span>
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
