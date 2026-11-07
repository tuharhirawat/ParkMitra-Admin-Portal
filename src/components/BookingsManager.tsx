import React, { useState, useEffect } from 'react';
import {
  Search,
  Car,
  Bike,
  Zap,
  Clock,
  SlidersHorizontal,
  X,
  Plus,
  ChevronRight,
  AlertTriangle,
  Calendar,
  Ban,
  CheckCircle2,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { Booking, BookingStatus, VehicleType } from '../types';
import { formatINR } from '../utils/revenue';
import { AdminRescheduleDialog } from './AdminRescheduleDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './common/EmptyState';

interface BookingsManagerProps {
  onOpenNewBooking: () => void;
}

export const BookingsManager: React.FC<BookingsManagerProps> = ({ onOpenNewBooking }) => {
  const {
    bookings,
    selectedBookingForDetail,
    setSelectedBookingForDetail,
    currentUser,
    cancelBooking,
  } = useAdmin();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [vehicleFilter, setVehicleFilter] = useState<string>('all');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [isMobileFilterSheetOpen, setIsMobileFilterSheetOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Reschedule & Cancel state
  const [rescheduleTarget, setRescheduleTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [showCancelConfirmDialog, setShowCancelConfirmDialog] = useState(false);

  // 60-second periodic state re-render tick
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60000);
    return () => clearInterval(timer);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const canManage =
    currentUser?.role === 'superadmin' || currentUser?.role === 'operations' || currentUser?.role === 'admin';

  // Filter logic
  const filteredBookings = bookings.filter((b) => {
    const q = searchQuery.toLowerCase().trim();
    if (q) {
      const matchVehicle = b.vehicleNumber.toLowerCase().includes(q);
      const matchCustomer = b.customerName.toLowerCase().includes(q);
      const matchPhone = b.customerPhone.toLowerCase().includes(q);
      const matchId = b.id.toLowerCase().includes(q);
      const matchSpot = b.spotTitle.toLowerCase().includes(q);
      if (!matchVehicle && !matchCustomer && !matchPhone && !matchId && !matchSpot) {
        return false;
      }
    }

    if (statusFilter !== 'all') {
      if (statusFilter === 'active' && b.status !== 'active') return false;
      if (statusFilter === 'confirmed' && b.status !== 'confirmed') return false;
      if (statusFilter === 'completed' && b.status !== 'completed') return false;
      if (statusFilter === 'cancelled' && b.status !== 'cancelled') return false;
    }

    if (vehicleFilter !== 'all' && b.vehicleType !== vehicleFilter) {
      return false;
    }

    if (cityFilter !== 'all' && b.spotCity !== cityFilter) {
      return false;
    }

    return true;
  });

  const getVehicleIcon = (type: VehicleType) => {
    switch (type) {
      case 'ev_charging':
        return <Zap className="w-3.5 h-3.5 text-[var(--status-success)]" />;
      case '2_wheeler':
        return <Bike className="w-3.5 h-3.5 text-[var(--status-warning)]" />;
      case '4_wheeler':
      default:
        return <Car className="w-3.5 h-3.5 text-[var(--status-info)]" />;
    }
  };

  const getStatusBadge = (status: BookingStatus) => {
    switch (status) {
      case 'active':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] whitespace-nowrap">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)] shrink-0" />
            Parked Now
          </span>
        );
      case 'confirmed':
        return (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)] whitespace-nowrap">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            Upcoming
          </span>
        );
      case 'completed':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)] whitespace-nowrap">
            Completed
          </span>
        );
      case 'cancelled':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded text-xs font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] line-through border border-[var(--border)] whitespace-nowrap">
            Cancelled
          </span>
        );
    }
  };

  const hasActiveFilters = cityFilter !== 'all' || vehicleFilter !== 'all';

  const resetAllFilters = () => {
    setCityFilter('all');
    setVehicleFilter('all');
    setSearchQuery('');
  };

  // Initiate cancellation flow
  const handleStartCancel = (booking: Booking) => {
    setCancelTarget(booking);
    setCancelReason('');
    setCancelReasonError(null);
    setShowCancelPrompt(true);
  };

  const handlePromptSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cancelReason || cancelReason.trim().length < 10) {
      setCancelReasonError('Cancellation reason must be at least 10 characters long.');
      return;
    }
    setCancelReasonError(null);
    setShowCancelPrompt(false);
    setShowCancelConfirmDialog(true);
  };

  const executeCancel = async () => {
    if (!cancelTarget) return;
    try {
      await cancelBooking(cancelTarget.id, cancelReason);
      showToast(`Booking #${cancelTarget.id} has been cancelled.`);
      setShowCancelConfirmDialog(false);
      setCancelTarget(null);
      setCancelReason('');
      if (selectedBookingForDetail?.id === cancelTarget.id) {
        setSelectedBookingForDetail(null);
      }
    } catch (err) {
      console.error(err);
      showToast(err instanceof Error ? err.message : 'Failed to cancel booking');
    }
  };

  return (
    <div className="space-y-4">
      {/* Primary Semantic Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">User Bookings</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">Live vehicle stays, scheduled reservations, and booking audit records</p>
        </div>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-top-2 duration-200 text-sm">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Search and Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bookings by vehicle, driver, phone, ID, or facility..."
            className="w-full h-11 pl-9 pr-8 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] transition-colors shadow-xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              aria-label="Clear search input"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text)] p-1 rounded cursor-pointer min-w-[32px] min-h-[32px] flex items-center justify-center"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter Controls & Single "New Booking" Action Button */}
        <div className="flex items-center gap-2">
          {/* Mobile Filter Button */}
          <button
            onClick={() => setIsMobileFilterSheetOpen(true)}
            className="sm:hidden flex items-center justify-center gap-1.5 h-11 px-3 text-xs font-medium bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[var(--text)] cursor-pointer touch-manipulation"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>Filters</span>
            {hasActiveFilters && (
              <span className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            )}
          </button>

          {/* Desktop Filter Dropdowns */}
          <div className="hidden sm:flex items-center gap-2">
            <select
              value={cityFilter}
              onChange={(e) => setCityFilter(e.target.value)}
              aria-label="Filter by City"
              className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All Cities</option>
              <option value="Bengaluru">Bengaluru</option>
              <option value="Mumbai">Mumbai</option>
              <option value="Delhi NCR">Delhi NCR</option>
              <option value="Pune">Pune</option>
              <option value="Hyderabad">Hyderabad</option>
            </select>

            <select
              value={vehicleFilter}
              onChange={(e) => setVehicleFilter(e.target.value)}
              aria-label="Filter by Vehicle Type"
              className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
            >
              <option value="all">All Vehicles</option>
              <option value="4_wheeler">4-Wheeler Car</option>
              <option value="2_wheeler">2-Wheeler</option>
              <option value="ev_charging">EV Charging Bay</option>
            </select>
          </div>

          {/* Single "New Booking" Button */}
          <button
            onClick={onOpenNewBooking}
            className="flex items-center justify-center gap-1.5 h-11 px-3.5 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg transition-colors shadow-xs whitespace-nowrap cursor-pointer touch-manipulation"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* Segmented Status Tabs (Overstay removed completely per spec) */}
      <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg overflow-x-auto no-scrollbar snap-x max-w-full">
        {[
          { id: 'all', label: 'All Bookings', count: bookings.length },
          { id: 'active', label: 'Parked Now', count: bookings.filter((b) => b.status === 'active').length },
          { id: 'confirmed', label: 'Upcoming', count: bookings.filter((b) => b.status === 'confirmed').length },
          { id: 'completed', label: 'Completed', count: bookings.filter((b) => b.status === 'completed').length },
          { id: 'cancelled', label: 'Cancelled', count: bookings.filter((b) => b.status === 'cancelled').length },
        ].map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap snap-start cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                  isActive
                    ? 'bg-[var(--surface-2)] text-[var(--text)]'
                    : 'text-[var(--text-subtle)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* 1. Mobile Card Rows (< 768px) */}
      <div className="md:hidden space-y-3">
        {filteredBookings.length === 0 ? (
          <EmptyState
            icon={Calendar}
            title="No Bookings Found"
            description="No customer reservations match the current filter selection."
            isFiltered={hasActiveFilters}
            onClearFilters={resetAllFilters}
            actionLabel="New Booking"
            onAction={onOpenNewBooking}
          />
        ) : (
          filteredBookings.map((b) => {
            const isEligibleForActions =
              canManage && (b.status === 'confirmed' || b.status === 'active');

            return (
              <div
                key={b.id}
                className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[var(--text)] px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border-strong)] whitespace-nowrap">
                        {b.vehicleNumber}
                      </span>
                      {getVehicleIcon(b.vehicleType)}
                    </div>
                    <p className="text-xs font-medium text-[var(--text)] mt-1">{b.customerName}</p>
                  </div>
                  <div>{getStatusBadge(b.status)}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] py-2 border-y border-[var(--border)] text-[var(--text-muted)]">
                  <div>
                    <span className="text-[var(--text-subtle)] block text-[10px]">FACILITY & SLOT:</span>
                    <span className="font-medium text-[var(--text)] truncate block">{b.spotTitle}</span>
                    <span className="font-mono text-[var(--text)] font-medium">Slot {b.slotNumber}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[var(--text-subtle)] block text-[10px]">TOTAL TARIFF:</span>
                    <span className="font-bold text-sm text-[var(--text)] font-mono tabular-nums">
                      {formatINR(b.totalAmount)}
                    </span>
                    <span className="text-[10px] text-[var(--text-subtle)] block capitalize">
                      {b.paymentMethod}
                    </span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-1">
                  {isEligibleForActions && (
                    <>
                      <button
                        onClick={() => setRescheduleTarget(b)}
                        className="min-h-[44px] px-3 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() => handleStartCancel(b)}
                        className="min-h-[44px] px-3 text-xs font-medium text-rose-500 hover:bg-rose-500/10 border border-rose-500/30 rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center"
                      >
                        Cancel
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => setSelectedBookingForDetail(b)}
                    className="min-h-[44px] px-3.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer touch-manipulation inline-flex items-center gap-1 justify-center"
                  >
                    <span>View</span>
                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 2. Desktop High-Density Table (>= 768px) */}
      <div className="hidden md:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <caption className="sr-only">Customer bookings and parking sessions</caption>
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider sticky top-0">
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Booking ID</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Vehicle & Driver</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Parking Hub & Slot</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Time Window</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4 text-right">Amount</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Status</th>
                <th scope="col" className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      icon={Calendar}
                      title="No Bookings Found"
                      description="No customer reservations match the current filter selection."
                      isFiltered={hasActiveFilters}
                      onClearFilters={resetAllFilters}
                      actionLabel="New Booking"
                      onAction={onOpenNewBooking}
                    />
                  </td>
                </tr>
              ) : (
                filteredBookings.map((b) => {
                  const isEligibleForActions =
                    canManage && (b.status === 'confirmed' || b.status === 'active');

                  return (
                    <tr
                      key={b.id}
                      className="hover:bg-[var(--surface-2)] transition-colors"
                    >
                      {/* ID */}
                      <td className="py-3.5 px-4 font-mono font-medium text-[var(--text)] whitespace-nowrap">
                        {b.id}
                        <div className="text-[10px] text-[var(--text-subtle)] font-sans mt-0.5">
                          {b.createdAt.slice(0, 10)}
                        </div>
                      </td>

                      {/* Vehicle & Driver */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[var(--text)] bg-[var(--surface-2)] px-2 py-0.5 rounded border border-[var(--border-strong)] whitespace-nowrap">
                            {b.vehicleNumber}
                          </span>
                          {getVehicleIcon(b.vehicleType)}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate max-w-[180px]">
                          {b.customerName} · {b.customerPhone}
                        </div>
                      </td>

                      {/* Spot & Slot */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-[var(--text)] truncate max-w-[200px]" title={b.spotTitle}>
                          {b.spotTitle}
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5">
                          <span>{b.spotCity}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono font-medium text-[var(--text)]">
                            Slot {b.slotNumber}
                          </span>
                        </div>
                      </td>

                      {/* Time Window */}
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <div className="text-[var(--text)] font-medium">
                          {new Date(b.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} - {new Date(b.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <div className="text-[10px] text-[var(--text-subtle)] capitalize">
                          {b.bookingType.replace('_', ' ')}
                        </div>
                      </td>

                      {/* Amount */}
                      <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                        <div className="font-bold text-[var(--text)] font-mono">
                          {formatINR(b.totalAmount)}
                        </div>
                        <div className="text-[10px] text-[var(--text-subtle)]">
                          Via {b.paymentMethod}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4">
                        {getStatusBadge(b.status)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {isEligibleForActions && (
                            <>
                              <button
                                onClick={() => setRescheduleTarget(b)}
                                className="min-h-[30px] px-2.5 py-1 text-xs font-medium text-[var(--text)] rounded border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                                title="Reschedule time or duration"
                              >
                                Reschedule
                              </button>
                              <button
                                onClick={() => handleStartCancel(b)}
                                className="min-h-[30px] px-2.5 py-1 text-xs font-medium text-rose-500 rounded border border-rose-500/30 hover:bg-rose-500/10 transition-colors cursor-pointer"
                                title="Cancel reservation"
                              >
                                Cancel
                              </button>
                            </>
                          )}
                          <button
                            onClick={() => setSelectedBookingForDetail(b)}
                            className="min-h-[30px] px-3 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] rounded border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                          >
                            View
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile Filter Sheet Modal */}
      {isMobileFilterSheetOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:hidden">
          <div className="w-full bg-[var(--surface)] border-t border-[var(--border)] rounded-t-2xl p-5 space-y-4 max-h-[85dvh] overflow-y-auto animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent)]" />
                <span>Filter Bookings</span>
              </h3>
              <button
                onClick={() => setIsMobileFilterSheetOpen(false)}
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text)] block mb-1.5">
                Metro Hub:
              </label>
              <select
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                className="w-full h-11 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-sm font-medium text-[var(--text)]"
              >
                <option value="all">All Cities</option>
                <option value="Bengaluru">Bengaluru</option>
                <option value="Mumbai">Mumbai</option>
                <option value="Delhi NCR">Delhi NCR</option>
                <option value="Pune">Pune</option>
                <option value="Hyderabad">Hyderabad</option>
              </select>
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text)] block mb-1.5">
                Vehicle Type:
              </label>
              <select
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value)}
                className="w-full h-11 px-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-sm font-medium text-[var(--text)]"
              >
                <option value="all">All Vehicles</option>
                <option value="4_wheeler">4-Wheeler Car / SUV</option>
                <option value="2_wheeler">2-Wheeler Motorcycle</option>
                <option value="ev_charging">EV Charging Bay</option>
              </select>
            </div>

            <div className="pt-3 flex items-center gap-2">
              <button
                onClick={() => {
                  setCityFilter('all');
                  setVehicleFilter('all');
                  setIsMobileFilterSheetOpen(false);
                }}
                className="flex-1 h-11 border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text-muted)]"
              >
                Reset
              </button>
              <button
                onClick={() => setIsMobileFilterSheetOpen(false)}
                className="flex-1 h-11 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold rounded-lg text-xs"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Read-Only Booking Detail Modal */}
      {selectedBookingForDetail && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
          <div className="bg-[var(--surface)] border border-[var(--border)] rounded-t-2xl sm:rounded-xl shadow-2xl max-w-lg w-full max-h-[92dvh] sm:max-h-[90vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200">
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--surface)]">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[var(--text)] truncate">
                    Booking #{selectedBookingForDetail.id}
                  </h3>
                  {getStatusBadge(selectedBookingForDetail.status)}
                </div>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate">
                  Booked on {new Date(selectedBookingForDetail.createdAt).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelectedBookingForDetail(null)}
                className="w-9 h-9 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
                aria-label="Close booking details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Read-only Modal Content */}
            <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
              {/* Driver & Vehicle Box */}
              <div className="p-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text)]">Customer & Vehicle</span>
                  <span className="font-mono text-xs font-bold text-[var(--text)] bg-[var(--surface)] px-2 py-0.5 rounded border border-[var(--border-strong)]">
                    {selectedBookingForDetail.vehicleNumber}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--text-muted)]">
                  <div>
                    <span className="text-[var(--text-subtle)]">Driver Name:</span>{' '}
                    <span className="text-[var(--text)] font-medium">{selectedBookingForDetail.customerName}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-subtle)]">Vehicle:</span>{' '}
                    <span className="text-[var(--text)] font-medium">{selectedBookingForDetail.vehicleModel}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-subtle)]">Phone:</span>{' '}
                    <span className="font-mono text-[var(--text)]">{selectedBookingForDetail.customerPhone}</span>
                  </div>
                  <div>
                    <span className="text-[var(--text-subtle)]">Category:</span>{' '}
                    <span className="capitalize text-[var(--text)] font-medium">
                      {selectedBookingForDetail.vehicleType.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              </div>

              {/* Spot Location & Assigned Bay */}
              <div className="p-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text)]">Assigned Bay</span>
                  <span className="font-mono font-bold text-[var(--text)] text-xs px-2 py-0.5 bg-[var(--surface)] border border-[var(--border)] rounded">
                    Slot {selectedBookingForDetail.slotNumber}
                  </span>
                </div>
                <p className="text-xs text-[var(--text)] font-semibold">
                  {selectedBookingForDetail.spotTitle}
                </p>
                <p className="text-[11px] text-[var(--text-muted)]">
                  {selectedBookingForDetail.spotArea}, {selectedBookingForDetail.spotCity}
                </p>
              </div>

              {/* Scheduled Time Window */}
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                  <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">Scheduled Start</span>
                  <p className="font-mono font-medium text-[var(--text)] mt-0.5 text-[11px]">
                    {new Date(selectedBookingForDetail.startTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
                <div className="p-3 rounded-lg border border-[var(--border)] bg-[var(--surface-2)]">
                  <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">Scheduled End</span>
                  <p className="font-mono font-medium text-[var(--text)] mt-0.5 text-[11px]">
                    {new Date(selectedBookingForDetail.endTime).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}
                  </p>
                </div>
              </div>

              {/* Cancellation Reason if cancelled */}
              {selectedBookingForDetail.status === 'cancelled' && (
                <div className="p-3.5 rounded-lg bg-rose-500/10 border border-rose-500/20 space-y-1">
                  <span className="text-[10px] uppercase font-semibold text-rose-500">Cancellation Reason</span>
                  <p className="text-xs text-rose-400">
                    {selectedBookingForDetail.cancellationReason || 'Cancelled by administrative staff.'}
                  </p>
                </div>
              )}

              {/* Financial Breakdown */}
              <div className="p-3.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] space-y-2 text-xs">
                <div className="font-semibold text-[var(--text)]">Tariff Breakdown</div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Base Tariff</span>
                  <span className="tabular-nums font-mono text-[var(--text)]">{formatINR(selectedBookingForDetail.baseAmount)}</span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>ParkMitra Commission</span>
                  <span className="tabular-nums font-mono text-[var(--text)] font-medium">
                    {formatINR(selectedBookingForDetail.platformFee)}
                  </span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>GST on Commission</span>
                  <span className="tabular-nums font-mono text-[var(--text)]">{formatINR(selectedBookingForDetail.taxAmount)}</span>
                </div>
                <div className="flex justify-between text-[var(--text-muted)]">
                  <span>Host Net Earnings</span>
                  <span className="tabular-nums font-mono font-semibold text-[var(--text)]">
                    {formatINR(selectedBookingForDetail.hostEarnings)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[var(--border)] flex justify-between font-bold text-[var(--text)]">
                  <div>
                    <span>Total Tariff Paid</span>
                    <span className="text-[10px] text-[var(--text-subtle)] block font-normal">
                      Via {selectedBookingForDetail.paymentMethod} · {selectedBookingForDetail.paymentStatus.toUpperCase()}
                    </span>
                  </div>
                  <span className="tabular-nums font-mono text-sm text-[var(--text)]">
                    {formatINR(selectedBookingForDetail.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            {/* Modal Footer: Action buttons for eligible roles + Close */}
            <div className="p-4 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-between shrink-0">
              <div>
                {canManage &&
                  (selectedBookingForDetail.status === 'confirmed' ||
                    selectedBookingForDetail.status === 'active') && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          const target = selectedBookingForDetail;
                          setSelectedBookingForDetail(null);
                          setRescheduleTarget(target);
                        }}
                        className="px-3 py-2 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
                      >
                        Reschedule
                      </button>
                      <button
                        onClick={() => {
                          const target = selectedBookingForDetail;
                          setSelectedBookingForDetail(null);
                          handleStartCancel(target);
                        }}
                        className="px-3 py-2 text-xs font-medium text-rose-500 hover:bg-rose-500/10 border border-rose-500/30 rounded-lg transition-colors cursor-pointer"
                      >
                        Cancel Booking
                      </button>
                    </div>
                  )}
              </div>
              <button
                onClick={() => setSelectedBookingForDetail(null)}
                className="min-h-[38px] px-5 bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reschedule Dialog */}
      <AdminRescheduleDialog
        isOpen={Boolean(rescheduleTarget)}
        booking={rescheduleTarget}
        onClose={() => setRescheduleTarget(null)}
        onSuccess={() => {
          showToast(`Reservation #${rescheduleTarget?.id} rescheduled successfully.`);
          setRescheduleTarget(null);
        }}
      />

      {/* Cancellation Reason Prompt Dialog */}
      {showCancelPrompt && cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-rose-500/10 text-rose-500 border border-rose-500/20 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[var(--text)]">Cancel Reservation</h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Booking #{cancelTarget.id} • {cancelTarget.vehicleNumber} ({cancelTarget.customerName})
                </p>
              </div>
            </div>

            {cancelTarget.status === 'active' && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg text-xs text-amber-500 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span className="font-semibold">Notice: This vehicle is currently parked on-site.</span>
              </div>
            )}

            <form onSubmit={handlePromptSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="cancel-reason" className="block text-xs font-medium text-[var(--text-muted)]">
                  Reason for Cancellation <span className="text-rose-500">*</span> (min 10 characters)
                </label>
                <textarea
                  id="cancel-reason"
                  rows={3}
                  required
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Driver emergency / Facility waterlogging in Bay B1"
                  className="w-full p-2.5 text-xs bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors"
                />
                {cancelReasonError && (
                  <p className="text-[11px] text-rose-500">{cancelReasonError}</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => {
                    setShowCancelPrompt(false);
                    setCancelTarget(null);
                  }}
                  className="px-4 py-2 text-xs font-medium bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
                >
                  Go Back
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-xs transition-colors cursor-pointer"
                >
                  Continue to Confirm
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Danger ConfirmDialog for Final Cancellation */}
      <ConfirmDialog
        isOpen={showCancelConfirmDialog}
        onClose={() => setShowCancelConfirmDialog(false)}
        onConfirm={executeCancel}
        title={`Cancel Booking #${cancelTarget?.id}?`}
        consequence={`This action will permanently terminate this reservation. ${
          cancelTarget?.status === 'active' ? 'WARNING: This vehicle is currently parked.' : ''
        }`}
        confirmText="Yes, Cancel Booking"
        variant="danger"
        summaryRows={
          cancelTarget
            ? [
                { label: 'Driver', value: cancelTarget.customerName },
                { label: 'Vehicle', value: cancelTarget.vehicleNumber },
                { label: 'Bay', value: `Slot ${cancelTarget.slotNumber} (${cancelTarget.spotTitle})` },
                { label: 'Cancellation Reason', value: cancelReason },
              ]
            : undefined
        }
      />
    </div>
  );
};
