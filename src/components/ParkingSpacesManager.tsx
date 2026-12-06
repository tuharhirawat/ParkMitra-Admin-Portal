import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Settings,
  Plus,
  Camera,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  X,
  CheckCircle2,
  Building2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import {
  AdminSpaceDetail,
  AdminSpaceListItem,
  AdminSpaceSortBy,
  AdminSpaceStatus,
  AdminSpacesQuery,
} from '../types';
import { isRealApi } from '../config/integration';
import {
  useAdminSpacesList,
  useAdminSpacesCities,
} from '../hooks/useAdminSpaces';
import {
  VALID_SPACE_STATUSES,
  VALID_SPACE_SORT_FIELDS,
  DEFAULT_SPACE_SORT_BY,
  DEFAULT_SPACE_SORT_ORDER,
  getInitialSortOrderForSpaceField,
  formatSpaceCapacity,
  formatSpaceIstDate,
  formatSpaceErrorMessage,
  canEditSpaceVerification,
  canToggleSpaceAvailability,
  canManageChecklistItems,
} from '../utils/spaces';
import { formatINR } from '../utils/revenue';
import { SpaceStatusBadge } from './SpaceStatusBadge';
import { SpaceDetailDialog } from './SpaceDetailDialog';
import { SpaceAvailabilityDialog } from './SpaceAvailabilityDialog';
import { ChecklistManagerDialog } from './ChecklistManagerDialog';
import { AddParkingSpotModal } from './AddParkingSpotModal';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { Skeleton } from './common/Skeletons';

const SORT_OPTIONS: { value: AdminSpaceSortBy; label: string }[] = [
  { value: 'createdAt', label: 'Submitted date' },
  { value: 'title', label: 'Name' },
  { value: 'host', label: 'Host' },
  { value: 'city', label: 'City' },
  { value: 'price', label: 'Hourly rate' },
  { value: 'status', label: 'Status' },
];

const SpaceCardCover: React.FC<{
  imageUrl: string | null;
  title: string;
  photoCount: number;
  status: AdminSpaceStatus;
}> = ({ imageUrl, title, photoCount, status }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(imageUrl && failedUrl !== imageUrl);

  return (
    <div className="relative h-44 bg-[var(--surface-2)] overflow-hidden">
      {showImage ? (
        <img
          src={imageUrl!}
          alt={`Photo of ${title}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailedUrl(imageUrl)}
          className="w-full h-full object-cover"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center text-[var(--text-subtle)] gap-1.5">
          <Camera className="w-7 h-7 opacity-40" aria-hidden="true" />
          <span className="text-[11px] font-medium">No photo available</span>
        </div>
      )}

      <div className="absolute top-2.5 right-2.5 rounded-full glass-popover border">
        <SpaceStatusBadge status={status} />
      </div>

      <div className="absolute bottom-2.5 left-2.5 bg-black/75 backdrop-blur-sm text-white text-[10px] px-2.5 py-0.5 rounded-full flex items-center gap-1 font-mono">
        <Camera className="w-3 h-3" aria-hidden="true" />
        <span>
          {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
        </span>
      </div>
    </div>
  );
};

const SpaceCardsSkeleton: React.FC = () => (
  <div
    className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4"
    aria-busy="true"
    aria-label="Loading parking spaces"
  >
    {Array.from({ length: 6 }).map((_, idx) => (
      <div
        key={idx}
        className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl overflow-hidden card-elevated flex flex-col"
      >
        <Skeleton className="h-44 w-full rounded-none" />
        <div className="p-4 space-y-3">
          <div className="space-y-1.5">
            <div className="flex justify-between">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-full" />
          </div>
          <Skeleton className="h-12 w-full rounded-xl" />
          <div className="flex justify-between pt-1">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3.5 w-20" />
          </div>
          <Skeleton className="h-11 w-full rounded-xl" />
        </div>
      </div>
    ))}
  </div>
);

export const ParkingSpacesManager: React.FC = () => {
  const realMode = isRealApi('spaces');
  const queryClient = useQueryClient();
  const {
    currentUser,
    spots: mockContextSpots,
    selectedSpotForReview,
    setSelectedSpotForReview,
  } = useAdmin();

  const role = currentUser?.role ?? null;
  const canManageChecklist = canManageChecklistItems(role);
  // TODO: enable when the create endpoint exists
  const canShowAddSpace =
    !realMode && (role === 'superadmin' || role === 'operations');

  // Container width for responsive numbered pagination (>= 480px)
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1024);

  useEffect(() => {
    if (!containerRef.current) return;
    const el = containerRef.current;
    const updateWidth = () => {
      const w = el.getBoundingClientRect().width;
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();

    if (typeof ResizeObserver !== 'undefined') {
      const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
          const w = entry.contentRect.width;
          if (w > 0) setContainerWidth(w);
        }
      });
      observer.observe(el);
      return () => observer.disconnect();
    } else {
      window.addEventListener('resize', updateWidth);
      return () => window.removeEventListener('resize', updateWidth);
    }
  }, []);

  // Read & validate URL query params on mount
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialStatus = useMemo((): 'all' | AdminSpaceStatus => {
    const s = initialParams.get('status');
    if (s && (VALID_SPACE_STATUSES as readonly string[]).includes(s)) {
      return s as AdminSpaceStatus;
    }
    return 'all';
  }, [initialParams]);

  const initialSearch = useMemo(() => initialParams.get('search') || '', [initialParams]);

  const initialCity = useMemo(() => {
    const c = initialParams.get('city')?.trim();
    return c && c.toLowerCase() !== 'all' ? c : 'all';
  }, [initialParams]);

  const initialSortBy = useMemo((): AdminSpaceSortBy => {
    const s = initialParams.get('sortBy');
    if (s && (VALID_SPACE_SORT_FIELDS as readonly string[]).includes(s)) {
      return s as AdminSpaceSortBy;
    }
    return DEFAULT_SPACE_SORT_BY;
  }, [initialParams]);

  const initialSortOrder = useMemo((): 'asc' | 'desc' => {
    const o = initialParams.get('sortOrder');
    if (o === 'asc' || o === 'desc') return o;
    return DEFAULT_SPACE_SORT_ORDER;
  }, [initialParams]);

  const initialPage = useMemo(() => {
    const p = parseInt(initialParams.get('page') || '1', 10);
    return isNaN(p) || p < 1 ? 1 : p;
  }, [initialParams]);

  // Immediate UI controls
  const [searchInput, setSearchInput] = useState<string>(initialSearch);
  const [cityFilter, setCityFilter] = useState<string>(initialCity);

  // Immediate query triggers (tab, sort, page)
  const [statusFilter, setStatusFilter] = useState<'all' | AdminSpaceStatus>(initialStatus);
  const [sortBy, setSortBy] = useState<AdminSpaceSortBy>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(initialSortOrder);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  // Shared 400ms debounced filters
  const [appliedFilters, setAppliedFilters] = useState<{
    search: string;
    city: string;
  }>({
    search: initialSearch.trim(),
    city: initialCity,
  });

  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setAppliedFilters({
        search: searchInput.trim(),
        city: cityFilter,
      });
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput, cityFilter]);

  // Modals & toast
  const [selectedSpaceId, setSelectedSpaceId] = useState<string | null>(null);
  const [availabilityModal, setAvailabilityModal] = useState<{
    space: AdminSpaceListItem | AdminSpaceDetail;
    knownDetail?: AdminSpaceDetail | null;
    mode: 'disable' | 'enable';
  } | null>(null);
  const [isChecklistOpen, setIsChecklistOpen] = useState(false);
  const [isAddSpaceOpen, setIsAddSpaceOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  // Sync Overview -> Parking Spaces detail jump in mock mode only
  useEffect(() => {
    if (!realMode && selectedSpotForReview?.id) {
      setSelectedSpaceId(selectedSpotForReview.id);
      setSelectedSpotForReview(null);
    } else if (realMode && selectedSpotForReview) {
      setSelectedSpotForReview(null);
    }
  }, [realMode, selectedSpotForReview, setSelectedSpotForReview]);

  // Keep React Query list in sync if mock Context spots mutate
  useEffect(() => {
    if (!realMode) {
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    }
  }, [mockContextSpots, realMode, queryClient]);

  // Build active query
  const activeQuery: AdminSpacesQuery = useMemo(() => {
    return {
      search: appliedFilters.search || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      city: appliedFilters.city !== 'all' ? appliedFilters.city : undefined,
      sortBy,
      sortOrder,
      page: currentPage,
    };
  }, [appliedFilters, statusFilter, sortBy, sortOrder, currentPage]);

  // URL search param sync
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (appliedFilters.search) params.set('search', appliedFilters.search);
    if (appliedFilters.city !== 'all') params.set('city', appliedFilters.city);
    if (sortBy !== DEFAULT_SPACE_SORT_BY) params.set('sortBy', sortBy);
    if (sortOrder !== DEFAULT_SPACE_SORT_ORDER) params.set('sortOrder', sortOrder);
    if (currentPage > 1) params.set('page', String(currentPage));

    const qs = params.toString();
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  }, [statusFilter, appliedFilters, sortBy, sortOrder, currentPage]);

  // Data fetching hooks
  const {
    data: listResponse,
    isLoading: isListLoading,
    isFetching: isListFetching,
    error: listError,
    refetch: refetchList,
  } = useAdminSpacesList(activeQuery);

  const {
    data: citiesResponse,
    refetch: refetchCities,
  } = useAdminSpacesCities();

  // Clamp page once if server returns fewer pages
  useEffect(() => {
    if (listResponse && listResponse.totalPages > 0 && currentPage > listResponse.totalPages) {
      setCurrentPage(listResponse.totalPages);
    }
  }, [listResponse?.totalPages, currentPage]);

  const counts = listResponse?.counts ?? {
    all: 0,
    pending: 0,
    live: 0,
    disabled: 0,
    rejected: 0,
  };
  const spaces = listResponse?.data ?? [];
  const total = listResponse?.total ?? 0;
  const pageLimit = listResponse?.limit ?? 20;
  const totalPages = Math.max(listResponse?.totalPages ?? 1, 1);

  const startRow = total === 0 ? 0 : (currentPage - 1) * pageLimit + 1;
  const endRow = Math.min(currentPage * pageLimit, total);

  const cities = useMemo(() => {
    const list = citiesResponse?.cities ?? [];
    if (appliedFilters.city !== 'all' && !list.includes(appliedFilters.city)) {
      return [appliedFilters.city, ...list];
    }
    return list;
  }, [citiesResponse?.cities, appliedFilters.city]);

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      cityFilter !== 'all' ||
      statusFilter !== 'all' ||
      sortBy !== DEFAULT_SPACE_SORT_BY ||
      sortOrder !== DEFAULT_SPACE_SORT_ORDER
  );

  const handleClearFilters = () => {
    setSearchInput('');
    setCityFilter('all');
    setStatusFilter('all');
    setSortBy(DEFAULT_SPACE_SORT_BY);
    setSortOrder(DEFAULT_SPACE_SORT_ORDER);
    setAppliedFilters({ search: '', city: 'all' });
    setCurrentPage(1);
  };

  const handleSortFieldChange = (field: AdminSpaceSortBy) => {
    setSortBy(field);
    setSortOrder(getInitialSortOrderForSpaceField(field));
    setCurrentPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setCurrentPage(1);
  };

  const handleRefresh = () => {
    refetchList();
    refetchCities();
  };

  const listErrorStatus = (listError as any)?.response?.status ?? (listError as any)?.status;
  const isInitialLoading = isListLoading && !listResponse;
  const isBackgroundRefetching = isListFetching && Boolean(listResponse);

  const pageNumbers = useMemo(() => {
    if (totalPages <= 1) return [1];
    const pages: (number | 'ellipsis')[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
      return pages;
    }
    pages.push(1);
    if (currentPage > 3) pages.push('ellipsis');
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    for (let i = start; i <= end; i++) pages.push(i);
    if (currentPage < totalPages - 2) pages.push('ellipsis');
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  const statusTabs: { id: 'all' | AdminSpaceStatus; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'pending', label: 'Pending Review', count: counts.pending },
    { id: 'live', label: 'Live', count: counts.live },
    { id: 'disabled', label: 'Disabled', count: counts.disabled },
    { id: 'rejected', label: 'Rejected', count: counts.rejected },
  ];

  return (
    <div ref={containerRef} className="space-y-4">
      {/* Live Toast Region */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[80] max-w-sm bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] px-4 py-3 rounded-xl shadow-xl text-xs font-medium flex items-center gap-2.5 animate-in fade-in slide-in-from-bottom-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" aria-hidden="true" />
          <span className="flex-1">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="p-1 text-[var(--text-subtle)] hover:text-[var(--text)] rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="type-page-title text-[var(--text)]">
              Parking Spaces
            </h1>
            {!realMode && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium liquid-glass-subtle text-[var(--text-muted)] border">
                Demo data
              </span>
            )}
          </div>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-1">
            Review new listings, verify and publish them, and disable spaces when needed.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-3 py-1.5 rounded-full bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[var(--status-info)] type-meta font-medium inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-info)] shrink-0" aria-hidden="true" />
            <span className="font-bold tabular-nums">{counts.pending}</span> Pending Review
          </div>
          <div className="px-3 py-1.5 rounded-full bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success)] type-meta font-medium inline-flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-[var(--status-success)] shrink-0" aria-hidden="true" />
            <span className="font-bold tabular-nums">{counts.live}</span> Live
          </div>

          {canManageChecklist && (
            <button
              type="button"
              onClick={() => setIsChecklistOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-full liquid-glass-subtle hover:border-[var(--border-strong)] border type-body font-semibold text-[var(--text)] inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
            >
              <Settings className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
              <span>Manage checklist</span>
            </button>
          )}

          {canShowAddSpace && (
            <button
              type="button"
              onClick={() => setIsAddSpaceOpen(true)}
              className="min-h-[44px] px-4 py-2 rounded-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] type-body font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation shadow-xs"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add parking space</span>
            </button>
          )}
        </div>
      </div>

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Parking space statuses"
        className="flex items-center gap-1.5 p-1.5 liquid-glass-track border rounded-full overflow-x-auto no-scrollbar snap-x"
      >
        {statusTabs.map((tab) => {
          const isActive = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => {
                setStatusFilter(tab.id);
                setCurrentPage(1);
              }}
              className={`min-h-[40px] px-4 py-1.5 type-body font-medium rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 snap-start cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-[var(--surface)] text-[var(--text)] font-semibold border border-[var(--glass-border)] shadow-xs'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full tabular-nums ${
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

      {/* Search, City, Sort, Refresh & Clear Controls */}
      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, address, city, host or SP-reference"
            aria-label="Search parking spaces"
            className="w-full min-h-[44px] pl-10 pr-16 liquid-glass-subtle border focus:bg-[var(--surface)] focus:border-[var(--accent)] rounded-xl text-base sm:text-[13px] text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] liquid-glass-subtle rounded-lg cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* City Filter */}
          <select
            value={cityFilter}
            onChange={(e) => setCityFilter(e.target.value)}
            aria-label="Filter by city"
            className="min-h-[44px] px-3.5 liquid-glass-subtle border rounded-xl text-base sm:text-[13px] font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
          >
            <option value="all">All cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Sort Dropdown + Asc/Desc Toggle (visible on all screen sizes) */}
          <div className="flex items-center gap-1.5">
            <select
              value={sortBy}
              onChange={(e) => handleSortFieldChange(e.target.value as AdminSpaceSortBy)}
              aria-label="Sort parking spaces by"
              className="min-h-[44px] px-3.5 liquid-glass-subtle border rounded-xl text-base sm:text-[13px] font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleSortOrder}
              aria-label={`Sort order: ${sortOrder === 'asc' ? 'Ascending' : 'Descending'}. Toggle sort order`}
              title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              className="min-h-[44px] min-w-[44px] px-2.5 liquid-glass-subtle border hover:border-[var(--border-strong)] rounded-xl text-[var(--text)] inline-flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
            >
              {sortOrder === 'asc' ? (
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>

          {/* Refresh */}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isListFetching}
            aria-label="Refresh parking spaces"
            title="Refresh"
            className="min-h-[44px] min-w-[44px] px-3.5 liquid-glass-subtle border hover:border-[var(--border-strong)] rounded-xl type-meta font-medium text-[var(--text)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-50"
          >
            <RotateCcw
              className={`w-4 h-4 ${isListFetching ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="min-h-[44px] px-3.5 liquid-glass-subtle hover:border-[var(--border-strong)] border rounded-xl type-meta font-medium text-[var(--text)] cursor-pointer touch-manipulation"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {isInitialLoading ? (
        <SpaceCardsSkeleton />
      ) : listError && !listResponse ? (
        <ErrorState
          error={listError}
          title="Unable to Load Parking Spaces"
          message={formatSpaceErrorMessage(listError, 'list')}
          onRetry={listErrorStatus === 403 ? undefined : () => refetchList()}
        />
      ) : spaces.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No parking spaces match these filters"
          description={
            hasActiveFilters
              ? 'Try clearing your search term, status tab, or city filter to view more spaces.'
              : 'No parking spaces have been registered yet.'
          }
          isFiltered={hasActiveFilters}
          onClearFilters={handleClearFilters}
        />
      ) : (
        <div
          aria-busy={isBackgroundRefetching ? 'true' : undefined}
          className={`space-y-4 transition-opacity duration-150 ${
            isBackgroundRefetching ? 'opacity-60' : 'opacity-100'
          }`}
        >
          {listError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs text-[var(--status-danger)] flex items-center justify-between gap-2"
            >
              <span>{formatSpaceErrorMessage(listError, 'list')}</span>
              {listErrorStatus !== 403 && (
                <button
                  type="button"
                  onClick={() => refetchList()}
                  className="px-3 py-1 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* Responsive Card Grid (used on all screen sizes) */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {spaces.map((space) => {
              const canToggle = canToggleSpaceAvailability(role, space.status);
              const canReviewThisCard = canEditSpaceVerification(role, space.status);
              const displayRef = space.spaceReference || space.id;

              return (
                <article
                  key={space.id}
                  className={`liquid-glass rounded-2xl overflow-hidden flex flex-col transition-colors border ${
                    space.status === 'pending'
                      ? 'border-[var(--status-info-border)]'
                      : 'hover:border-[var(--border-strong)]'
                  }`}
                >
                  <SpaceCardCover
                    imageUrl={space.imageUrl}
                    title={space.title}
                    photoCount={space.imageCount}
                    status={space.status}
                  />

                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <div className="flex items-center justify-between gap-2 type-meta text-[var(--text-subtle)]">
                        <span className="font-mono font-medium truncate">{displayRef}</span>
                        <span className="shrink-0">{space.city}</span>
                      </div>

                      <h2
                        className="type-card-title text-[var(--text)] mt-1 line-clamp-1"
                        title={space.title}
                      >
                        {space.title}
                      </h2>

                      <p
                        className="type-meta text-[var(--text-muted)] line-clamp-1 mt-0.5"
                        title={space.address}
                      >
                        {space.address}
                      </p>
                    </div>

                    {/* Host info strip */}
                    <div className="p-2.5 rounded-xl liquid-glass-subtle border flex items-center justify-between gap-2 type-meta">
                      <div className="min-w-0">
                        <span className="font-medium text-[var(--text)] block truncate">
                          Host: {space.hostName}
                        </span>
                        {space.hostMobile && (
                          <span className="text-[11px] font-mono text-[var(--text-subtle)] block mt-0.5">
                            {space.hostMobile}
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] text-[var(--text-subtle)] shrink-0 text-right">
                        Submitted {formatSpaceIstDate(space.createdAt)}
                      </span>
                    </div>

                    {/* Capacity & Tariffs */}
                    <div className="flex items-center justify-between gap-2 type-meta pt-2 border-t border-[var(--border)]">
                      <span className="text-[var(--text)] font-medium tabular-nums">
                        {formatSpaceCapacity(space.carSlots, space.bikeSlots)}
                      </span>
                      <div className="text-right tabular-nums shrink-0">
                        <span className="font-bold text-[var(--text)] type-body">
                          {formatINR(space.pricePerHour)}/hr
                        </span>
                        {space.pricePerDay != null && (
                          <span className="text-[11px] text-[var(--text-muted)] ml-1.5">
                            · {formatINR(space.pricePerDay)}/day
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSelectedSpaceId(space.id)}
                        className={`flex-1 min-h-[44px] px-4 py-2 type-meta font-semibold rounded-full transition-colors flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation ${
                          canReviewThisCard
                            ? 'bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)]'
                            : 'liquid-glass-subtle hover:border-[var(--border-strong)] text-[var(--text)] border'
                        }`}
                      >
                        <span>
                          {canReviewThisCard ? 'Review & verify' : 'View details'}
                        </span>
                        <ChevronRight className="w-4 h-4" aria-hidden="true" />
                      </button>

                      {canToggle && space.status === 'live' && (
                        <button
                          type="button"
                          onClick={() =>
                            setAvailabilityModal({ space, mode: 'disable' })
                          }
                          className="min-h-[44px] px-3.5 py-2 type-meta font-semibold rounded-full border border-[var(--status-danger-border)] text-[var(--status-danger)] hover:bg-[var(--status-danger-bg)] transition-colors cursor-pointer touch-manipulation shrink-0"
                        >
                          Disable
                        </button>
                      )}

                      {canToggle && space.status === 'disabled' && (
                        <button
                          type="button"
                          onClick={() =>
                            setAvailabilityModal({ space, mode: 'enable' })
                          }
                          className="min-h-[44px] px-3.5 py-2 type-meta font-semibold rounded-full border border-[var(--status-success-border)] text-[var(--status-success)] hover:bg-[var(--status-success-bg)] transition-colors cursor-pointer touch-manipulation shrink-0"
                        >
                          Enable
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          {/* Pagination Bar */}
          {total > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 liquid-glass border rounded-2xl type-meta">
              <p className="text-[var(--text-muted)] tabular-nums">
                Showing <span className="font-semibold text-[var(--text)]">{startRow}</span>–
                <span className="font-semibold text-[var(--text)]">{endRow}</span> of{' '}
                <span className="font-semibold text-[var(--text)]">{total}</span> spaces
              </p>

              {totalPages > 1 && (
                <nav aria-label="Parking spaces pagination" className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    className="min-h-[44px] px-3.5 rounded-full border liquid-glass-subtle hover:border-[var(--border-strong)] text-[var(--text)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  {containerWidth >= 480 && (
                    <div className="flex items-center gap-1">
                      {pageNumbers.map((item, idx) =>
                        item === 'ellipsis' ? (
                          <span
                            key={`e-${idx}`}
                            className="px-2 text-[var(--text-subtle)] select-none"
                          >
                            …
                          </span>
                        ) : (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setCurrentPage(item)}
                            aria-current={currentPage === item ? 'page' : undefined}
                            className={`min-h-[44px] min-w-[44px] px-2.5 rounded-full type-meta tabular-nums font-semibold border transition-colors cursor-pointer touch-manipulation ${
                              currentPage === item
                                ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                                : 'liquid-glass-subtle text-[var(--text)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            {item}
                          </button>
                        )
                      )}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[44px] px-3.5 rounded-full border liquid-glass-subtle hover:border-[var(--border-strong)] text-[var(--text)] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed touch-manipulation"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </nav>
              )}
            </div>
          )}
        </div>
      )}

      {/* Detail & Verification Dialog */}
      <SpaceDetailDialog
        spaceId={selectedSpaceId}
        onClose={() => setSelectedSpaceId(null)}
        onRequestAvailability={(detail, mode) =>
          setAvailabilityModal({ space: detail, knownDetail: detail, mode })
        }
        onToast={showToast}
      />

      {/* Disable / Enable Availability Dialog */}
      <SpaceAvailabilityDialog
        isOpen={Boolean(availabilityModal)}
        mode={availabilityModal?.mode || 'disable'}
        space={availabilityModal?.space || null}
        knownDetail={availabilityModal?.knownDetail || null}
        onClose={() => setAvailabilityModal(null)}
        onCompleted={(updated, mode) => {
          setAvailabilityModal(null);
          showToast(
            mode === 'disable'
              ? `"${updated.title}" has been disabled`
              : `"${updated.title}" is live again`
          );
        }}
      />

      {/* Manage Checklist Dialog */}
      <ChecklistManagerDialog
        isOpen={isChecklistOpen}
        onClose={() => setIsChecklistOpen(false)}
        onToast={showToast}
      />

      {/* Mock-Only Add Parking Space Modal */}
      {canShowAddSpace && (
        <AddParkingSpotModal
          isOpen={isAddSpaceOpen}
          onClose={() => setIsAddSpaceOpen(false)}
          onSuccess={(newSpot) => {
            setIsAddSpaceOpen(false);
            queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
            showToast(`Parking space "${newSpot.title}" created successfully`);
          }}
        />
      )}
    </div>
  );
};
