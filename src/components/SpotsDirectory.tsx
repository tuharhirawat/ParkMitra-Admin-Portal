import React, { useState } from 'react';
import {
  Building2,
  MapPin,
  Car,
  Bike,
  Zap,
  Power,
  Search,
  ExternalLink,
  Plus,
  CheckCircle2,
  X,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ParkingSpot } from '../types';
import { formatINR } from '../utils/revenue';
import { SafeImage } from './common/SafeImage';
import { EmptyState } from './common/EmptyState';
import { ConfirmDialog } from './ConfirmDialog';
import { AddParkingSpotModal } from './AddParkingSpotModal';
import { AMENITIES } from '../constants/amenities';

export const SpotsDirectory: React.FC = () => {
  const { spots, toggleSpotLive, setSelectedSpotForReview, setActiveTab, currentUser } = useAdmin();
  const [searchQuery, setSearchQuery] = useState('');
  const [cityFilter, setCityFilter] = useState('all');
  const [spotToToggle, setSpotToToggle] = useState<ParkingSpot | null>(null);
  const [isAddSpotOpen, setIsAddSpotOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; spot: ParkingSpot } | null>(null);

  const canAddSpace = currentUser?.role === 'superadmin' || currentUser?.role === 'operations';

  const handleSpotCreated = (newSpot: ParkingSpot) => {
    setIsAddSpotOpen(false);
    setToast({
      message: `Parking space "${newSpot.title}" created successfully.`,
      spot: newSpot,
    });
  };

  const filteredSpots = spots.filter((s) => {
    if (cityFilter !== 'all' && s.city !== cityFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchTitle = s.title.toLowerCase().includes(q);
      const matchArea = s.area.toLowerCase().includes(q);
      const matchHost = s.hostName.toLowerCase().includes(q);
      const matchId = s.id.toLowerCase().includes(q);
      if (!matchTitle && !matchArea && !matchHost && !matchId) return false;
    }
    return true;
  });

  const hasActiveFilters = Boolean(searchQuery || cityFilter !== 'all');

  const handleConfirmToggle = () => {
    if (spotToToggle) {
      toggleSpotLive(spotToToggle.id);
      setSpotToToggle(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Primary Semantic Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">Parking Inventory</h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">Directory of all live, paused, and registered partner parking facilities</p>
        </div>
        {canAddSpace && (
          <button
            onClick={() => setIsAddSpotOpen(true)}
            className="min-h-[44px] px-4 py-2 bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] font-semibold rounded-lg text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-xs shrink-0 touch-manipulation"
          >
            <Plus className="w-4 h-4" />
            <span>Add parking space</span>
          </button>
        )}
      </div>

      {/* Toast Notification */}
      {toast && (
        <div className="flex items-center justify-between gap-3 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-lg text-xs sm:text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
            <span className="truncate">{toast.message}</span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                setSelectedSpotForReview(toast.spot);
                setActiveTab('spot-verification');
                setToast(null);
              }}
              className="px-2.5 py-1 text-xs font-semibold rounded bg-[var(--accent)] text-[var(--on-accent)] hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
            >
              View in Spot Verification
            </button>
            <button
              onClick={() => setToast(null)}
              className="p-1 text-[var(--text-subtle)] hover:text-[var(--text)] rounded cursor-pointer"
              aria-label="Dismiss toast"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Header and Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search facility, area, host, or ID..."
            className="w-full pl-9 pr-4 h-11 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <select
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          aria-label="Filter by City"
          className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none"
        >
          <option value="all">All Metro Cities ({spots.length})</option>
          <option value="Bengaluru">Bengaluru</option>
          <option value="Mumbai">Mumbai</option>
          <option value="Delhi NCR">Delhi NCR</option>
          <option value="Pune">Pune</option>
          <option value="Hyderabad">Hyderabad</option>
        </select>
      </div>

      {/* 1. Mobile Card Stack (< 768px) */}
      <div className="md:hidden space-y-3">
        {filteredSpots.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No Parking Hubs Found"
            description="No parking spaces match the active search or city filters."
            isFiltered={hasActiveFilters}
            onClearFilters={() => {
              setSearchQuery('');
              setCityFilter('all');
            }}
          />
        ) : (
          filteredSpots.map((spot) => (
            <div
              key={spot.id}
              className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3 shadow-xs"
            >
              <div className="flex items-start gap-3">
                <SafeImage
                  src={spot.photos[0]}
                  alt={`Facility photo of ${spot.title} in ${spot.city}`}
                  loading="lazy"
                  className="w-16 h-14 rounded-lg object-cover border border-[var(--border)] shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="font-bold text-xs text-[var(--text)] line-clamp-1">{spot.title}</h4>
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{spot.area}, {spot.city}</p>
                  <span className="font-mono text-[10px] text-[var(--text-subtle)]">ID: {spot.id}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 py-2 border-y border-[var(--border)] text-xs">
                <div>
                  <span className="text-[10px] text-[var(--text-subtle)] block">CAPACITY:</span>
                  <span className="font-mono font-semibold text-[var(--text)]">
                    🚗 {spot.capacity.fourWheeler} bays
                  </span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-[var(--text-subtle)] block">TARIFF:</span>
                  <span className="font-mono font-bold text-[var(--text)]">
                    {formatINR(spot.hourlyRate)}/hr
                  </span>
                </div>
              </div>

              {/* Amenities */}
              <div className="py-2 border-b border-[var(--border)]">
                <span className="text-[10px] text-[var(--text-subtle)] block mb-1">AMENITIES:</span>
                {spot.features && spot.features.length > 0 ? (
                  <div className="flex flex-wrap gap-1">
                    {spot.features.map((featureName) => {
                      const amenity = AMENITIES.find((a) => a.value === featureName);
                      const Icon = amenity?.icon;
                      return (
                        <span
                          key={featureName}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]"
                        >
                          {Icon && <Icon className="w-2.5 h-2.5 text-[var(--accent-text)]" />}
                          <span>{featureName}</span>
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <span className="text-[10px] text-[var(--text-subtle)] italic">No amenities listed</span>
                )}
              </div>

              <div className="flex items-center justify-between pt-1">
                <div>
                  {spot.isLive ? (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)]" />
                      Live
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)]">
                      Paused
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setSpotToToggle(spot)}
                    className={`min-h-[44px] px-3.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer touch-manipulation inline-flex items-center justify-center ${
                      spot.isLive
                        ? 'text-[var(--status-warning)] bg-[var(--status-warning-bg)] border-[var(--status-warning-border)]'
                        : 'text-[var(--status-success)] bg-[var(--status-success-bg)] border-[var(--status-success-border)]'
                    }`}
                  >
                    {spot.isLive ? 'Pause' : 'Activate'}
                  </button>

                  <button
                    onClick={() => {
                      setSelectedSpotForReview(spot);
                      setActiveTab('spot-verification');
                    }}
                    className="min-h-[44px] px-3.5 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] border border-[var(--border)] rounded-lg hover:bg-[var(--surface)] cursor-pointer touch-manipulation inline-flex items-center justify-center"
                  >
                    Inspect
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 2. Desktop High-Density Table (>= 768px) */}
      <div className="hidden md:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <caption className="sr-only">Registered parking facilities directory</caption>
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider sticky top-0">
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Parking Facility</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Location</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Host Partner</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4 text-center">Bays Capacity</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4 text-right">Tariffs</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4">Status</th>
                <th scope="col" aria-sort="none" className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredSpots.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8">
                    <EmptyState
                      icon={Building2}
                      title="No Parking Hubs Found"
                      description="No parking spaces match the active search or city filters."
                      isFiltered={hasActiveFilters}
                      onClearFilters={() => {
                        setSearchQuery('');
                        setCityFilter('all');
                      }}
                    />
                  </td>
                </tr>
              ) : (
                filteredSpots.map((spot) => (
                  <tr
                    key={spot.id}
                    className="hover:bg-[var(--surface-2)] transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <SafeImage
                          src={spot.photos[0]}
                          alt={`Thumbnail of ${spot.title}`}
                          loading="lazy"
                          className="w-12 h-10 rounded-lg object-cover border border-[var(--border)] shrink-0"
                        />
                        <div>
                          <div className="font-semibold text-[var(--text)] line-clamp-1">
                            {spot.title}
                          </div>
                          <span className="font-mono text-[10px] text-[var(--text-subtle)] capitalize block">
                            {spot.id} · {spot.spotType.replace('_', ' ')}
                          </span>
                          <div className="mt-1">
                            {spot.features && spot.features.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {spot.features.map((featureName) => {
                                  const amenity = AMENITIES.find((a) => a.value === featureName);
                                  const Icon = amenity?.icon;
                                  return (
                                    <span
                                      key={featureName}
                                      className="inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]"
                                    >
                                      {Icon && <Icon className="w-2.5 h-2.5 text-[var(--accent-text)]" />}
                                      <span>{featureName}</span>
                                    </span>
                                  );
                                })}
                              </div>
                            ) : (
                              <span className="text-[10px] text-[var(--text-subtle)] italic">No amenities listed</span>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="text-[var(--text)] font-medium">{spot.area}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">{spot.city}</div>
                    </td>

                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-[var(--text)]">{spot.hostName}</div>
                      <div className="text-[10px] text-[var(--text-subtle)] font-mono">{spot.hostPhone}</div>
                    </td>

                    <td className="py-3.5 px-4 text-center">
                      <div className="inline-flex items-center gap-2 font-mono text-[11px]">
                        <span title="4-Wheeler Bays" className="text-[var(--status-info)] font-semibold">
                          🚗 {spot.capacity.fourWheeler}
                        </span>
                        {spot.capacity.twoWheeler > 0 && (
                          <span title="2-Wheeler Bays" className="text-[var(--status-warning)] font-semibold">
                            🛵 {spot.capacity.twoWheeler}
                          </span>
                        )}
                        {spot.capacity.evCharging > 0 && (
                          <span title="EV Charging Bays" className="text-[var(--status-success)] font-semibold">
                            ⚡ {spot.capacity.evCharging}
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-[var(--text-subtle)]">
                        {spot.occupiedSlots.fourWheeler + spot.occupiedSlots.twoWheeler + spot.occupiedSlots.evCharging} occupied
                      </div>
                    </td>

                    <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                      <span className="font-bold text-[var(--text)] font-mono">
                        {formatINR(spot.hourlyRate)}/hr
                      </span>
                      <span className="block text-[10px] text-[var(--text-subtle)]">
                        {formatINR(spot.monthlyPassRate)}/mo
                      </span>
                    </td>

                    <td className="py-3.5 px-4">
                      {spot.isLive ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] whitespace-nowrap">
                          <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)]" />
                          Live
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-xs font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)] whitespace-nowrap">
                          Paused
                        </span>
                      )}
                    </td>

                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSpotToToggle(spot)}
                          className={`min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center ${
                            spot.isLive
                              ? 'text-[var(--status-warning)] bg-[var(--status-warning-bg)] border-[var(--status-warning-border)] hover:bg-[var(--status-warning-bg)]/80'
                              : 'text-[var(--status-success)] bg-[var(--status-success-bg)] border-[var(--status-success-border)] hover:bg-[var(--status-success-bg)]/80'
                          }`}
                          aria-label={spot.isLive ? `Pause listing for ${spot.title}` : `Activate listing for ${spot.title}`}
                          title={spot.isLive ? 'Pause Spot Listing' : 'Make Spot Live'}
                        >
                          <Power className="w-4 h-4" />
                        </button>

                        <button
                          onClick={() => {
                            setSelectedSpotForReview(spot);
                            setActiveTab('spot-verification');
                          }}
                          className="min-h-[44px] px-3 py-1 text-xs font-medium text-[var(--text)] hover:text-[var(--text)] rounded-lg border border-[var(--border)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer inline-flex items-center justify-center"
                          title="Audit & Inspect Documents"
                        >
                          Inspect
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Dialog for Toggling Live State */}
      <ConfirmDialog
        isOpen={Boolean(spotToToggle)}
        onClose={() => setSpotToToggle(null)}
        onConfirm={handleConfirmToggle}
        title={spotToToggle?.isLive ? `Pause "${spotToToggle?.title}"?` : `Activate "${spotToToggle?.title}"?`}
        consequence={
          spotToToggle?.isLive
            ? 'This parking facility will be temporarily hidden from drivers on the search map. Confirmed upcoming bookings remain valid.'
            : 'This parking facility will be published live immediately and become bookable by drivers.'
        }
        confirmLabel={spotToToggle?.isLive ? 'Pause Facility' : 'Make Facility Live'}
        variant={spotToToggle?.isLive ? 'danger' : 'primary'}
      />

      {/* Add Parking Space Modal */}
      {isAddSpotOpen && (
        <AddParkingSpotModal
          isOpen={isAddSpotOpen}
          onClose={() => setIsAddSpotOpen(false)}
          onSuccess={handleSpotCreated}
        />
      )}
    </div>
  );
};
