import React from 'react';
import {
  TrendingUp,
  ShieldAlert,
  Car,
  Clock,
  MapPin,
  ArrowRight,
  CreditCard,
  AlertTriangle,
  Zap,
  CheckCircle2,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { computeMonthlyRevenueStats, formatINR } from '../utils/revenue';
import { SafeImage } from './common/SafeImage';
import { EmptyState } from './common/EmptyState';

export const DashboardOverview: React.FC = () => {
  const {
    spots,
    bookings,
    payouts,
    setActiveTab,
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
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">Operations Overview</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">Real-time facility occupancy, booking transactions, and verification queue</p>
        </div>
      </div>

      {/* Top Banner Alert: Neutral surface with a 3px left border in --status-warning */}
      {pendingSpots.length > 0 && (
        <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] border-l-[3px] border-l-[var(--status-warning)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[var(--text)] shadow-xs transition-colors">
          <div className="flex items-start sm:items-center gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 sm:mt-0 text-[var(--status-warning)]" />
            <div className="text-xs text-[var(--text)]">
              <span className="font-semibold text-[var(--text)]">Action Required: </span>
              <span className="text-[var(--text-muted)]">{pendingSpots.length} parking spot(s) awaiting safety inspection.</span>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setActiveTab('spot-verification')}
              className="min-h-[44px] px-3.5 py-1.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg transition-colors cursor-pointer touch-manipulation inline-flex items-center justify-center"
            >
              Inspect Spots
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards Strip: Calm styling, neutral icon in --text-subtle across all 4 cards, big number in --text */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {/* Card 1: Gross Booking Value */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Gross Bookings (Nov 2026)</span>
            <TrendingUp className="w-4 h-4 text-[var(--text-subtle)]" />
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

        {/* Card 2: Platform Revenue */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Platform Commission (15%)</span>
            <CreditCard className="w-4 h-4 text-[var(--text-subtle)]" />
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

        {/* Card 3: Active Vehicles Parked */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Active Parked Vehicles</span>
            <Car className="w-4 h-4 text-[var(--text-subtle)]" />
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

        {/* Card 4: Spot Verification Backlog */}
        <div className="p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs transition-colors">
          <div className="flex items-center justify-between text-[var(--text-muted)] text-xs">
            <span className="font-medium">Spot Verification Queue</span>
            <ShieldAlert className="w-4 h-4 text-[var(--text-subtle)]" />
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text)] tabular-nums">
              {pendingSpots.length}
            </span>
            <span className="text-xs font-sans text-[var(--text-muted)]">lots awaiting review</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-xs">
            <button
              onClick={() => setActiveTab('spot-verification')}
              className="text-[var(--text)] hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Review submissions</span>
              <ArrowRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
            </button>
          </div>
        </div>
      </div>

      {/* Two Column Layout: Real-time Live Operations vs Verification Backlog */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left: Vehicles Currently Parked Live */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Parked now</h2>
              <p className="text-xs text-[var(--text-muted)]">Real-time parked sessions across lots</p>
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
                      <span className="font-mono font-medium text-[var(--text)] shrink-0">{b.slotNumber}</span>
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

        {/* Right: Parking Spots Verification Queue Preview */}
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors">
          <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Spot Verification Queue</h2>
              <p className="text-xs text-[var(--text-muted)]">Submissions awaiting safety review</p>
            </div>
            <button
              onClick={() => setActiveTab('spot-verification')}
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
                      setActiveTab('spot-verification');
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
        {/* City Breakdown */}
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
                const percent = currentStats.grossBookingValueINR > 0
                  ? Math.round((data.revenue / currentStats.grossBookingValueINR) * 100)
                  : 0;
                return (
                  <div key={city} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[var(--text)]">{city}</span>
                      <div className="flex items-center gap-3 tabular-nums">
                        <span className="text-[var(--text-muted)]">{data.bookings} bookings</span>
                        <span className="font-bold text-[var(--text)] font-mono">{formatINR(data.revenue)}</span>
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

        {/* Payment Methods */}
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
                    <span className="font-bold text-[var(--text)] font-mono">{formatINR(amount)}</span>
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
