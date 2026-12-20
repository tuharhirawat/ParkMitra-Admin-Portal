import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Car,
  Bike,
  Clock,
  SlidersHorizontal,
  X,
  Plus,
  ChevronRight,
  AlertTriangle,
  Calendar,
  Ban,
  CheckCircle2,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  XCircle,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import {
  Booking,
  AdminBookingListItem,
  AdminBookingDetail,
  AdminBookingSortBy,
  AdminBookingStatus,
  AdminBookingVehicleType,
  AdminBookingsQuery,
} from '../types';
import { isRealApi } from '../config/integration';
import {
  useAdminBookingsList,
  useAdminBooking,
  useAdminBookingFilterOptions,
} from '../hooks/useAdminBookings';
import {
  VALID_BOOKING_STATUSES,
  VALID_BOOKING_VEHICLE_TYPES,
  VALID_BOOKING_SORT_FIELDS,
  DEFAULT_BOOKING_SORT_BY,
  DEFAULT_BOOKING_SORT_ORDER,
  isValidBookingDateString,
  getInitialSortOrderForBookingField,
  getNextBookingSort,
  formatWallClockDate,
  formatWallClockTime,
  formatDurationMinutes,
  formatUtcToIst,
} from '../utils/bookings';
import { getErrorMessage } from '../services/apiClient';
import {
  BOOKING_STATUS_LIST,
  BookingStatus,
  RefundStatus,
  bookingStatusMeta,
  statusMeta,
} from '../constants/statuses';
import { formatINR } from '../utils/revenue';
import { RealCancelBookingDialog } from './RealCancelBookingDialog';
import { ConfirmDialog } from './ConfirmDialog';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { Avatar } from './common/Avatar';
import { StatusIndicator } from './common/StatusIndicator';
import { TableSkeleton, CardListSkeleton, DrawerSkeleton } from './common/Skeletons';

interface BookingsManagerProps {
  onOpenNewBooking: () => void;
  confirmedBooking?: { id: string; ts: number } | null;
  onConsumedConfirmedBooking?: () => void;
}

interface MobileFilterDraft {
  city: string;
  vehicleType: 'all' | AdminBookingVehicleType;
  dateFrom: string;
  dateTo: string;
}

const SORT_DROPDOWN_OPTIONS: { value: AdminBookingSortBy; label: string }[] = [
  { value: 'startTime', label: 'Date & time' },
  { value: 'createdAt', label: 'Booked on' },
  { value: 'driver', label: 'Driver' },
  { value: 'vehicle', label: 'Vehicle' },
  { value: 'space', label: 'Parking hub' },
  { value: 'owner', label: 'Host' },
  { value: 'city', label: 'City' },
  { value: 'slot', label: 'Slot' },
  { value: 'amount', label: 'Amount' },
  { value: 'status', label: 'Status' },
];

export const BookingsManager: React.FC<BookingsManagerProps> = ({
  onOpenNewBooking,
  confirmedBooking,
  onConsumedConfirmedBooking,
}) => {
  const realMode = isRealApi('bookings');
  const queryClient = useQueryClient();
  const {
    bookings: mockContextBookings,
    selectedBookingForDetail,
    setSelectedBookingForDetail,
    currentUser,
    cancelBooking,
    navigate,
  } = useAdmin();

  // Container width measurement via ResizeObserver (layout depends on content area width)
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1024);
  const filtersButtonRef = useRef<HTMLButtonElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);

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

  const isCompact = containerWidth < 768;
  const gridColsClass =
    containerWidth < 480
      ? 'grid-cols-1'
      : containerWidth < 900
      ? 'grid-cols-2'
      : 'grid-cols-4';

  // Read & validate initial URL query params on mount
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialStatus = useMemo((): 'all' | AdminBookingStatus => {
    const s = initialParams.get('status');
    if (s && (VALID_BOOKING_STATUSES as readonly string[]).includes(s)) {
      return s as AdminBookingStatus;
    }
    return 'all';
  }, [initialParams]);

  const initialCity = useMemo(() => {
    const c = initialParams.get('city')?.trim();
    return c && c.toLowerCase() !== 'all' ? c : 'all';
  }, [initialParams]);

  const initialVehicle = useMemo((): 'all' | AdminBookingVehicleType => {
    const v = initialParams.get('vehicleType');
    if (v && (VALID_BOOKING_VEHICLE_TYPES as readonly string[]).includes(v)) {
      return v as AdminBookingVehicleType;
    }
    return 'all';
  }, [initialParams]);

  const initialDateFrom = useMemo(() => {
    const d = initialParams.get('dateFrom');
    return isValidBookingDateString(d) ? d.trim() : '';
  }, [initialParams]);

  const initialDateTo = useMemo(() => {
    const d = initialParams.get('dateTo');
    return isValidBookingDateString(d) ? d.trim() : '';
  }, [initialParams]);

  const initialSortBy = useMemo((): AdminBookingSortBy => {
    const s = initialParams.get('sortBy');
    if (s && (VALID_BOOKING_SORT_FIELDS as readonly string[]).includes(s)) {
      return s as AdminBookingSortBy;
    }
    return DEFAULT_BOOKING_SORT_BY;
  }, [initialParams]);

  const initialSortOrder = useMemo((): 'asc' | 'desc' => {
    const o = initialParams.get('sortOrder');
    if (o === 'asc' || o === 'desc') return o;
    return DEFAULT_BOOKING_SORT_ORDER;
  }, [initialParams]);

  const initialPage = useMemo(() => {
    const p = parseInt(initialParams.get('page') || '1', 10);
    return isNaN(p) || p < 1 ? 1 : p;
  }, [initialParams]);

  // UI filter inputs (instant feedback)
  const [searchInput, setSearchInput] = useState<string>(initialParams.get('search') || '');
  const [cityFilter, setCityFilter] = useState<string>(initialCity);
  const [vehicleFilter, setVehicleFilter] = useState<'all' | AdminBookingVehicleType>(initialVehicle);
  const [dateFrom, setDateFrom] = useState<string>(initialDateFrom);
  const [dateTo, setDateTo] = useState<string>(initialDateTo);

  // Immediate query state (status tab, sort, page)
  const [statusFilter, setStatusFilter] = useState<'all' | AdminBookingStatus>(initialStatus);
  const [sortBy, setSortBy] = useState<AdminBookingSortBy>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(initialSortOrder);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  // Applied debounced filter state
  const [appliedFilters, setAppliedFilters] = useState<{
    search: string;
    city: string;
    vehicleType: 'all' | AdminBookingVehicleType;
    dateFrom: string;
    dateTo: string;
  }>({
    search: (initialParams.get('search') || '').trim(),
    city: initialCity,
    vehicleType: initialVehicle,
    dateFrom: initialDateFrom,
    dateTo: initialDateTo,
  });

  // Inline date validation
  const dateValidationError = Boolean(dateFrom && dateTo && dateFrom > dateTo);
  const appliedDateValidationError = Boolean(
    appliedFilters.dateFrom && appliedFilters.dateTo && appliedFilters.dateFrom > appliedFilters.dateTo
  );

  // Shared 400ms debounce for filter & search changes
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    if (dateValidationError) {
      return;
    }

    const timer = setTimeout(() => {
      setAppliedFilters({
        search: searchInput.trim(),
        city: cityFilter,
        vehicleType: vehicleFilter,
        dateFrom,
        dateTo,
      });
      setCurrentPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [searchInput, cityFilter, vehicleFilter, dateFrom, dateTo, dateValidationError]);

  // Mobile filter sheet draft state
  const [isMobileFilterSheetOpen, setIsMobileFilterSheetOpen] = useState(false);
  const [mobileDraft, setMobileDraft] = useState<MobileFilterDraft | null>(null);

  // Detail modal & real-mode cancel modal state
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastAction, setToastAction] = useState<{ label: string; onClick: () => void } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [realCancelTarget, setRealCancelTarget] = useState<
    AdminBookingListItem | AdminBookingDetail | null
  >(null);

  // Mock-mode cancel state
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelReasonError, setCancelReasonError] = useState<string | null>(null);
  const [showCancelPrompt, setShowCancelPrompt] = useState(false);
  const [showCancelConfirmDialog, setShowCancelConfirmDialog] = useState(false);

  // Open detail modal & show confirmation toast after real-mode booking creation
  useEffect(() => {
    if (!confirmedBooking) return;
    setSelectedBookingId(confirmedBooking.id);
    setToastAction(null);
    setToastMessage('Booking confirmed');
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setToastAction(null);
    }, 3500);
    onConsumedConfirmedBooking?.();
  }, [confirmedBooking, onConsumedConfirmedBooking]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync Overview -> Bookings detail jump in mock mode
  useEffect(() => {
    if (!realMode && selectedBookingForDetail?.id) {
      setSelectedBookingId(selectedBookingForDetail.id);
    }
  }, [realMode, selectedBookingForDetail]);

  // In mock mode, keep React Query list in sync if AdminContext bookings mutate (e.g. NewBookingModal)
  useEffect(() => {
    if (!realMode) {
      queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
    }
  }, [mockContextBookings, realMode, queryClient]);

  const activeQuery: AdminBookingsQuery = useMemo(() => {
    return {
      search: appliedFilters.search || undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      city: appliedFilters.city !== 'all' ? appliedFilters.city : undefined,
      vehicleType: appliedFilters.vehicleType !== 'all' ? appliedFilters.vehicleType : undefined,
      dateFrom: appliedFilters.dateFrom || undefined,
      dateTo: appliedFilters.dateTo || undefined,
      sortBy,
      sortOrder,
      page: currentPage,
    };
  }, [appliedFilters, statusFilter, sortBy, sortOrder, currentPage]);

  // Sync applied state + sort + status + page to URL via replaceState
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();

    if (appliedFilters.search) params.set('search', appliedFilters.search);
    if (statusFilter !== 'all') params.set('status', statusFilter);
    if (appliedFilters.city !== 'all') params.set('city', appliedFilters.city);
    if (appliedFilters.vehicleType !== 'all') params.set('vehicleType', appliedFilters.vehicleType);
    if (appliedFilters.dateFrom) params.set('dateFrom', appliedFilters.dateFrom);
    if (appliedFilters.dateTo) params.set('dateTo', appliedFilters.dateTo);
    if (sortBy !== DEFAULT_BOOKING_SORT_BY) params.set('sortBy', sortBy);
    if (sortOrder !== DEFAULT_BOOKING_SORT_ORDER) params.set('sortOrder', sortOrder);
    if (currentPage > 1) params.set('page', String(currentPage));

    const qs = params.toString();
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  }, [appliedFilters, statusFilter, sortBy, sortOrder, currentPage]);

  // TanStack Query hooks
  const {
    data: listResponse,
    isLoading: isListLoading,
    isFetching: isListFetching,
    error: listQueryError,
    refetch: refetchList,
  } = useAdminBookingsList(activeQuery, {
    enabled: !appliedDateValidationError,
    refetchInterval: isMobileFilterSheetOpen ? false : 60000,
  });

  const {
    data: bookingDetail,
    isLoading: isDetailLoading,
    error: detailQueryError,
    refetch: refetchDetail,
  } = useAdminBooking(selectedBookingId);

  const { data: filterOptions } = useAdminBookingFilterOptions();

  // Clamp page if server returns fewer pages
  useEffect(() => {
    if (listResponse && listResponse.totalPages > 0 && currentPage > listResponse.totalPages) {
      setCurrentPage(listResponse.totalPages);
    }
  }, [listResponse?.totalPages, currentPage]);

  // Mobile sheet helpers
  const openMobileSheet = () => {
    setMobileDraft({
      city: cityFilter,
      vehicleType: vehicleFilter,
      dateFrom,
      dateTo,
    });
    setIsMobileFilterSheetOpen(true);
  };

  const closeMobileSheet = () => {
    setMobileDraft(null);
    setIsMobileFilterSheetOpen(false);
    setTimeout(() => {
      filtersButtonRef.current?.focus();
    }, 0);
  };

  // Auto-close mobile sheet if container grows to inline filter width
  useEffect(() => {
    if (!isCompact && isMobileFilterSheetOpen) {
      closeMobileSheet();
    }
  }, [isCompact, isMobileFilterSheetOpen]);

  // Lock page scroll behind filter sheet
  useEffect(() => {
    if (isMobileFilterSheetOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isMobileFilterSheetOpen]);

  // Focus trap & Esc handler for mobile filter sheet
  useEffect(() => {
    if (!isMobileFilterSheetOpen) return;

    const focusTimer = setTimeout(() => {
      if (sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length > 0) {
          focusables[0].focus();
        }
      }
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMobileSheet();
        return;
      }

      if (e.key === 'Tab' && sheetRef.current) {
        const focusables = sheetRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileFilterSheetOpen]);

  const draftDateError = Boolean(
    mobileDraft?.dateFrom && mobileDraft?.dateTo && mobileDraft.dateFrom > mobileDraft.dateTo
  );

  const handleApplyMobileFilters = () => {
    if (!mobileDraft || draftDateError) return;

    setCityFilter(mobileDraft.city);
    setVehicleFilter(mobileDraft.vehicleType);
    setDateFrom(mobileDraft.dateFrom);
    setDateTo(mobileDraft.dateTo);

    setAppliedFilters({
      search: searchInput.trim(),
      city: mobileDraft.city,
      vehicleType: mobileDraft.vehicleType,
      dateFrom: mobileDraft.dateFrom,
      dateTo: mobileDraft.dateTo,
    });
    setCurrentPage(1);
    closeMobileSheet();
  };

  const resetAllFilters = () => {
    setSearchInput('');
    setCityFilter('all');
    setVehicleFilter('all');
    setDateFrom('');
    setDateTo('');
    setAppliedFilters({
      search: '',
      city: 'all',
      vehicleType: 'all',
      dateFrom: '',
      dateTo: '',
    });
    setCurrentPage(1);
  };

  const handleStatusTabChange = (nextStatus: 'all' | AdminBookingStatus) => {
    setStatusFilter(nextStatus);
    setCurrentPage(1);
  };

  const handleHeaderSort = (field: AdminBookingSortBy) => {
    const next = getNextBookingSort(sortBy, sortOrder, field);
    setSortBy(next.sortBy);
    setSortOrder(next.sortOrder);
    setCurrentPage(1);
  };

  const handleDropdownSortFieldChange = (field: AdminBookingSortBy) => {
    setSortBy(field);
    setSortOrder(getInitialSortOrderForBookingField(field));
    setCurrentPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setCurrentPage(1);
  };

  const showToast = (msg: string, action?: { label: string; onClick: () => void }) => {
    setToastMessage(msg);
    setToastAction(action ?? null);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(
      () => {
        setToastMessage(null);
        setToastAction(null);
      },
      action ? 8000 : 3500
    );
  };

  const closeDetailModal = () => {
    setSelectedBookingId(null);
    if (selectedBookingForDetail) {
      setSelectedBookingForDetail(null);
    }
  };

  const hasWriteRole =
    currentUser?.role === 'superadmin' ||
    currentUser?.role === 'operations' ||
    currentUser?.role === 'admin';

  // Cancel & new booking work in both real and mock modes
  const canCancelBooking = hasWriteRole;

  const findMockBookingForWrite = (id: string): Booking | null => {
    return mockContextBookings.find((b) => b.id === id) || null;
  };

  const handleStartCancel = (item: AdminBookingListItem | AdminBookingDetail) => {
    if (realMode) {
      setRealCancelTarget(item);
      return;
    }
    const mockBooking = findMockBookingForWrite(item.id);
    if (!mockBooking) return;
    setCancelTarget(mockBooking);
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
      await queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
      showToast(`Booking #${cancelTarget.id} has been cancelled.`);
      setShowCancelConfirmDialog(false);
      setCancelTarget(null);
      setCancelReason('');
      if (selectedBookingId === cancelTarget.id) {
        closeDetailModal();
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to cancel booking');
    }
  };

  // Helpers for rendering icons & badges
  const getVehicleIcon = (type: string) => {
    if (type === 'bike' || type === '2_wheeler') {
      return <Bike className="w-3.5 h-3.5 text-[var(--warn)] shrink-0" aria-hidden="true" />;
    }
    return <Car className="w-3.5 h-3.5 text-[var(--info)] shrink-0" aria-hidden="true" />;
  };

  const getVehicleLabel = (type: string) => {
    if (type === 'bike' || type === '2_wheeler') return 'Bike';
    return 'Car';
  };

  const getStatusBadge = (status: AdminBookingStatus) => {
    const meta = statusMeta(bookingStatusMeta, status);
    return <StatusIndicator label={meta.label} tone={meta.tone} />;
  };

  const renderSortIndicator = (field: AdminBookingSortBy) => {
    if (sortBy !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-40 shrink-0" aria-hidden="true" />;
    }
    return sortOrder === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[var(--text)] shrink-0" aria-hidden="true" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[var(--text)] shrink-0" aria-hidden="true" />
    );
  };

  const getHeaderAriaSort = (fields: AdminBookingSortBy[]): 'ascending' | 'descending' | 'none' => {
    if (!fields.includes(sortBy)) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  // Derived response data
  const bookingsList: AdminBookingListItem[] = listResponse?.data || [];
  const totalCount = listResponse?.total || 0;
  const totalPages = listResponse?.totalPages || 1;
  const counts = listResponse?.counts || {
    all: 0,
    upcoming: 0,
    active: 0,
    completed: 0,
    cancelled: 0,
    refunded: 0,
  };
  const limit = listResponse?.limit || 20;
  const showingStart = totalCount === 0 ? 0 : (currentPage - 1) * limit + 1;
  const showingEnd = Math.min(currentPage * limit, totalCount);

  const isInitialSkeleton = isListLoading && !listResponse;

  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      appliedFilters.search ||
      cityFilter !== 'all' ||
      vehicleFilter !== 'all' ||
      dateFrom ||
      dateTo
  );

  const activeFilterChipsCount =
    (cityFilter !== 'all' ? 1 : 0) +
    (vehicleFilter !== 'all' ? 1 : 0) +
    (dateFrom || dateTo ? 1 : 0);

  const cityOptions = filterOptions?.cities || [];

  const listErrorStatus = (listQueryError as any)?.response?.status;
  const listErrorMessage = listQueryError ? getErrorMessage(listQueryError) : null;

  // Pagination page list helper (windowed if many pages)
  const visiblePageNumbers = useMemo(() => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }
    const pages: (number | 'ellipsis-left' | 'ellipsis-right')[] = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push('ellipsis-left');
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages - 1) pages.push('ellipsis-right');
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  return (
    <div ref={containerRef} className="space-y-4 w-full min-w-0">
      {/* Primary Semantic Page Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="type-page-title text-[var(--text)]">
              User Bookings
            </h1>
            {!realMode && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wider liquid-glass-subtle text-[var(--text-muted)] border">
                Demo data
              </span>
            )}
          </div>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-0.5">
            Live vehicle stays, scheduled reservations, and booking activity
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewBooking}
          className="pm-btn-primary-pill touch-manipulation self-start sm:self-auto"
        >
          <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>New Booking</span>
        </button>
      </div>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 z-50 flex flex-wrap items-center gap-3 pm-popover text-[var(--text)] px-4 py-3 animate-in slide-in-from-top-2 duration-200 text-sm max-w-md"
        >
          <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0" aria-hidden="true" />
          <span className="flex-1 min-w-0">{toastMessage}</span>
          {toastAction && (
            <button
              type="button"
              onClick={() => {
                const action = toastAction;
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                setToastMessage(null);
                setToastAction(null);
                action.onClick();
              }}
              className="text-xs font-semibold underline underline-offset-4 text-[var(--text)] hover:opacity-80 shrink-0 cursor-pointer"
            >
              {toastAction.label}
            </button>
          )}
        </div>
      )}

      {/* Search, Filter Grid, Sort Controls, Status Tabs & Count Row */}
      <div className="p-5 sm:p-6 pm-card-solid space-y-4 w-full min-w-0">
        {/* Search Input */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[var(--text-subtle)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by booking ref, driver, phone, vehicle, host or parking hub"
              aria-label="Search bookings"
              className="pm-input pl-10 pr-10"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput('')}
                aria-label="Clear search input"
                className="absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] hover:text-[var(--text)] min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {isCompact && (
            <button
              ref={filtersButtonRef}
              type="button"
              onClick={openMobileSheet}
              className="pm-btn-secondary-pill w-full sm:w-auto touch-manipulation shrink-0"
              aria-label="Open filter options"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
              <span>Filters</span>
              {activeFilterChipsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--ink)] text-[var(--on-ink)]">
                  {activeFilterChipsCount}
                </span>
              )}
            </button>
          )}
        </div>

        {/* Inline Responsive Filter Grid (>= 768px content width) */}
        {!isCompact && (
          <div className={`grid ${gridColsClass} gap-3 items-start w-full min-w-0`}>
            {/* City */}
            <div className="w-full min-w-0 flex flex-col">
              <label
                htmlFor="bookings-filter-city"
                className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block"
              >
                City
              </label>
              <select
                id="bookings-filter-city"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                aria-label="Filter by City"
                className="pm-select text-base sm:text-xs"
              >
                <option value="all">All Cities</option>
                {cityOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            {/* Vehicle */}
            <div className="w-full min-w-0 flex flex-col">
              <label
                htmlFor="bookings-filter-vehicle"
                className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block"
              >
                Vehicle
              </label>
              <select
                id="bookings-filter-vehicle"
                value={vehicleFilter}
                onChange={(e) => setVehicleFilter(e.target.value as 'all' | AdminBookingVehicleType)}
                aria-label="Filter by Vehicle"
                className="pm-select text-base sm:text-xs"
              >
                <option value="all">All Vehicles</option>
                <option value="car">Car</option>
                <option value="bike">Bike</option>
              </select>
            </div>

            {/* From date */}
            <div className="w-full min-w-0 flex flex-col">
              <label
                htmlFor="bookings-filter-from"
                className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block"
              >
                From
              </label>
              <input
                id="bookings-filter-from"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="From date"
                className="pm-input text-base sm:text-xs"
              />
            </div>

            {/* To date */}
            <div className="w-full min-w-0 flex flex-col">
              <label
                htmlFor="bookings-filter-to"
                className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block"
              >
                To
              </label>
              <input
                id="bookings-filter-to"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="To date"
                className="pm-input text-base sm:text-xs"
              />
            </div>
          </div>
        )}

        {/* Inline date validation error */}
        {dateValidationError && (
          <p role="alert" className="pm-field-error">
            &apos;From&apos; date must be on or before &apos;To&apos; date.
          </p>
        )}

        {/* Segmented Status Tabs (horizontally scrollable) */}
        <div
          role="tablist"
          aria-label="Booking status filter"
          className="pm-tabs-track no-scrollbar snap-x max-w-full"
        >
          {[
            { id: 'all' as const, label: 'All Bookings', count: counts.all },
            ...BOOKING_STATUS_LIST.map((status) => ({
              id: status,
              label: bookingStatusMeta[status].label,
              count: counts[status] ?? 0,
            })),
          ].map((tab) => {
            const isActive = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => handleStatusTabChange(tab.id)}
                className={`pm-tab snap-start touch-manipulation ${
                  isActive ? 'pm-tab--active' : ''
                }`}
              >
                <span>{tab.label}</span>
                <span className="pm-tab-count">
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Count, Refresh, Clear filters, and Universal "Sort by" Dropdown + Direction */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--hairline)] text-xs w-full min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[var(--text-muted)] font-medium">
              Showing{' '}
              <strong className="text-[var(--text)] tabular-nums">
                {showingStart}–{showingEnd}
              </strong>{' '}
              of <span className="tabular-nums font-semibold text-[var(--text)]">{totalCount}</span> bookings
            </span>

            {isListFetching && !isInitialSkeleton && (
              <span
                className="inline-block w-3.5 h-3.5 border-2 border-[var(--ink)] border-t-transparent rounded-full animate-spin"
                aria-hidden="true"
                title="Updating bookings..."
              />
            )}

            <button
              type="button"
              onClick={() => refetchList()}
              disabled={isListFetching}
              aria-label="Refresh bookings"
              title="Refresh bookings"
              className="pm-btn-ghost-pill !min-w-[44px] !px-0"
            >
              <RotateCcw
                className={`w-4 h-4 ${isListFetching ? 'animate-spin text-[var(--ink)]' : ''}`}
                aria-hidden="true"
              />
            </button>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="pm-btn-ghost-pill hover:!text-[var(--bad)]"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Clear filters</span>
              </button>
            )}
          </div>

          {/* Sort by dropdown + asc/desc toggle visible on ALL screen sizes */}
          <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
            <label
              htmlFor="bookings-sort-by"
              className="text-xs text-[var(--text-subtle)] font-medium whitespace-nowrap"
            >
              Sort by
            </label>
            <select
              id="bookings-sort-by"
              value={sortBy}
              onChange={(e) => handleDropdownSortFieldChange(e.target.value as AdminBookingSortBy)}
              aria-label="Sort bookings by"
              className="pm-select flex-1 sm:flex-none sm:w-44 text-base sm:text-xs"
            >
              {SORT_DROPDOWN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleToggleSortOrder}
              aria-label={`Toggle sort order (currently ${sortOrder === 'asc' ? 'ascending' : 'descending'})`}
              title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              className="pm-btn-secondary-pill !w-[44px] !px-0 shrink-0"
            >
              {sortOrder === 'asc' ? (
                <ArrowUp className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ArrowDown className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Error State (when no cached list data) */}
      {listErrorMessage && !listResponse && (
        <ErrorState
          error={listQueryError}
          title={listErrorStatus === 403 ? 'Access Denied' : 'Unable to Load Bookings'}
          message={listErrorMessage}
          onRetry={listErrorStatus === 403 ? undefined : () => refetchList()}
        />
      )}

      {/* Results Area: Compact Cards (< 768px content width) vs Table (>= 768px content width) */}
      {(!listErrorMessage || listResponse) && (
        <>
          {isCompact ? (
            /* 1. Stacked Cards (< 768px content width) */
            <div
              className={`space-y-3 w-full min-w-0 ${
                isListFetching && !isInitialSkeleton ? 'opacity-60 transition-opacity' : ''
              }`}
              aria-busy={isListFetching}
            >
              {isInitialSkeleton ? (
                <CardListSkeleton count={4} />
              ) : bookingsList.length === 0 ? (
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
                bookingsList.map((b) => {
                  const isUpcomingOrActive =
                    b.status === BookingStatus.upcoming || b.status === BookingStatus.active;
                  const canShowCancel = canCancelBooking && isUpcomingOrActive;
                  const displayRef = b.bookingReference || b.id;
                  const hasPendingRefund =
                    b.status === BookingStatus.cancelled &&
                    b.refundStatus === RefundStatus.pending &&
                    b.refundAmount != null;

                  return (
                    <div
                      key={b.id}
                      className={`p-5 pm-card-solid space-y-3 w-full min-w-0 ${
                        b.status === BookingStatus.active ? 'pm-card-action' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[var(--text)]">
                              {displayRef}
                            </span>
                            <span className="font-mono text-xs font-semibold text-[var(--text)] px-2 py-0.5 rounded-full bg-[var(--input)] border border-[var(--hairline)] inline-flex items-center gap-1.5 whitespace-nowrap">
                              {getVehicleIcon(b.vehicleType)}
                              <span>{b.vehicleNumber || '-'}</span>
                            </span>
                            {b.isCreatedByAdmin && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--input)] text-[var(--text-muted)] border border-[var(--hairline)] whitespace-nowrap">
                                Admin booking
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-2 min-w-0">
                            <Avatar id={b.driverName || b.id} name={b.driverName} size="sm" />
                            <p className="type-body font-semibold text-[var(--text)] truncate">
                              {b.driverName} · <span className="font-mono font-normal text-[var(--text-muted)]">{b.driverMobile || '-'}</span>
                            </p>
                          </div>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {getStatusBadge(b.status)}
                          {hasPendingRefund && (
                            <span className="text-[11px] font-medium text-[var(--warn)] tabular-nums whitespace-nowrap">
                              Refund pending {formatINR(b.refundAmount!)}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs py-2.5 border-y border-[var(--hairline)] text-[var(--text-muted)]">
                        <div className="min-w-0">
                          <span className="text-[var(--text-muted)] block text-[11px]">Parking Hub &amp; Slot</span>
                          <span className="font-semibold text-[var(--text)] truncate block">{b.spaceTitle}</span>
                          <span className="text-[11px] text-[var(--text-muted)] block truncate">
                            {b.city} · Host: {b.ownerName}
                          </span>
                          <span className="font-mono text-[11px] text-[var(--text)] font-medium block">
                            {b.slotLabel ? `Slot ${b.slotLabel}` : '-'}
                          </span>
                        </div>
                        <div className="text-right min-w-0">
                          <span className="text-[var(--text-muted)] block text-[11px]">Total Amount</span>
                          <span className="font-bold text-sm text-[var(--text)] tabular-nums block">
                            {formatINR(b.totalAmount)}
                          </span>
                          <span className="text-[11px] text-[var(--text)] tabular-nums block mt-1">
                            {formatWallClockDate(b.bookingDate)}
                          </span>
                          <span className="text-[11px] text-[var(--text-muted)] tabular-nums block">
                            {formatWallClockTime(b.startTime)} – {formatWallClockTime(b.endTime)} (
                            {formatDurationMinutes(b.durationMinutes, b.startTime, b.endTime)})
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                        <span className="text-[11px] text-[var(--text-muted)] tabular-nums">
                          Booked on {formatUtcToIst(b.createdAt)}
                        </span>

                        <div className="flex items-center gap-2 ml-auto">
                          {canShowCancel && (
                            <button
                              type="button"
                              onClick={() => handleStartCancel(b)}
                              className="pm-btn-destructive-pill"
                            >
                              <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Cancel</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedBookingId(b.id)}
                            className="pm-btn-secondary-pill touch-manipulation"
                          >
                            <span>View</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* 2. Desktop / Tablet High-Density Table (>= 768px content width) */
            <div className="pm-table-card w-full min-w-0">
              {isInitialSkeleton ? (
                <TableSkeleton rows={5} cols={7} />
              ) : (
                <div className="overflow-x-auto w-full max-w-full">
                  <table
                    className={`pm-table min-w-[780px] ${
                      isListFetching && !isInitialSkeleton ? 'opacity-60 transition-opacity' : ''
                    }`}
                    aria-busy={isListFetching}
                  >
                    <caption className="sr-only">Customer bookings and parking sessions</caption>
                    <thead>
                      <tr className="sticky top-0 z-20">
                        {/* Col 1: Sticky Booking ID -> createdAt */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['createdAt'])}
                          className="py-1.5 pl-3.5 pr-2.5 sticky left-0 z-30 bg-[var(--card-solid)] shadow-[1px_0_0_0_var(--hairline)] whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => handleHeaderSort('createdAt')}
                            className="min-h-[44px] inline-flex items-center gap-1 font-medium hover:text-[var(--text)] transition-colors cursor-pointer"
                          >
                            <span>Booking ID</span>
                            {renderSortIndicator('createdAt')}
                          </button>
                        </th>

                        {/* Col 2: Vehicle & Driver -> Vehicle / Driver sub-buttons */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['vehicle', 'driver'])}
                          className="py-1.5 px-2.5 whitespace-nowrap"
                        >
                          <div className="flex items-center gap-0.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleHeaderSort('vehicle')}
                              className={`min-h-[44px] px-0.5 rounded inline-flex items-center gap-0.5 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ${
                                sortBy === 'vehicle' ? 'text-[var(--text)]' : ''
                              }`}
                            >
                              <span>Vehicle</span>
                              {renderSortIndicator('vehicle')}
                            </button>
                            <span aria-hidden="true" className="text-[var(--border-strong)]">/</span>
                            <button
                              type="button"
                              onClick={() => handleHeaderSort('driver')}
                              className={`min-h-[44px] px-0.5 rounded inline-flex items-center gap-0.5 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ${
                                sortBy === 'driver' ? 'text-[var(--text)]' : ''
                              }`}
                            >
                              <span>Driver</span>
                              {renderSortIndicator('driver')}
                            </button>
                          </div>
                        </th>

                        {/* Col 3: Parking Hub & Slot -> Hub / Host / Slot sub-buttons */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['space', 'owner', 'slot'])}
                          className="py-1.5 px-2.5 whitespace-nowrap"
                        >
                          <div className="flex items-center gap-0.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => handleHeaderSort('space')}
                              className={`min-h-[44px] px-0.5 rounded inline-flex items-center gap-0.5 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ${
                                sortBy === 'space' ? 'text-[var(--text)]' : ''
                              }`}
                            >
                              <span>Hub</span>
                              {renderSortIndicator('space')}
                            </button>
                            <span aria-hidden="true" className="text-[var(--border-strong)]">/</span>
                            <button
                              type="button"
                              onClick={() => handleHeaderSort('owner')}
                              className={`min-h-[44px] px-0.5 rounded inline-flex items-center gap-0.5 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ${
                                sortBy === 'owner' ? 'text-[var(--text)]' : ''
                              }`}
                            >
                              <span>Host</span>
                              {renderSortIndicator('owner')}
                            </button>
                            <span aria-hidden="true" className="text-[var(--border-strong)]">/</span>
                            <button
                              type="button"
                              onClick={() => handleHeaderSort('slot')}
                              className={`min-h-[44px] px-0.5 rounded inline-flex items-center gap-0.5 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ${
                                sortBy === 'slot' ? 'text-[var(--text)]' : ''
                              }`}
                            >
                              <span>Slot</span>
                              {renderSortIndicator('slot')}
                            </button>
                          </div>
                        </th>

                        {/* Col 4: Time Window -> startTime */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['startTime'])}
                          className="py-1.5 px-2.5 whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => handleHeaderSort('startTime')}
                            className="min-h-[44px] inline-flex items-center gap-1 font-medium hover:text-[var(--text)] transition-colors cursor-pointer"
                          >
                            <span>Time Window</span>
                            {renderSortIndicator('startTime')}
                          </button>
                        </th>

                        {/* Col 5: Amount -> amount */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['amount'])}
                          className="py-1.5 px-2.5 text-right whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => handleHeaderSort('amount')}
                            className="min-h-[44px] inline-flex items-center justify-end gap-1 font-medium hover:text-[var(--text)] transition-colors cursor-pointer ml-auto"
                          >
                            <span>Amount</span>
                            {renderSortIndicator('amount')}
                          </button>
                        </th>

                        {/* Col 6: Status -> status */}
                        <th
                          scope="col"
                          aria-sort={getHeaderAriaSort(['status'])}
                          className="py-1.5 px-2.5 whitespace-nowrap"
                        >
                          <button
                            type="button"
                            onClick={() => handleHeaderSort('status')}
                            className="min-h-[44px] inline-flex items-center gap-1 font-medium hover:text-[var(--text)] transition-colors cursor-pointer"
                          >
                            <span>Status</span>
                            {renderSortIndicator('status')}
                          </button>
                        </th>

                        {/* Col 7: Actions */}
                        <th scope="col" className="py-1.5 pl-2.5 pr-3.5 text-right whitespace-nowrap">
                          Actions
                        </th>
                      </tr>
                    </thead>

                    <tbody className="divide-y divide-[var(--border)]">
                      {bookingsList.length === 0 ? (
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
                        bookingsList.map((b) => {
                          const isUpcomingOrActive =
                            b.status === BookingStatus.upcoming || b.status === BookingStatus.active;
                          const canShowCancel = canCancelBooking && isUpcomingOrActive;
                          const displayRef = b.bookingReference || b.id;
                          const hasPendingRefund =
                            b.status === BookingStatus.cancelled &&
                            b.refundStatus === RefundStatus.pending &&
                            b.refundAmount != null;

                          return (
                            <tr
                              key={b.id}
                              className={`transition-colors group ${
                                b.status === BookingStatus.active ? 'pm-row-action' : ''
                              }`}
                            >
                              {/* Sticky First Column: Booking ID + IST CreatedAt */}
                              <td className="py-3.5 pl-3.5 pr-2.5 pm-sticky-col whitespace-nowrap">
                                <div className="font-mono font-bold text-[var(--text)]">
                                  {displayRef}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5 tabular-nums">
                                  {formatUtcToIst(b.createdAt)}
                                </div>
                                {b.isCreatedByAdmin && (
                                  <span className="mt-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-[var(--input)] text-[var(--text-muted)] border border-[var(--hairline)]">
                                    Admin booking
                                  </span>
                                )}
                              </td>

                              {/* Vehicle & Driver */}
                              <td className="py-3.5 px-2.5">
                                <div className="flex items-center gap-1.5">
                                  <span className="font-mono text-xs font-bold text-[var(--text)] bg-[var(--input)] px-2 py-0.5 rounded-lg border border-[var(--hairline)] whitespace-nowrap">
                                    {b.vehicleNumber || '-'}
                                  </span>
                                  {getVehicleIcon(b.vehicleType)}
                                  <span className="text-[11px] text-[var(--text-muted)]">
                                    {getVehicleLabel(b.vehicleType)}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 mt-1.5 min-w-0 max-w-[180px]">
                                  <Avatar id={b.driverName || b.id} name={b.driverName} size="sm" />
                                  <div className="text-[11px] text-[var(--text-muted)] truncate">
                                    <span className="font-medium text-[var(--text)]">{b.driverName}</span>
                                    {' · '}
                                    <span className="font-mono">{b.driverMobile || '-'}</span>
                                  </div>
                                </div>
                              </td>

                              {/* Parking Hub, Host & Slot */}
                              <td className="py-3.5 px-2.5">
                                <div
                                  className="type-body font-semibold text-[var(--text)] truncate max-w-[165px]"
                                  title={b.spaceTitle}
                                >
                                  {b.spaceTitle}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1 mt-0.5 flex-wrap">
                                  <span>{b.city}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>{b.ownerName}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono font-medium text-[var(--text)]">
                                    {b.slotLabel ? `Slot ${b.slotLabel}` : '-'}
                                  </span>
                                </div>
                              </td>

                              {/* Wall-clock Time Window */}
                              <td className="py-3.5 px-2.5 tabular-nums whitespace-nowrap">
                                <div className="text-[var(--text)] font-medium">
                                  {formatWallClockDate(b.bookingDate)} · {formatWallClockTime(b.startTime)} –{' '}
                                  {formatWallClockTime(b.endTime)}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                  Duration: {formatDurationMinutes(b.durationMinutes, b.startTime, b.endTime)}
                                </div>
                              </td>

                              {/* Amount */}
                              <td className="py-3.5 px-2.5 text-right tabular-nums whitespace-nowrap">
                                <div className="font-bold text-[var(--text)] text-sm">
                                  {formatINR(b.totalAmount)}
                                </div>
                              </td>

                              {/* Status */}
                              <td className="py-3.5 px-2.5 whitespace-nowrap">
                                <div className="flex flex-col items-start gap-1">
                                  {getStatusBadge(b.status)}
                                  {hasPendingRefund && (
                                    <span className="text-[11px] font-medium text-[var(--warn)] tabular-nums">
                                      Refund pending {formatINR(b.refundAmount!)}
                                    </span>
                                  )}
                                </div>
                              </td>

                              {/* Actions */}
                              <td className="py-3.5 pl-2.5 pr-3.5 text-right whitespace-nowrap">
                                <div className="flex items-center justify-end gap-1.5">
                                  {canShowCancel && (
                                    <button
                                      type="button"
                                      onClick={() => handleStartCancel(b)}
                                      className="pm-btn-destructive-pill"
                                      title="Cancel reservation"
                                    >
                                      <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                                      <span>Cancel</span>
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setSelectedBookingId(b.id)}
                                    aria-label={`View booking ${displayRef}`}
                                    className="pm-btn-secondary-pill"
                                  >
                                    <span>View</span>
                                    <ChevronRight className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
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
              )}
            </div>
          )}

          {/* Pagination */}
          {!isInitialSkeleton && totalCount > 0 && (
            <div className="p-3.5 pm-card-solid flex items-center justify-between gap-2 text-xs w-full min-w-0">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="pm-btn-secondary-pill touch-manipulation shrink-0"
                aria-label="Go to previous page"
              >
                Previous
              </button>

              <span className="text-[var(--text-muted)] font-medium text-center text-xs truncate px-1">
                Page <strong className="text-[var(--text)] tabular-nums">{currentPage}</strong> of{' '}
                <strong className="text-[var(--text)] tabular-nums">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-1.5 shrink-0">
                {containerWidth >= 480 && totalPages > 1 && (
                  <div className="flex items-center gap-1 mr-1">
                    {visiblePageNumbers.map((pg) =>
                      typeof pg === 'number' ? (
                        <button
                          key={pg}
                          type="button"
                          onClick={() => setCurrentPage(pg)}
                          className={`min-h-[44px] min-w-[44px] rounded-full text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center tabular-nums touch-manipulation ${
                            pg === currentPage
                              ? 'bg-[var(--ink)] text-[var(--on-ink)] border-[var(--ink)] font-bold'
                              : 'bg-[var(--card-solid)] border-[var(--hairline)] text-[var(--text)] hover:border-[var(--border-strong)]'
                          }`}
                          aria-label={`Page ${pg}`}
                          aria-current={pg === currentPage ? 'page' : undefined}
                        >
                          {pg}
                        </button>
                      ) : (
                        <span key={pg} className="px-1.5 text-[var(--text-subtle)] select-none">
                          …
                        </span>
                      )
                    )}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage >= totalPages}
                  className="pm-btn-secondary-pill touch-manipulation shrink-0"
                  aria-label="Go to next page"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mobile Draft Filter Sheet */}
      {isMobileFilterSheetOpen && mobileDraft && (() => {
        const sheet = (
          <div
            className="fixed inset-0 z-50 pm-overlay flex items-end sm:items-center justify-center p-2 sm:p-4 transition-opacity"
            onClick={closeMobileSheet}
            aria-hidden="true"
          >
            <div
              ref={sheetRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="bookings-filter-dialog-title"
              onClick={(e) => e.stopPropagation()}
              className="pm-dialog w-full max-w-[calc(100vw-1rem)] sm:w-[min(calc(100vw-2rem),520px)] sm:max-w-[520px] rounded-t-3xl sm:rounded-3xl max-h-[90dvh] sm:max-h-[85dvh] flex flex-col overflow-hidden focus:outline-none"
            >
            {/* Sticky Header */}
            <div className="h-14 px-4 sm:px-5 border-b border-[var(--hairline)] flex items-center justify-between shrink-0 sticky top-0 z-10">
              <h2
                id="bookings-filter-dialog-title"
                className="text-sm font-bold text-[var(--text)] flex items-center gap-2"
              >
                <SlidersHorizontal className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
                <span>Filter Bookings</span>
                {activeFilterChipsCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--ink)] text-[var(--on-ink)]">
                    {activeFilterChipsCount}
                  </span>
                )}
              </h2>
              <button
                type="button"
                onClick={closeMobileSheet}
                className="pm-btn-ghost-pill !min-w-[44px] !px-0"
                aria-label="Close filters sheet"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-4 text-xs">
              <div>
                <label
                  htmlFor="mobile-booking-filter-city"
                  className="text-xs font-medium text-[var(--text)] block mb-1.5"
                >
                  City
                </label>
                <select
                  id="mobile-booking-filter-city"
                  value={mobileDraft.city}
                  onChange={(e) => setMobileDraft({ ...mobileDraft, city: e.target.value })}
                  className="pm-select text-base sm:text-xs font-medium"
                >
                  <option value="all">All Cities</option>
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="mobile-booking-filter-vehicle"
                  className="text-xs font-medium text-[var(--text)] block mb-1.5"
                >
                  Vehicle
                </label>
                <select
                  id="mobile-booking-filter-vehicle"
                  value={mobileDraft.vehicleType}
                  onChange={(e) =>
                    setMobileDraft({
                      ...mobileDraft,
                      vehicleType: e.target.value as 'all' | AdminBookingVehicleType,
                    })
                  }
                  className="pm-select text-base sm:text-xs font-medium"
                >
                  <option value="all">All Vehicles</option>
                  <option value="car">Car</option>
                  <option value="bike">Bike</option>
                </select>
              </div>

              <div>
                <span className="text-xs font-medium text-[var(--text)] block mb-1.5">
                  Booking Date Range (From – To)
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mobile-booking-filter-from" className="sr-only">
                      From date
                    </label>
                    <input
                      id="mobile-booking-filter-from"
                      type="date"
                      value={mobileDraft.dateFrom}
                      onChange={(e) => setMobileDraft({ ...mobileDraft, dateFrom: e.target.value })}
                      className="pm-input text-base sm:text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="mobile-booking-filter-to" className="sr-only">
                      To date
                    </label>
                    <input
                      id="mobile-booking-filter-to"
                      type="date"
                      value={mobileDraft.dateTo}
                      onChange={(e) => setMobileDraft({ ...mobileDraft, dateTo: e.target.value })}
                      className="pm-input text-base sm:text-xs"
                    />
                  </div>
                </div>
                {draftDateError && (
                  <p className="pm-field-error mt-1.5">
                    &apos;From&apos; date must be on or before &apos;To&apos; date.
                  </p>
                )}
              </div>
            </div>

            {/* Sticky Footer */}
            <div
              className="px-4 sm:px-5 pt-3 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0 flex items-center gap-3 sticky bottom-0"
              style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
            >
              <button
                type="button"
                onClick={() => {
                  resetAllFilters();
                  closeMobileSheet();
                }}
                className="pm-btn-secondary-pill flex-1"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={handleApplyMobileFilters}
                disabled={draftDateError}
                className="pm-btn-primary flex-1"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(sheet, document.body) : sheet;
      })()}

      {/* Booking Detail Modal (GET /admin/bookings/{id}) */}
      {selectedBookingId && (() => {
        const detailModal = (
          <div
            className="fixed inset-0 z-50 pm-overlay flex items-center justify-center p-4 sm:p-6"
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="booking-detail-title"
              className="pm-dialog rounded-3xl max-w-xl w-full max-h-[min(90vh,calc(100dvh-2rem))] sm:max-h-[min(90vh,calc(100dvh-3rem))] flex flex-col overflow-hidden"
            >
            {/* Modal Header */}
            <div className="px-5 py-4 border-b border-[var(--hairline)] flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 id="booking-detail-title" className="text-sm font-bold text-[var(--text)] truncate font-mono">
                    Booking #{bookingDetail?.bookingReference || bookingDetail?.id || selectedBookingId}
                  </h2>
                  {bookingDetail && getStatusBadge(bookingDetail.status)}
                </div>
                {bookingDetail && (
                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5 truncate font-mono">
                    Booked on {formatUtcToIst(bookingDetail.createdAt)}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                className="pm-btn-ghost-pill !min-w-[44px] !px-0 shrink-0"
                aria-label="Close booking details"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-5 space-y-4 overflow-y-auto text-xs flex-1 overscroll-contain">
              {isDetailLoading && !bookingDetail ? (
                <DrawerSkeleton />
              ) : detailQueryError && !bookingDetail ? (
                <ErrorState
                  error={detailQueryError}
                  title="Unable to Load Booking"
                  message={getErrorMessage(detailQueryError)}
                  onRetry={() => refetchDetail()}
                />
              ) : bookingDetail ? (
                <>
                  {/* Admin-created booking notice */}
                  {bookingDetail.isCreatedByAdmin && (
                    <div className="pm-inner p-3 text-xs text-[var(--text)] flex items-center justify-between gap-2">
                      <span className="font-medium">Booked by admin on behalf of the customer</span>
                      {bookingDetail.createdByAdminName && (
                        <span className="text-[11px] text-[var(--text-muted)] font-mono">
                          {bookingDetail.createdByAdminName}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Customer & Vehicle */}
                  <div className="pm-inner p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Avatar id={bookingDetail.driverName || bookingDetail.id} name={bookingDetail.driverName} size="sm" />
                        <span className="font-semibold text-[var(--text)]">Customer &amp; Vehicle</span>
                      </div>
                      <span className="font-mono text-xs font-bold text-[var(--text)] bg-[var(--card-solid)] px-2 py-0.5 rounded border border-[var(--hairline)] inline-flex items-center gap-1.5">
                        {getVehicleIcon(bookingDetail.vehicleType)}
                        <span>{bookingDetail.vehicleNumber || '-'}</span>
                      </span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--text-muted)]">
                      <div>
                        <span className="text-[var(--text-subtle)]">Driver:</span>{' '}
                        <span className="text-[var(--text)] font-medium">{bookingDetail.driverName}</span>
                      </div>
                      <div>
                        <span className="text-[var(--text-subtle)]">Vehicle Type:</span>{' '}
                        <span className="text-[var(--text)] font-medium">
                          {getVehicleLabel(bookingDetail.vehicleType)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[var(--text-subtle)]">Mobile:</span>{' '}
                        <span className="font-mono text-[var(--text)]">
                          {bookingDetail.driverMobile || '-'}
                        </span>
                      </div>
                      <div className="truncate">
                        <span className="text-[var(--text-subtle)]">Email:</span>{' '}
                        <span className="font-mono text-[var(--text)]">
                          {bookingDetail.driverEmail || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Parking Space & Host */}
                  <div className="pm-inner p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[var(--text)]">Parking Space &amp; Host</span>
                      <span className="font-mono font-bold text-[var(--text)] text-xs px-2 py-0.5 bg-[var(--card-solid)] border border-[var(--hairline)] rounded">
                        {bookingDetail.slotLabel ? `Slot ${bookingDetail.slotLabel}` : '-'}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text)] font-semibold">{bookingDetail.spaceTitle}</p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {bookingDetail.spaceAddress || '-'} · {bookingDetail.city}
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--hairline)]">
                      <div className="flex items-center gap-2">
                        <Avatar id={bookingDetail.ownerName || bookingDetail.id} name={bookingDetail.ownerName} size="sm" />
                        <div>
                          <span className="text-[var(--text-subtle)]">Host:</span>{' '}
                          <span className="text-[var(--text)] font-medium">{bookingDetail.ownerName}</span>
                        </div>
                      </div>
                      <div className="flex items-center">
                        <span className="text-[var(--text-subtle)] mr-1">Host Mobile:</span>
                        <span className="font-mono text-[var(--text)]">
                          {bookingDetail.ownerMobile || '-'}
                        </span>
                      </div>
                      <div className="sm:col-span-2 truncate">
                        <span className="text-[var(--text-subtle)]">Host Email:</span>{' '}
                        <span className="font-mono text-[var(--text)]">
                          {bookingDetail.ownerEmail || '-'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Scheduled Time Window (wall-clock) */}
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div className="pm-inner p-3">
                      <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">
                        Date
                      </span>
                      <p className="font-mono font-medium text-[var(--text)] mt-0.5 text-[11px]">
                        {formatWallClockDate(bookingDetail.bookingDate)}
                      </p>
                    </div>
                    <div className="pm-inner p-3">
                      <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">
                        Window
                      </span>
                      <p className="font-mono font-medium text-[var(--text)] mt-0.5 text-[11px]">
                        {formatWallClockTime(bookingDetail.startTime)} –{' '}
                        {formatWallClockTime(bookingDetail.endTime)}
                      </p>
                    </div>
                    <div className="pm-inner p-3">
                      <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">
                        Duration
                      </span>
                      <p className="font-mono font-medium text-[var(--text)] mt-0.5 text-[11px]">
                        {formatDurationMinutes(
                          bookingDetail.durationMinutes,
                          bookingDetail.startTime,
                          bookingDetail.endTime
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Cancellation details (shown when cancelledAt is present) */}
                  {(bookingDetail.status === BookingStatus.cancelled ||
                    bookingDetail.status === BookingStatus.refunded) &&
                    bookingDetail.cancelledAt && (
                      <div className="pm-alert-bad p-3.5 flex-col items-stretch space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold">
                          <span>Cancelled on {formatUtcToIst(bookingDetail.cancelledAt)}</span>
                          <span>
                            {(bookingDetail.isCancelledByAdmin ?? Boolean(bookingDetail.cancelledByAdminName))
                              ? `by admin: ${bookingDetail.cancelledByAdminName || 'Admin'}`
                              : 'by the customer'}
                          </span>
                        </div>
                        {bookingDetail.cancellationReason && (
                          <p className="text-xs">
                            {bookingDetail.cancellationReason}
                          </p>
                        )}
                        {bookingDetail.refundAmount != null &&
                          (bookingDetail.refundStatus === RefundStatus.pending ||
                            bookingDetail.refundStatus === RefundStatus.refunded) && (
                            <div className="pt-1.5 border-t border-[color-mix(in_srgb,var(--bad)_22%,transparent)] text-xs font-semibold tabular-nums">
                              {bookingDetail.refundStatus === RefundStatus.pending
                                ? `Refund pending ${formatINR(bookingDetail.refundAmount)}`
                                : `Refunded ${formatINR(bookingDetail.refundAmount)}`}
                            </div>
                          )}
                      </div>
                    )}

                  {/* Booking Total & Payments Breakdown */}
                  <div className="pm-inner p-3.5 space-y-3 text-xs">
                    <div className="flex items-center justify-between pb-2 border-b border-[var(--hairline)]">
                      <span className="font-semibold text-[var(--text)]">Booking Total</span>
                      <span className="tabular-nums font-mono text-sm font-bold text-[var(--text)]">
                        {formatINR(bookingDetail.totalAmount)}
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      <span className="font-semibold text-[var(--text)] block">Payments</span>
                      {bookingDetail.payments && bookingDetail.payments.length > 0 ? (
                        bookingDetail.payments.map((pay) => {
                          const pStatus = String(pay.status || '').toLowerCase();
                          const payTone =
                            pStatus.includes('paid') || pStatus.includes('captured') || pStatus.includes('verified') || pStatus.includes('success') || pStatus.includes('completed')
                              ? 'ok'
                              : pStatus.includes('fail') || pStatus.includes('refund') || pStatus.includes('cancel')
                              ? 'bad'
                              : pStatus.includes('pending') || pStatus.includes('hold')
                              ? 'warn'
                              : 'neutral';
                          return (
                            <div
                              key={pay.id}
                              className="p-3 rounded-[14px] bg-[var(--card-solid)] border border-[var(--hairline)] space-y-1.5"
                            >
                              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[var(--hairline)]">
                                <div className="min-w-0">
                                  <span className="font-mono font-semibold text-[var(--text)] capitalize">
                                    {pay.type}
                                  </span>
                                  <span className="text-[11px] text-[var(--text-subtle)] ml-2 font-mono">
                                    {pay.id}
                                  </span>
                                </div>
                                <StatusIndicator
                                  label={pay.status}
                                  tone={payTone}
                                  className="uppercase text-[11px]"
                                />
                              </div>

                              <div className="space-y-1 text-[11px]">
                                {pay.basePrice !== null && (
                                  <div className="flex justify-between text-[var(--text-muted)]">
                                    <span>Base tariff</span>
                                    <span className="tabular-nums font-mono text-[var(--text)]">
                                      {formatINR(pay.basePrice)}
                                    </span>
                                  </div>
                                )}
                                {pay.hostCommission !== null && (
                                  <div className="flex justify-between text-[var(--text-muted)]">
                                    <span>Host commission</span>
                                    <span className="tabular-nums font-mono text-[var(--text)]">
                                      {formatINR(pay.hostCommission)}
                                    </span>
                                  </div>
                                )}
                                {pay.platformFee !== null && (
                                  <div className="flex justify-between text-[var(--text-muted)]">
                                    <span>Platform fee</span>
                                    <span className="tabular-nums font-mono text-[var(--text)]">
                                      {formatINR(pay.platformFee)}
                                    </span>
                                  </div>
                                )}
                                {pay.gst !== null && (
                                  <div className="flex justify-between text-[var(--text-muted)]">
                                    <span>GST</span>
                                    <span className="tabular-nums font-mono text-[var(--text)]">
                                      {formatINR(pay.gst)}
                                    </span>
                                  </div>
                                )}
                                {pay.hostPayout !== null && (
                                  <div className="flex justify-between text-[var(--text-muted)]">
                                    <span>Host payout</span>
                                    <span className="tabular-nums font-mono font-semibold text-[var(--text)]">
                                      {formatINR(pay.hostPayout)}
                                    </span>
                                  </div>
                                )}
                                {pay.totalPayable !== null && (
                                  <div className="flex justify-between font-semibold text-[var(--text)] pt-1 border-t border-[var(--hairline)]">
                                    <span>Total payable</span>
                                    <span className="tabular-nums font-mono">
                                      {formatINR(pay.totalPayable)}
                                    </span>
                                  </div>
                                )}
                                {pay.refundAmount !== null && (
                                  <div className="flex justify-between font-semibold text-[var(--bad)] pt-1 border-t border-[var(--hairline)]">
                                    <span>Refund amount</span>
                                    <span className="tabular-nums font-mono">
                                      {formatINR(pay.refundAmount)}
                                    </span>
                                  </div>
                                )}
                              </div>

                              <div className="text-[10px] text-[var(--text-subtle)] font-mono pt-1 flex flex-wrap justify-between gap-2">
                                <span>Created: {formatUtcToIst(pay.createdAt)}</span>
                                {pay.verifiedAt && (
                                  <span>Verified: {formatUtcToIst(pay.verifiedAt)}</span>
                                )}
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <p className="text-[11px] text-[var(--text-muted)]">
                          No payment records found for this booking.
                        </p>
                      )}
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-[var(--hairline)] bg-[var(--card-solid)] flex items-center justify-between shrink-0 gap-2">
              <div>
                {bookingDetail &&
                  (bookingDetail.status === BookingStatus.upcoming ||
                    bookingDetail.status === BookingStatus.active) && (
                    <div className="flex items-center gap-2">
                      {canCancelBooking && (
                        <button
                          type="button"
                          onClick={() => {
                            const target = bookingDetail;
                            if (!realMode) {
                              closeDetailModal();
                            }
                            handleStartCancel(target);
                          }}
                          className="pm-btn-destructive-pill"
                        >
                          <Ban className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Cancel booking</span>
                        </button>
                      )}
                    </div>
                  )}
              </div>
              <button
                type="button"
                onClick={closeDetailModal}
                className="pm-btn-secondary-pill ml-auto"
              >
                Close
              </button>
            </div>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(detailModal, document.body) : detailModal;
      })()}

      {/* Real-Mode Cancellation Dialog */}
      {realMode && (
        <RealCancelBookingDialog
          isOpen={Boolean(realCancelTarget)}
          booking={realCancelTarget}
          onClose={() => setRealCancelTarget(null)}
          onCancelled={(result) => {
            setRealCancelTarget(null);
            if (result.refundStatus === RefundStatus.pending) {
              showToast(result.message || 'Booking cancelled', {
                label: 'Open refunds',
                onClick: () => navigate('/revenue-reports?tab=refunds'),
              });
            } else {
              showToast(result.message || 'Booking cancelled');
            }
          }}
        />
      )}

      {/* Mock-Only Cancellation Dialog */}
      {!realMode && (
        <>

          {showCancelPrompt && cancelTarget && (() => {
            const closeMockCancel = () => {
              setShowCancelPrompt(false);
              setCancelTarget(null);
            };
            const mockCancelModal = (
              <div
                className="fixed inset-0 z-[60] pm-overlay flex items-center justify-center p-4 sm:p-6"
                role="presentation"
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="mock-cancel-booking-title"
                  className="pm-dialog w-full max-w-md max-h-[min(90vh,calc(100dvh-2rem))] sm:max-h-[min(90vh,calc(100dvh-3rem))] rounded-3xl flex flex-col overflow-hidden"
                >
                  <div className="px-5 py-4 border-b border-[var(--hairline)] flex items-start justify-between gap-3 shrink-0">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-[14px] bg-[var(--bad-bg)] text-[var(--bad)] flex items-center justify-center shrink-0">
                        <Ban className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <h3 id="mock-cancel-booking-title" className="text-base font-semibold text-[var(--text)]">
                          Cancel Reservation
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                          Booking #{cancelTarget.id} • {cancelTarget.vehicleNumber} ({cancelTarget.customerName})
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={closeMockCancel}
                      aria-label="Close cancel dialog"
                      className="pm-btn-ghost-pill !p-0 !w-[44px] !min-h-[44px] -mr-2 -mt-1 shrink-0"
                    >
                      <X className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <form onSubmit={handlePromptSubmit} className="flex flex-col flex-1 min-h-0">
                    <div className="p-5 space-y-4 overflow-y-auto flex-1 overscroll-contain">
                      {cancelTarget.status === 'active' && (
                        <div className="pm-alert-warn">
                          <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span className="font-semibold">Notice: This vehicle is currently parked on-site.</span>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <label htmlFor="cancel-reason" className="block text-xs font-medium text-[var(--text-muted)]">
                          Reason for Cancellation <span className="text-[var(--bad)]">*</span> (min 10 characters)
                        </label>
                        <textarea
                          id="cancel-reason"
                          rows={3}
                          required
                          value={cancelReason}
                          onChange={(e) => setCancelReason(e.target.value)}
                          placeholder="e.g. Driver emergency / Facility waterlogging in Bay B1"
                          className={`pm-textarea ${cancelReasonError ? 'pm-input--error' : ''}`}
                        />
                        {cancelReasonError && (
                          <p className="pm-field-error">{cancelReasonError}</p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 py-4 flex items-center justify-end gap-3 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0">
                      <button
                        type="button"
                        onClick={closeMockCancel}
                        className="pm-btn-ghost-pill"
                      >
                        Go Back
                      </button>
                      <button
                        type="submit"
                        className="pm-btn-destructive"
                      >
                        <Ban className="w-4 h-4" aria-hidden="true" />
                        <span>Continue to Confirm</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            );
            return typeof document !== 'undefined' ? createPortal(mockCancelModal, document.body) : mockCancelModal;
          })()}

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
        </>
      )}
    </div>
  );
};
