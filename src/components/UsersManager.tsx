import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Users,
  Search,
  CheckCircle2,
  ChevronRight,
  X,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  SlidersHorizontal,
  Ban,
  AlertCircle,
  Clock,
  Building2,
  Star,
  Check,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import {
  AdminDirectoryUser,
  AdminDirectoryBooking,
  AdminDirectorySpot,
  AdminUsersQuery,
  DirectoryUserRole,
  DirectoryUserStatus,
} from '../types';
import { formatINR } from '../utils/revenue';
import { isRealApi } from '../config/integration';
import {
  useAdminUsersList,
  useAdminUser,
  useAdminUserBookings,
  useAdminUserSpots,
  useUpdateUserStatus,
} from '../hooks/useAdminUsers';
import { formatBlockErrorMessage } from '../utils/users';
import { Avatar } from './common/Avatar';
import { StatusIndicator } from './common/StatusIndicator';

type SortField = 'name' | 'status' | 'totalBookings' | 'joinedDate';
type SortOrder = 'asc' | 'desc';

interface MobileFilterDraft {
  roles: DirectoryUserRole[];
  statuses: DirectoryUserStatus[];
  phoneVerified: 'any' | 'yes' | 'no';
  hasSpots: 'any' | 'yes' | 'no';
  joinedFrom: string;
  joinedTo: string;
  minBookings: string;
  maxBookings: string;
}

export const UsersManager: React.FC = () => {
  const { currentUser } = useAdmin();

  // Container width measurement via ResizeObserver (layout depends on CONTENT area width)
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState<number>(1024);

  // Focus management refs for accessibility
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

  // Responsive breakpoints based on content area width
  const isCompact = containerWidth < 768;
  const gridColsClass =
    containerWidth < 480
      ? 'grid-cols-1'
      : containerWidth < 900
      ? 'grid-cols-2'
      : 'grid-cols-4';

  // Read initial filter values from URL search params on mount
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialRoles = useMemo(() => {
    const r = initialParams.get('roles');
    if (!r) return [];
    const valid: DirectoryUserRole[] = ['user', 'host'];
    return r.split(',').filter((x): x is DirectoryUserRole => valid.includes(x as any));
  }, [initialParams]);

  const initialStatuses = useMemo(() => {
    const s = initialParams.get('statuses');
    if (!s) return [];
    const valid: DirectoryUserStatus[] = ['active', 'blocked'];
    return s.split(',').filter((x): x is DirectoryUserStatus => valid.includes(x as any));
  }, [initialParams]);

  const initialPhoneVerified = useMemo(() => {
    const p = initialParams.get('phoneVerified');
    return p === 'yes' || p === 'no' ? p : 'any';
  }, [initialParams]);

  const initialHasSpots = useMemo(() => {
    const h = initialParams.get('hasSpots');
    return h === 'yes' || h === 'no' ? h : 'any';
  }, [initialParams]);

  const initialSortBy = useMemo(() => {
    const s = initialParams.get('sortBy');
    if (s === 'name' || s === 'status' || s === 'totalBookings' || s === 'joinedDate') {
      return s as SortField;
    }
    return 'joinedDate';
  }, [initialParams]);

  const initialSortOrder = useMemo(() => {
    const o = initialParams.get('sortOrder');
    if (o === 'asc' || o === 'desc') return o as SortOrder;
    return 'desc';
  }, [initialParams]);

  // UI state: inputs update instantly for fluid typing and feedback
  const [searchInput, setSearchInput] = useState<string>(initialParams.get('search') || '');
  const [selectedRoles, setSelectedRoles] = useState<DirectoryUserRole[]>(initialRoles);
  const [selectedStatuses, setSelectedStatuses] = useState<DirectoryUserStatus[]>(initialStatuses);
  const [phoneVerifiedFilter, setPhoneVerifiedFilter] = useState<'any' | 'yes' | 'no'>(initialPhoneVerified);
  const [hasSpotsFilter, setHasSpotsFilter] = useState<'any' | 'yes' | 'no'>(initialHasSpots);
  const [joinedFrom, setJoinedFrom] = useState<string>(initialParams.get('joinedFrom') || '');
  const [joinedTo, setJoinedTo] = useState<string>(initialParams.get('joinedTo') || '');
  const [minBookings, setMinBookings] = useState<string>(initialParams.get('minBookings') || '');
  const [maxBookings, setMaxBookings] = useState<string>(initialParams.get('maxBookings') || '');

  // Sorting & Pagination states (apply immediately, no debounce)
  const [sortBy, setSortBy] = useState<SortField>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<SortOrder>(initialSortOrder);
  const [currentPage, setCurrentPage] = useState<number>(() => {
    const p = parseInt(initialParams.get('page') || '1', 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });

  // Drawer / modal states
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'bookings' | 'spots'>('overview');
  const [bookingsPage, setBookingsPage] = useState<number>(1);
  const [spotsPage, setSpotsPage] = useState<number>(1);
  const [userToToggle, setUserToToggle] = useState<AdminDirectoryUser | null>(null);
  const [blockDialogOpen, setBlockDialogOpen] = useState<boolean>(false);
  const [blockReason, setBlockReason] = useState<string>('');
  const [blockActionError, setBlockActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Validation rules
  const parsedMin = minBookings !== '' ? Number(minBookings) : NaN;
  const parsedMax = maxBookings !== '' ? Number(maxBookings) : NaN;
  const bookingsValidationError = !isNaN(parsedMin) && !isNaN(parsedMax) && parsedMin > parsedMax;
  const dateValidationError = Boolean(joinedFrom && joinedTo && joinedFrom > joinedTo);
  const hasValidationError = bookingsValidationError || dateValidationError;

  // Applied query state for data fetching
  const [appliedFilters, setAppliedFilters] = useState<{
    search: string;
    roles: DirectoryUserRole[];
    statuses: DirectoryUserStatus[];
    phoneVerified: 'any' | 'yes' | 'no';
    hasSpots: 'any' | 'yes' | 'no';
    joinedFrom: string;
    joinedTo: string;
    minBookings: number | undefined;
    maxBookings: number | undefined;
  }>(() => {
    const pMin = initialParams.get('minBookings') ? Number(initialParams.get('minBookings')) : NaN;
    const pMax = initialParams.get('maxBookings') ? Number(initialParams.get('maxBookings')) : NaN;
    return {
      search: initialParams.get('search') || '',
      roles: initialRoles,
      statuses: initialStatuses,
      phoneVerified: initialPhoneVerified,
      hasSpots: initialHasSpots,
      joinedFrom: initialParams.get('joinedFrom') || '',
      joinedTo: initialParams.get('joinedTo') || '',
      minBookings: !isNaN(pMin) && pMin >= 0 ? Math.floor(pMin) : undefined,
      maxBookings: !isNaN(pMax) && pMax >= 0 ? Math.floor(pMax) : undefined,
    };
  });

  // Shared 400ms debounce timer for all filter & search inputs
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }

    if (hasValidationError) {
      return;
    }

    const timer = setTimeout(() => {
      setAppliedFilters({
        search: searchInput.trim(),
        roles: selectedRoles,
        statuses: selectedStatuses,
        phoneVerified: phoneVerifiedFilter,
        hasSpots: hasSpotsFilter,
        joinedFrom,
        joinedTo,
        minBookings: !isNaN(parsedMin) && parsedMin >= 0 ? Math.floor(parsedMin) : undefined,
        maxBookings: !isNaN(parsedMax) && parsedMax >= 0 ? Math.floor(parsedMax) : undefined,
      });
      setCurrentPage(1);
    }, 400);

    return () => clearTimeout(timer);
  }, [
    searchInput,
    selectedRoles,
    selectedStatuses,
    phoneVerifiedFilter,
    hasSpotsFilter,
    joinedFrom,
    joinedTo,
    minBookings,
    maxBookings,
    hasValidationError,
    parsedMin,
    parsedMax,
  ]);

  // Construct query object for React Query hook
  const activeQuery: AdminUsersQuery = useMemo(() => {
    return {
      page: currentPage,
      search: appliedFilters.search || undefined,
      roles: appliedFilters.roles.length > 0 ? appliedFilters.roles : undefined,
      statuses: appliedFilters.statuses.length > 0 ? appliedFilters.statuses : undefined,
      phoneVerified: appliedFilters.phoneVerified !== 'any' ? appliedFilters.phoneVerified : undefined,
      hasSpots: appliedFilters.hasSpots !== 'any' ? appliedFilters.hasSpots : undefined,
      joinedFrom: appliedFilters.joinedFrom || undefined,
      joinedTo: appliedFilters.joinedTo || undefined,
      minBookings: appliedFilters.minBookings,
      maxBookings: appliedFilters.maxBookings,
      sortBy,
      sortOrder,
    };
  }, [appliedFilters, currentPage, sortBy, sortOrder]);

  // Sync applied state to URL via history.replaceState
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams();

    if (appliedFilters.search) params.set('search', appliedFilters.search);
    if (appliedFilters.roles.length > 0) params.set('roles', appliedFilters.roles.join(','));
    if (appliedFilters.statuses.length > 0) params.set('statuses', appliedFilters.statuses.join(','));
    if (appliedFilters.phoneVerified !== 'any') params.set('phoneVerified', appliedFilters.phoneVerified);
    if (appliedFilters.hasSpots !== 'any') params.set('hasSpots', appliedFilters.hasSpots);
    if (appliedFilters.joinedFrom) params.set('joinedFrom', appliedFilters.joinedFrom);
    if (appliedFilters.joinedTo) params.set('joinedTo', appliedFilters.joinedTo);
    if (appliedFilters.minBookings !== undefined) params.set('minBookings', String(appliedFilters.minBookings));
    if (appliedFilters.maxBookings !== undefined) params.set('maxBookings', String(appliedFilters.maxBookings));
    if (sortBy !== 'joinedDate') params.set('sortBy', sortBy);
    if (sortOrder !== 'desc') params.set('sortOrder', sortOrder);
    if (currentPage > 1) params.set('page', String(currentPage));

    const qs = params.toString();
    const newUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  }, [appliedFilters, sortBy, sortOrder, currentPage]);

  // Fetch list via TanStack Query hook
  const {
    data: listResponse,
    isLoading: isListLoading,
    isFetching: isListFetching,
    error: listQueryError,
    refetch: refetchList,
  } = useAdminUsersList(activeQuery);

  // Fetch single user detail when drawer is open
  const {
    data: userDetail,
    isLoading: isDetailLoading,
    error: detailQueryError,
    refetch: refetchDetail,
  } = useAdminUser(selectedUserId);

  // Fetch bookings for detail drawer
  const {
    data: bookingsResponse,
    isLoading: isBookingsLoading,
    error: bookingsQueryError,
  } = useAdminUserBookings(selectedUserId, bookingsPage, drawerTab === 'bookings');

  // Fetch spots for detail drawer
  const {
    data: spotsResponse,
    isLoading: isSpotsLoading,
    error: spotsQueryError,
  } = useAdminUserSpots(selectedUserId, spotsPage, drawerTab === 'spots');

  // Mutation for blocking / unblocking user
  const updateStatusMutation = useUpdateUserStatus();

  const openUserDrawer = (userId: string) => {
    setBookingsPage(1);
    setSpotsPage(1);
    setDrawerTab('overview');
    setSelectedUserId(userId);
  };

  const closeUserDrawer = () => {
    setSelectedUserId(null);
    setBookingsPage(1);
    setSpotsPage(1);
    setDrawerTab('overview');
  };

  // Clamping: If totalPages < currentPage, reset page to totalPages
  useEffect(() => {
    if (listResponse && listResponse.totalPages > 0 && currentPage > listResponse.totalPages) {
      setCurrentPage(listResponse.totalPages);
    }
  }, [listResponse?.totalPages, currentPage]);

  // Mobile Filters Draft state
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [mobileDraft, setMobileDraft] = useState<MobileFilterDraft | null>(null);

  const openMobileSheet = () => {
    setMobileDraft({
      roles: [...selectedRoles],
      statuses: [...selectedStatuses],
      phoneVerified: phoneVerifiedFilter,
      hasSpots: hasSpotsFilter,
      joinedFrom,
      joinedTo,
      minBookings,
      maxBookings,
    });
    setIsMobileFiltersOpen(true);
  };

  const closeMobileSheet = () => {
    setMobileDraft(null);
    setIsMobileFiltersOpen(false);
    setTimeout(() => {
      filtersButtonRef.current?.focus();
    }, 0);
  };

  // Close sheet automatically if layout switches to inline filters
  useEffect(() => {
    if (!isCompact && isMobileFiltersOpen) {
      closeMobileSheet();
    }
  }, [isCompact, isMobileFiltersOpen]);

  // Lock page scroll behind the sheet when open
  useEffect(() => {
    if (isMobileFiltersOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevOverflow;
      };
    }
  }, [isMobileFiltersOpen]);

  // Focus trap & Esc handler for filter sheet
  useEffect(() => {
    if (!isMobileFiltersOpen) return;

    // Focus first element or close button inside sheet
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

        if (e.shiftKey) {
          if (document.activeElement === first) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMobileFiltersOpen]);

  const draftMin = mobileDraft?.minBookings !== '' && mobileDraft?.minBookings !== undefined ? Number(mobileDraft.minBookings) : NaN;
  const draftMax = mobileDraft?.maxBookings !== '' && mobileDraft?.maxBookings !== undefined ? Number(mobileDraft.maxBookings) : NaN;
  const draftBookingsError = !isNaN(draftMin) && !isNaN(draftMax) && draftMin > draftMax;
  const draftDateError = Boolean(mobileDraft?.joinedFrom && mobileDraft?.joinedTo && mobileDraft.joinedFrom > mobileDraft.joinedTo);

  const handleApplyMobileFilters = () => {
    if (!mobileDraft) return;
    if (draftBookingsError || draftDateError) return;

    setSelectedRoles(mobileDraft.roles);
    setSelectedStatuses(mobileDraft.statuses);
    setPhoneVerifiedFilter(mobileDraft.phoneVerified);
    setHasSpotsFilter(mobileDraft.hasSpots);
    setJoinedFrom(mobileDraft.joinedFrom);
    setJoinedTo(mobileDraft.joinedTo);
    setMinBookings(mobileDraft.minBookings);
    setMaxBookings(mobileDraft.maxBookings);

    setAppliedFilters({
      search: searchInput.trim(),
      roles: mobileDraft.roles,
      statuses: mobileDraft.statuses,
      phoneVerified: mobileDraft.phoneVerified,
      hasSpots: mobileDraft.hasSpots,
      joinedFrom: mobileDraft.joinedFrom,
      joinedTo: mobileDraft.joinedTo,
      minBookings: !isNaN(draftMin) && draftMin >= 0 ? Math.floor(draftMin) : undefined,
      maxBookings: !isNaN(draftMax) && draftMax >= 0 ? Math.floor(draftMax) : undefined,
    });
    setCurrentPage(1);

    closeMobileSheet();
  };

  const handleClearAll = () => {
    setSearchInput('');
    setSelectedRoles([]);
    setSelectedStatuses([]);
    setPhoneVerifiedFilter('any');
    setHasSpotsFilter('any');
    setJoinedFrom('');
    setJoinedTo('');
    setMinBookings('');
    setMaxBookings('');

    setAppliedFilters({
      search: '',
      roles: [],
      statuses: [],
      phoneVerified: 'any',
      hasSpots: 'any',
      joinedFrom: '',
      joinedTo: '',
      minBookings: undefined,
      maxBookings: undefined,
    });
    setCurrentPage(1);
  };

  const toggleRole = (r: DirectoryUserRole) => {
    setSelectedRoles((prev) =>
      prev.includes(r) ? prev.filter((x) => x !== r) : [...prev, r]
    );
  };

  const toggleStatus = (s: DirectoryUserStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const toggleDraftRole = (r: DirectoryUserRole) => {
    if (!mobileDraft) return;
    const exists = mobileDraft.roles.includes(r);
    setMobileDraft({
      ...mobileDraft,
      roles: exists ? mobileDraft.roles.filter((x) => x !== r) : [...mobileDraft.roles, r],
    });
  };

  const toggleDraftStatus = (s: DirectoryUserStatus) => {
    if (!mobileDraft) return;
    const exists = mobileDraft.statuses.includes(s);
    setMobileDraft({
      ...mobileDraft,
      statuses: exists ? mobileDraft.statuses.filter((x) => x !== s) : [...mobileDraft.statuses, s],
    });
  };

  const handleSortChange = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const handleToggleStatus = async () => {
    if (!userToToggle) return;
    const isBlocking = userToToggle.status === 'active';
    const newStatus: DirectoryUserStatus = isBlocking ? 'blocked' : 'active';

    if (isBlocking && !blockReason.trim()) {
      setBlockActionError('Please provide a reason for account suspension.');
      return;
    }

    setBlockActionError(null);

    try {
      await updateStatusMutation.mutateAsync({
        id: userToToggle.id,
        status: newStatus,
        reason: isBlocking ? blockReason.trim() : undefined,
      });

      setBlockDialogOpen(false);
      setUserToToggle(null);
      setBlockReason('');
      setToastMessage(
        isBlocking
          ? `User ${userToToggle.name} has been blocked.`
          : `User ${userToToggle.name} has been unblocked.`
      );
    } catch (err: any) {
      setBlockActionError(formatBlockErrorMessage(err));
    }
  };

  // Derive counts & display metrics
  const usersList: AdminDirectoryUser[] = listResponse?.data || [];
  const totalCount = listResponse?.total || 0;
  const totalPages = listResponse?.totalPages || 1;
  const summary = listResponse?.summary || { total: 0, active: 0, blocked: 0 };

  const isInitialSkeleton = isListLoading && !listResponse;

  const activeFiltersCount =
    (appliedFilters.roles.length > 0 ? 1 : 0) +
    (appliedFilters.statuses.length > 0 ? 1 : 0) +
    (appliedFilters.phoneVerified !== 'any' ? 1 : 0) +
    (appliedFilters.hasSpots !== 'any' ? 1 : 0) +
    (appliedFilters.joinedFrom || appliedFilters.joinedTo ? 1 : 0) +
    (appliedFilters.minBookings !== undefined || appliedFilters.maxBookings !== undefined ? 1 : 0);

  const listErrorMessage = listQueryError
    ? ((listQueryError as any)?.response?.data?.message || (listQueryError as Error).message || 'Failed to load users directory')
    : null;

  const detailError = detailQueryError
    ? ((detailQueryError as any)?.response?.data?.message || (detailQueryError as Error).message || 'Failed to load user details')
    : null;

  const bookingsData: AdminDirectoryBooking[] = bookingsResponse?.data || [];
  const bookingsTotalPages = bookingsResponse?.totalPages || 1;
  const bookingsTabCount = userDetail?.totalBookings ?? bookingsResponse?.total ?? 0;
  const bookingsError = bookingsQueryError
    ? ((bookingsQueryError as any)?.response?.data?.message || (bookingsQueryError as Error).message || 'Failed to load bookings')
    : null;

  const spotsData: AdminDirectorySpot[] = spotsResponse?.data || [];
  const spotsTotalPages = spotsResponse?.totalPages || 1;
  const spotsTabCount = spotsResponse?.total ?? userDetail?.totalSpotsOwned ?? 0;
  const spotsError = spotsQueryError
    ? ((spotsQueryError as any)?.response?.data?.message || (spotsQueryError as Error).message || 'Failed to load parking spots')
    : null;

  const renderStatusBadge = (status: DirectoryUserStatus) => {
    switch (status) {
      case 'active':
        return <StatusIndicator label="Active" tone="ok" />;
      case 'blocked':
        return <StatusIndicator label="Blocked" tone="bad" />;
      default:
        return <StatusIndicator label={status} tone="neutral" className="capitalize" />;
    }
  };

  const renderRoleBadge = (role: DirectoryUserRole) => {
    return (
      <span
        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize ${
          role === 'host'
            ? 'bg-[var(--tint-1)] text-[var(--on-tint-1)]'
            : 'bg-[var(--input)] text-[var(--text-muted)] border border-[var(--hairline)]'
        }`}
      >
        {role === 'host' ? 'Host' : 'User'}
      </span>
    );
  };

  const getSortAria = (field: SortField) => {
    if (sortBy !== field) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  const listLimit = listResponse?.limit || 20;
  const showingStart = totalCount === 0 ? 0 : (currentPage - 1) * listLimit + 1;
  const showingEnd = Math.min(currentPage * listLimit, totalCount);

  return (
    <div ref={containerRef} className="space-y-4 w-full min-w-0 transition-colors">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="p-3.5 rounded-2xl pm-popover text-xs font-semibold text-[var(--text)] flex items-center justify-between gap-2 animate-in fade-in slide-in-from-top-2"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[var(--ok)] shrink-0" />
            <span>{toastMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            className="p-1 text-[var(--text-subtle)] hover:text-[var(--text)] rounded cursor-pointer ml-1"
            aria-label="Dismiss notification"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 1. Page Header: Title & Count Badges wrap onto a second row instead of overflowing */}
      <div className="p-5 sm:p-6 pm-card-solid flex flex-wrap items-start sm:items-center justify-between gap-3.5 transition-colors w-full min-w-0">
        <div className="min-w-0 flex-1 w-full sm:w-auto">
          <h1 className="type-page-title text-[var(--text)] flex items-center gap-2.5 flex-wrap">
            <Users className="w-5 h-5 text-[var(--text-subtle)] shrink-0" />
            <span className="break-words">Customer & Host Directory</span>
            {!isRealApi('users') && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-[var(--input)] text-[var(--text-muted)] border border-[var(--hairline)]">
                Demo data
              </span>
            )}
          </h1>
          <p className="type-page-subtitle text-[var(--text-muted)] mt-1 break-words">
            Directory of registered drivers, parking spot hosts, and verified property managers.
          </p>
        </div>

        {/* Directory Metrics: Wrap onto a second line cleanly */}
        <div className="flex flex-wrap items-center gap-2 text-xs w-full sm:w-auto shrink-0">
          <div className="px-3 py-1.5 rounded-full bg-[var(--input)] border border-[var(--hairline)] text-[var(--text)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{summary.total}</span> Total
          </div>
          <div className="px-3 py-1.5 rounded-full bg-[var(--input)] border border-[var(--hairline)] whitespace-nowrap inline-flex items-center gap-1.5">
            <StatusIndicator label={`${summary.active} Active`} tone="ok" className="tabular-nums" />
          </div>
          <div className="px-3 py-1.5 rounded-full bg-[var(--input)] border border-[var(--hairline)] whitespace-nowrap inline-flex items-center gap-1.5">
            <StatusIndicator label={`${summary.blocked} Blocked`} tone="bad" className="tabular-nums" />
          </div>
        </div>
      </div>

      {/* 2. Filter Controls Container */}
      <div className="p-5 sm:p-6 pm-card-solid space-y-3.5 transition-colors w-full min-w-0">
        {/* Search Bar: Always full width */}
        <div className="relative w-full min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, mobile, or GUID..."
            aria-label="Search users"
            className="pm-input !pl-10 !pr-10 text-base sm:text-xs"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text)] rounded-full cursor-pointer"
              aria-label="Clear search input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Compact Bar (< 768px): Responsive row layout (stacked Filters under 480px, shared row from 480px up) */}
        {isCompact && (
          <div className="flex flex-col min-[480px]:flex-row items-stretch min-[480px]:items-center gap-2 pt-1 w-full min-w-0">
            <button
              ref={filtersButtonRef}
              type="button"
              onClick={openMobileSheet}
              className="pm-btn-secondary-pill w-full min-[480px]:flex-1"
              aria-label="Open filter options"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--text-subtle)]" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--ink)] text-[var(--on-ink)]">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1.5 w-full min-[480px]:w-auto min-[480px]:shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                aria-label="Sort users by"
                className="pm-select flex-1 min-[480px]:flex-none min-[480px]:w-44 text-base sm:text-xs"
              >
                <option value="joinedDate">Date Joined</option>
                <option value="name">Name</option>
                <option value="status">Status</option>
                <option value="totalBookings">Bookings</option>
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                className="pm-btn-secondary-pill !w-[44px] !px-0 shrink-0"
                aria-label={`Toggle sort order (currently ${sortOrder === 'asc' ? 'ascending' : 'descending'})`}
              >
                {sortOrder === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Full Desktop / Tablet Filter Controls (>= 768px content width) */}
        {!isCompact && (
          <div className="space-y-3.5 pt-1 w-full min-w-0">
            {/* Roles and Statuses Chip Rows: Wrap cleanly and never get clipped */}
            <div className="flex flex-wrap items-start gap-x-6 gap-y-2.5 w-full min-w-0">
              {/* Role Filter Chips */}
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs text-[var(--text-subtle)] font-medium shrink-0">Role:</span>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {(['user', 'host'] as DirectoryUserRole[]).map((r) => {
                    const isSel = selectedRoles.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleRole(r)}
                        className={`pm-chip capitalize ${isSel ? 'pm-chip--selected' : ''}`}
                      >
                        {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{r === 'user' ? 'User' : 'Host'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status Filter Chips */}
              <div className="flex items-center gap-2 flex-wrap min-w-0">
                <span className="text-xs text-[var(--text-subtle)] font-medium shrink-0">Status:</span>
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  {(['active', 'blocked'] as DirectoryUserStatus[]).map((st) => {
                    const isSel = selectedStatuses.includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => toggleStatus(st)}
                        className={`pm-chip capitalize ${isSel ? 'pm-chip--selected' : ''}`}
                      >
                        {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                        <span>{st === 'active' ? 'Active' : 'Blocked'}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Responsive Grid: 4 cells with NO gaps (1 col <480px, 2 cols <900px, 4 cols >=900px) */}
            <div className={`grid ${gridColsClass} gap-3 items-start w-full min-w-0`}>
              {/* Cell 1: Phone Verification */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block">
                  Phone
                </label>
                <select
                  value={phoneVerifiedFilter}
                  onChange={(e) => setPhoneVerifiedFilter(e.target.value as any)}
                  aria-label="Filter by phone verification"
                  className="pm-select text-base sm:text-xs"
                >
                  <option value="any">Phone: Any</option>
                  <option value="yes">Phone: Verified</option>
                  <option value="no">Phone: Not verified</option>
                </select>
              </div>

              {/* Cell 2: Spots Owned */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block">
                  Spots Owned
                </label>
                <select
                  value={hasSpotsFilter}
                  onChange={(e) => setHasSpotsFilter(e.target.value as any)}
                  aria-label="Filter by spots owned"
                  className="pm-select text-base sm:text-xs"
                >
                  <option value="any">Any</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>

              {/* Cell 3: Joined Date Range */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block">
                  Joined Date (From – To)
                </label>
                <div className="grid grid-cols-2 gap-2 w-full min-w-0">
                  <input
                    type="date"
                    value={joinedFrom}
                    onChange={(e) => setJoinedFrom(e.target.value)}
                    aria-label="Joined from date"
                    className="pm-input !px-2.5 text-base sm:text-xs"
                  />
                  <input
                    type="date"
                    value={joinedTo}
                    onChange={(e) => setJoinedTo(e.target.value)}
                    aria-label="Joined to date"
                    className="pm-input !px-2.5 text-base sm:text-xs"
                  />
                </div>
                {dateValidationError && (
                  <span className="pm-field-error mt-1 block">
                    &apos;From&apos; must be before &apos;To&apos;
                  </span>
                )}
              </div>

              {/* Cell 4: Bookings Count Range */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-xs text-[var(--text-subtle)] font-medium mb-1.5 block">
                  Bookings Count (Min – Max)
                </label>
                <div className="grid grid-cols-2 gap-2 w-full min-w-0">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={minBookings}
                    onChange={(e) => setMinBookings(e.target.value)}
                    aria-label="Minimum bookings"
                    className="pm-input text-base sm:text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={maxBookings}
                    onChange={(e) => setMaxBookings(e.target.value)}
                    aria-label="Maximum bookings"
                    className="pm-input text-base sm:text-xs"
                  />
                </div>
                {bookingsValidationError && (
                  <span className="pm-field-error mt-1 block">
                    Min can&apos;t be higher than max
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Count row: Showing X-Y of Z users & Refresh button wrap cleanly; chips wrap with 44px hit areas */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[var(--hairline)] text-xs w-full min-w-0">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <span className="text-[var(--text-muted)] font-medium">
                Showing <strong className="text-[var(--text)] tabular-nums">{showingStart}–{showingEnd}</strong> of{' '}
                <span className="tabular-nums font-semibold">{totalCount}</span> users
              </span>
              {isListFetching && !isInitialSkeleton && (
                <span
                  className="inline-block w-3.5 h-3.5 border-2 border-[var(--ink)] border-t-transparent rounded-full animate-spin ml-1 align-middle"
                  aria-hidden="true"
                  title="Updating list..."
                />
              )}
              <button
                type="button"
                onClick={() => refetchList()}
                disabled={isListFetching}
                aria-label="Refresh list"
                className="pm-btn-ghost-pill !min-w-[44px] !px-0"
                title="Refresh list"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isListFetching ? 'animate-spin text-[var(--ink)]' : ''}`} />
              </button>
            </div>

            {/* Active Filter Chips with 44px hit-target remove buttons */}
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              {appliedFilters.search && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] max-w-full">
                  <span className="max-w-[160px] sm:max-w-[240px] truncate">
                    Search: &ldquo;{appliedFilters.search}&rdquo;
                  </span>
                  <button
                    type="button"
                    onClick={() => setSearchInput('')}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label="Remove search filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}

              {appliedFilters.roles.map((r) => (
                <span
                  key={r}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] capitalize max-w-full"
                >
                  <span className="truncate">Role: {r}</span>
                  <button
                    type="button"
                    onClick={() => toggleRole(r)}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label={`Remove role filter ${r}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}

              {appliedFilters.statuses.map((st) => (
                <span
                  key={st}
                  className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] capitalize max-w-full"
                >
                  <span className="truncate">Status: {st}</span>
                  <button
                    type="button"
                    onClick={() => toggleStatus(st)}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label={`Remove status filter ${st}`}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              ))}

              {appliedFilters.phoneVerified !== 'any' && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] max-w-full">
                  <span className="truncate">
                    Phone: {appliedFilters.phoneVerified === 'yes' ? 'Verified' : 'Not verified'}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPhoneVerifiedFilter('any')}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label="Remove phone verification filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}

              {appliedFilters.hasSpots !== 'any' && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] max-w-full">
                  <span className="truncate">Has spots: {appliedFilters.hasSpots}</span>
                  <button
                    type="button"
                    onClick={() => setHasSpotsFilter('any')}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label="Remove spots filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}

              {(appliedFilters.joinedFrom || appliedFilters.joinedTo) && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono max-w-full">
                  <span className="truncate">
                    Joined: {appliedFilters.joinedFrom || '…'} → {appliedFilters.joinedTo || '…'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setJoinedFrom('');
                      setJoinedTo('');
                    }}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label="Remove date range filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}

              {(appliedFilters.minBookings !== undefined || appliedFilters.maxBookings !== undefined) && (
                <span className="inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono max-w-full">
                  <span className="truncate">
                    Bookings: {appliedFilters.minBookings !== undefined ? appliedFilters.minBookings : '0'} –{' '}
                    {appliedFilters.maxBookings !== undefined ? appliedFilters.maxBookings : '∞'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMinBookings('');
                      setMaxBookings('');
                    }}
                    className="min-w-[44px] min-h-[44px] -my-2 -mr-1.5 flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--bad)] cursor-pointer"
                    aria-label="Remove bookings range filter"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="pm-btn-ghost-pill hover:!text-[var(--bad)] shrink-0"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Clear all filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Error state */}
      {listErrorMessage && !listResponse && (
        <div className="p-8 text-center text-xs text-[var(--text-muted)] pm-card-solid space-y-3">
          <AlertCircle className="w-8 h-8 text-[var(--bad)] mx-auto" />
          <p className="type-card-title text-[var(--text)]">{listErrorMessage}</p>
          {(listQueryError as any)?.response?.status !== 403 && (
            <p className="text-xs text-[var(--text-muted)]">
              Please check your connection or try again.
            </p>
          )}
          <button
            type="button"
            onClick={() => refetchList()}
            className="pm-btn-primary-pill"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Results Section: Stacked Cards (< 768px content width) vs Table (>= 768px content width) */}
      {(!listErrorMessage || listResponse) && (
        <>
          {isCompact ? (
            /* Mobile / Compact Stacked Cards (< 768px content width) */
            <div
              className={`space-y-3 w-full min-w-0 ${isListFetching ? 'opacity-60 transition-opacity' : ''}`}
              aria-busy={isListFetching}
            >
              {isInitialSkeleton ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-5 pm-card-solid space-y-3 animate-pulse"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--surface-2)] shrink-0" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="h-4 bg-[var(--surface-2)] rounded w-32" />
                          <div className="h-3 bg-[var(--surface-2)] rounded w-24" />
                        </div>
                      </div>
                      <div className="w-16 h-5 bg-[var(--surface-2)] rounded" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--hairline)]">
                      <div className="h-8 bg-[var(--surface-2)] rounded" />
                      <div className="h-8 bg-[var(--surface-2)] rounded" />
                    </div>
                  </div>
                ))
              ) : usersList.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)] pm-card-solid space-y-3">
                  <Users className="w-8 h-8 text-[var(--text-subtle)] mx-auto opacity-50" />
                  <p className="type-card-title text-[var(--text)]">No matching users found</p>
                  <p className="text-xs text-[var(--text-muted)]">
                    No users match the selected filters or search query.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="pm-btn-secondary-pill"
                  >
                    Clear all filters
                  </button>
                </div>
              ) : (
                usersList.map((user) => {
                  const isSelf = currentUser?.userId === user.id;
                  return (
                    <div
                      key={user.id}
                      onClick={() => openUserDrawer(user.id)}
                      className="user-card-container p-5 pm-card-solid space-y-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer w-full min-w-0"
                    >
                      {/* Header: Name/Email truncate; status & role badges top right on >=360px, drop below name under 360px */}
                      <div className="card-header-flex flex flex-col justify-between gap-2 min-w-0">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <Avatar id={user.id} name={user.name} />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="type-card-title text-[var(--text)] truncate">
                                {user.name}
                              </h4>
                              {user.rating !== null && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--warn)] shrink-0">
                                  <Star className="w-3 h-3 fill-current" />
                                  <span>{user.rating.toFixed(1)}</span>
                                </span>
                              )}
                              {isSelf && (
                                <span className="text-[11px] text-[var(--text-muted)] font-mono font-semibold shrink-0">
                                  (You)
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
                          </div>
                        </div>

                        {/* Status & role badges: container queries drop below under 360px */}
                        <div className="card-badges-flex flex flex-row items-center gap-1.5 shrink-0">
                          {renderStatusBadge(user.status)}
                          {renderRoleBadge(user.role)}
                        </div>
                      </div>

                      {/* Metadata grid: 2 columns, or 1 column under 340px */}
                      <div className="card-meta-grid grid grid-cols-1 gap-2 text-xs pt-2 border-t border-[var(--hairline)] min-w-0">
                        <div className="min-w-0">
                          <span className="text-xs text-[var(--text-subtle)] block">Phone</span>
                          <span className="font-mono text-sm text-[var(--text)] truncate block">{user.mobile || '-'}</span>
                          <div className="mt-0.5">
                            {user.phoneVerified ? (
                              <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--ok)]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-xs font-medium text-[var(--text-muted)]">
                                <Clock className="w-3.5 h-3.5" />
                                Not verified
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs text-[var(--text-subtle)] block">Joined</span>
                          <span className="font-mono text-sm text-[var(--text)] block truncate">{user.joinedDate}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs text-[var(--text-subtle)] block">Bookings</span>
                          <span className="font-semibold text-sm text-[var(--text)] tabular-nums">{user.totalBookings}</span>
                        </div>
                        <div className="min-w-0">
                          <span className="text-xs text-[var(--text-subtle)] block">Spots Owned</span>
                          <span className="font-semibold text-sm text-[var(--text)] tabular-nums">{user.totalSpotsOwned}</span>
                        </div>
                      </div>

                      {/* Card Actions: Share row on >=360px, stack full width under 360px */}
                      <div className="card-actions-flex flex flex-col justify-between gap-2 pt-2 border-t border-[var(--hairline)] text-xs min-w-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUserToToggle(user);
                            setBlockReason('');
                            setBlockDialogOpen(true);
                          }}
                          disabled={isSelf || updateStatusMutation.isPending}
                          className={`card-action-button w-full ${
                            user.status === 'blocked'
                              ? 'pm-btn-secondary-pill'
                              : 'pm-btn-destructive-pill'
                          }`}
                        >
                          {user.status === 'blocked' ? (
                            <>
                              <CheckCircle2 className="w-4 h-4 text-[var(--ok)]" />
                              <span>Unblock</span>
                            </>
                          ) : (
                            <>
                              <Ban className="w-4 h-4" />
                              <span>Block</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openUserDrawer(user.id);
                          }}
                          className="card-action-button w-full pm-btn-secondary-pill"
                        >
                          <span>Details</span>
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* High-Density Desktop Table (>= 768px content width) */
            /* Table scrolls horizontally inside its own container with sticky header and sticky first column */
            <div className="pm-table-card transition-colors w-full min-w-0">
              <div className="overflow-x-auto w-full max-w-full">
                <table
                  className={`pm-table min-w-[760px] ${isListFetching ? 'opacity-60 transition-opacity' : ''}`}
                  aria-busy={isListFetching}
                >
                  <thead>
                    <tr className="sticky top-0 z-20">
                      <th
                        className="py-3.5 px-4 cursor-pointer hover:text-[var(--text)] transition-colors select-none sticky left-0 z-30 bg-[var(--card-solid)] shadow-[1px_0_0_0_var(--hairline)]"
                        onClick={() => handleSortChange('name')}
                        aria-sort={getSortAria('name')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>User</span>
                          {sortBy === 'name' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Phone</th>
                      <th className="py-3.5 px-4 text-right">Spots Owned</th>
                      <th
                        className="py-3.5 px-4 text-right cursor-pointer hover:text-[var(--text)] transition-colors select-none"
                        onClick={() => handleSortChange('totalBookings')}
                        aria-sort={getSortAria('totalBookings')}
                      >
                        <div className="flex items-center justify-end gap-1.5">
                          <span>Bookings</span>
                          {sortBy === 'totalBookings' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="py-3.5 px-4 cursor-pointer hover:text-[var(--text)] transition-colors select-none"
                        onClick={() => handleSortChange('joinedDate')}
                        aria-sort={getSortAria('joinedDate')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Joined</span>
                          {sortBy === 'joinedDate' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th
                        className="py-3.5 px-4 cursor-pointer hover:text-[var(--text)] transition-colors select-none"
                        onClick={() => handleSortChange('status')}
                        aria-sort={getSortAria('status')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Status</span>
                          {sortBy === 'status' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th className="py-3.5 px-4 text-right min-w-[100px]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isInitialSkeleton ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="py-4 px-4 pm-sticky-col">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[var(--input)] shrink-0" />
                              <div className="space-y-1.5 flex-1 min-w-0">
                                <div className="h-3.5 bg-[var(--input)] rounded w-28" />
                                <div className="h-2.5 bg-[var(--input)] rounded w-36" />
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-14" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-24" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-8 ml-auto" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-10 ml-auto" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-20" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--input)] rounded w-16" /></td>
                          <td className="py-4 px-4 text-right"><div className="h-8 bg-[var(--input)] rounded w-16 ml-auto" /></td>
                        </tr>
                      ))
                    ) : usersList.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-xs text-[var(--text-muted)]">
                          <div className="space-y-3 max-w-sm mx-auto">
                            <Users className="w-8 h-8 text-[var(--text-subtle)] mx-auto opacity-50" />
                            <p className="font-semibold text-sm text-[var(--text)]">No matching users found</p>
                            <p className="text-xs text-[var(--text-muted)]">
                              No users match the selected filters or search query.
                            </p>
                            <button
                              type="button"
                              onClick={handleClearAll}
                              className="pm-btn-secondary-pill"
                            >
                              Clear all filters
                            </button>
                          </div>
                        </td>
                      </tr>
                    ) : (
                      usersList.map((user) => {
                        const isSelf = currentUser?.userId === user.id;
                        return (
                          <tr
                            key={user.id}
                            onClick={() => openUserDrawer(user.id)}
                            className="transition-colors cursor-pointer group"
                          >
                            {/* Sticky First Column */}
                            <td className="py-3 px-4 pm-sticky-col transition-colors">
                              <div className="flex items-center gap-3">
                                <Avatar id={user.id} name={user.name} size="sm" />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="type-body font-bold text-[var(--text)]">
                                      {user.name}
                                    </span>
                                    {user.rating !== null && (
                                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--warn)]">
                                        <Star className="w-3 h-3 fill-current" />
                                        <span>{user.rating.toFixed(1)}</span>
                                      </span>
                                    )}
                                    {isSelf && (
                                      <span className="text-[11px] text-[var(--text-muted)] font-semibold">
                                        (You)
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-xs text-[var(--text-muted)] block truncate max-w-[200px]">
                                    {user.email}
                                  </span>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              {renderRoleBadge(user.role)}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="space-y-0.5">
                                <span className="font-mono text-[var(--text)] text-xs block">
                                  {user.mobile || '-'}
                                </span>
                                {user.phoneVerified ? (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--ok)]">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Verified</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-muted)]">
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>Not verified</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap text-right tabular-nums text-[var(--text)] text-xs">
                              {user.totalSpotsOwned > 0 ? (
                                <span className="font-semibold">{user.totalSpotsOwned} bays</span>
                              ) : (
                                <span className="text-[var(--text-subtle)]">0</span>
                              )}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap text-right tabular-nums text-[var(--text)] text-xs font-semibold">
                              {user.totalBookings}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[var(--text-muted)] text-xs">
                              {user.joinedDate}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              {renderStatusBadge(user.status)}
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap min-w-[100px]">
                              <div className="flex items-center justify-end gap-1.5" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setUserToToggle(user);
                                    setBlockReason('');
                                    setBlockDialogOpen(true);
                                  }}
                                  disabled={isSelf || updateStatusMutation.isPending}
                                  title={isSelf ? "You can't block your own account" : undefined}
                                  className={
                                    user.status === 'blocked'
                                      ? 'pm-btn-secondary-pill'
                                      : 'pm-btn-destructive-pill'
                                  }
                                  aria-label={
                                    user.status === 'blocked'
                                      ? `Unblock ${user.name}`
                                      : `Block ${user.name}`
                                  }
                                >
                                  {user.status === 'blocked' ? (
                                    <>
                                      <CheckCircle2 className="w-3.5 h-3.5 text-[var(--ok)]" />
                                      <span>Unblock</span>
                                    </>
                                  ) : (
                                    <>
                                      <Ban className="w-3.5 h-3.5" />
                                      <span>Block</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={() => {
                                    openUserDrawer(user.id);
                                  }}
                                  className="pm-btn-secondary-pill !w-[44px] !px-0"
                                  aria-label={`View details for ${user.name}`}
                                  title="View Details"
                                >
                                  <ChevronRight className="w-4 h-4" />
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
          )}

          {/* 4. Pagination: Under 480px show Prev, Page X of Y, Next in one row. Show numbered buttons from 480px up */}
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
                {/* Numbered buttons only from 480px up */}
                {containerWidth >= 480 && totalPages > 1 && (
                  <div className="flex items-center gap-1 mr-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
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
                    ))}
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

      {/* 5. Mobile / Tablet Filters Sheet (Edits Draft Copy) */}
      {isMobileFiltersOpen && mobileDraft && (() => {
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
              aria-labelledby="filter-dialog-title"
              onClick={(e) => e.stopPropagation()}
              className="pm-dialog w-full max-w-[calc(100vw-1rem)] sm:w-[min(calc(100vw-2rem),520px)] sm:max-w-[520px] rounded-t-3xl sm:rounded-3xl max-h-[90dvh] sm:max-h-[85dvh] flex flex-col overflow-hidden focus:outline-none"
            >
            {/* Sticky Header: 44px close touch target */}
            <div className="h-14 px-4 sm:px-5 border-b border-[var(--hairline)] flex items-center justify-between shrink-0 sticky top-0 z-10">
              <h3 id="filter-dialog-title" className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--text-subtle)]" />
                <span>Filter User Directory</span>
                {activeFiltersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--ink)] text-[var(--on-ink)]">
                    {activeFiltersCount}
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={closeMobileSheet}
                className="pm-btn-ghost-pill !min-w-[44px] !px-0"
                aria-label="Close filters sheet"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Scrollable Body (container queries via .filter-sheet-body) */}
            <div className="filter-sheet-body flex-1 overflow-y-auto overscroll-contain p-4 sm:p-5 space-y-5 text-xs">
              {/* Row 1: Roles and Status (2 cols side by side, 1 col if sheet inner width < 340px) */}
              <div className="grid grid-cols-1 sheet-grid-row gap-x-3 gap-y-5">
                {/* Roles fieldset */}
                <fieldset className="min-w-0 m-0 p-0 border-0">
                  <legend className="text-xs font-medium text-[var(--text)] mb-2 block">Roles</legend>
                  <div className="flex flex-wrap gap-2">
                    {(['user', 'host'] as DirectoryUserRole[]).map((r) => {
                      const isSel = mobileDraft.roles.includes(r);
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => toggleDraftRole(r)}
                          className={`pm-chip capitalize ${isSel ? 'pm-chip--selected' : ''}`}
                        >
                          {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{r === 'user' ? 'User' : 'Host'}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Status fieldset */}
                <fieldset className="min-w-0 m-0 p-0 border-0">
                  <legend className="text-xs font-medium text-[var(--text)] mb-2 block">Status</legend>
                  <div className="flex flex-wrap gap-2">
                    {(['active', 'blocked'] as DirectoryUserStatus[]).map((st) => {
                      const isSel = mobileDraft.statuses.includes(st);
                      return (
                        <button
                          key={st}
                          type="button"
                          onClick={() => toggleDraftStatus(st)}
                          className={`pm-chip capitalize ${isSel ? 'pm-chip--selected' : ''}`}
                        >
                          {isSel && <Check className="w-3.5 h-3.5 shrink-0" />}
                          <span>{st === 'active' ? 'Active' : 'Blocked'}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>
              </div>

              {/* Row 2: Phone and Spots Owned (2 cols side by side, 1 col if sheet inner width < 340px) */}
              <div className="grid grid-cols-1 sheet-grid-row gap-x-3 gap-y-5">
                {/* Phone */}
                <div className="min-w-0 flex flex-col">
                  <label htmlFor="mobile-filter-phone" className="text-xs font-medium text-[var(--text)] mb-1.5 block">
                    Phone
                  </label>
                  <select
                    id="mobile-filter-phone"
                    value={mobileDraft.phoneVerified}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, phoneVerified: e.target.value as any })}
                    aria-label="Filter by phone verification"
                    className="pm-select text-base sm:text-xs"
                  >
                    <option value="any">Phone: Any</option>
                    <option value="yes">Phone: Verified</option>
                    <option value="no">Phone: Not verified</option>
                  </select>
                </div>

                {/* Spots Owned */}
                <div className="min-w-0 flex flex-col">
                  <label htmlFor="mobile-filter-spots" className="text-xs font-medium text-[var(--text)] mb-1.5 block">
                    Spots Owned
                  </label>
                  <select
                    id="mobile-filter-spots"
                    value={mobileDraft.hasSpots}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, hasSpots: e.target.value as any })}
                    aria-label="Filter by spots owned"
                    className="pm-select text-base sm:text-xs"
                  >
                    <option value="any">Any</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>

              {/* Row 3: Joined Date Range */}
              <div className="min-w-0 flex flex-col">
                <label className="text-xs font-medium text-[var(--text)] mb-1.5 block">
                  Joined Date Range
                </label>
                <div className="grid grid-cols-2 gap-3 min-w-0">
                  <input
                    type="date"
                    value={mobileDraft.joinedFrom}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, joinedFrom: e.target.value })}
                    aria-label="Joined from date"
                    className="pm-input text-base sm:text-xs"
                  />
                  <input
                    type="date"
                    value={mobileDraft.joinedTo}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, joinedTo: e.target.value })}
                    aria-label="Joined to date"
                    className="pm-input text-base sm:text-xs"
                  />
                </div>
                {draftDateError && (
                  <span className="pm-field-error mt-1.5 block">
                    &apos;From&apos; must be before &apos;To&apos;
                  </span>
                )}
              </div>

              {/* Row 4: Bookings Count Range */}
              <div className="min-w-0 flex flex-col">
                <label className="text-xs font-medium text-[var(--text)] mb-1.5 block">
                  Bookings Count Range
                </label>
                <div className="grid grid-cols-2 gap-3 min-w-0">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={mobileDraft.minBookings}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, minBookings: e.target.value })}
                    aria-label="Minimum bookings"
                    className="pm-input text-base sm:text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={mobileDraft.maxBookings}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, maxBookings: e.target.value })}
                    aria-label="Maximum bookings"
                    className="pm-input text-base sm:text-xs"
                  />
                </div>
                {draftBookingsError && (
                  <span className="pm-field-error mt-1.5 block">
                    Min can&apos;t be higher than max
                  </span>
                )}
              </div>
            </div>

            {/* Sticky Footer: "Clear all" and "Apply Filters" side by side, equal width, 44px high */}
            <div
              className="px-4 sm:px-5 pt-3 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0 flex items-center gap-3 sticky bottom-0"
              style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
            >
              <button
                type="button"
                onClick={() => {
                  handleClearAll();
                  closeMobileSheet();
                }}
                className="pm-btn-secondary-pill flex-1"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={handleApplyMobileFilters}
                disabled={draftBookingsError || draftDateError}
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

      {/* 6. Detail Drawer: Full screen under 640px with sticky header and footer, horizontal tabs */}
      {selectedUserId && (() => {
        const drawer = (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <div
              className="fixed inset-0 pm-overlay transition-opacity"
              onClick={closeUserDrawer}
            />

          <div className="fixed inset-0 sm:inset-y-0 sm:right-0 sm:left-auto flex max-w-full">
            <div className="pm-drawer w-full sm:w-[540px] sm:max-w-xl flex flex-col h-full max-h-[100dvh]">
              {/* Sticky Drawer Header: 44px close target */}
              <div className="p-4 sm:p-5 border-b border-[var(--hairline)] flex items-center justify-between bg-[var(--card-solid)] shrink-0 sticky top-0 z-10">
                {isDetailLoading ? (
                  <div className="flex items-center gap-3 min-w-0 animate-pulse flex-1">
                    <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-[var(--input)] shrink-0" />
                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="h-4 bg-[var(--input)] rounded w-36" />
                      <div className="h-3 bg-[var(--input)] rounded w-48" />
                    </div>
                  </div>
                ) : userDetail ? (
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <Avatar id={userDetail.id} name={userDetail.name} size="drawer" />
                    <div className="min-w-0 flex-1">
                      <h3 className="text-sm sm:text-base font-bold text-[var(--text)] truncate">
                        {userDetail.name}
                      </h3>
                      <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[var(--text-muted)] font-mono flex-wrap">
                        <span>{userDetail.id}</span>
                        <span>·</span>
                        <span className="capitalize">{userDetail.role === 'host' ? 'Host' : 'User'}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="text-xs text-[var(--text-muted)] font-semibold">User Details</div>
                )}

                <button
                  type="button"
                  onClick={closeUserDrawer}
                  className="pm-btn-ghost-pill !min-w-[44px] !px-0 shrink-0 ml-2"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Tabs: Segmented track */}
              <div className="px-4 sm:px-5 py-2.5 border-b border-[var(--hairline)] bg-[var(--card-solid)] shrink-0">
                <div role="tablist" aria-label="User details tabs" className="pm-tabs-track no-scrollbar max-w-full">
                  {[
                    { id: 'overview' as const, label: 'Overview', count: null },
                    { id: 'bookings' as const, label: 'Bookings', count: bookingsTabCount },
                    { id: 'spots' as const, label: 'Parking Spots', count: spotsTabCount },
                  ].map((tab) => {
                    const isActive = drawerTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setDrawerTab(tab.id)}
                        className={`pm-tab ${isActive ? 'pm-tab--active' : ''}`}
                      >
                        <span>{tab.label}</span>
                        {tab.count !== null && (
                          <span className="pm-tab-count">{tab.count}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scrollable Drawer Content */}
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs overscroll-contain">
                {isDetailLoading && !userDetail ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-24 bg-[var(--input)] rounded-xl" />
                    <div className="h-32 bg-[var(--input)] rounded-xl" />
                    <div className="grid grid-cols-3 gap-3">
                      <div className="h-16 bg-[var(--input)] rounded-lg" />
                      <div className="h-16 bg-[var(--input)] rounded-lg" />
                      <div className="h-16 bg-[var(--input)] rounded-lg" />
                    </div>
                  </div>
                ) : detailError && !userDetail ? (
                  <div className="pm-inner p-6 text-center text-xs space-y-3">
                    <AlertCircle className="w-8 h-8 text-[var(--bad)] mx-auto" />
                    <p className="font-semibold text-sm text-[var(--text)]">{detailError}</p>
                    <button
                      type="button"
                      onClick={() => refetchDetail()}
                      className="pm-btn-primary-pill"
                    >
                      Retry
                    </button>
                  </div>
                ) : userDetail ? (
                  <>
                    {/* TAB 1: OVERVIEW */}
                    {drawerTab === 'overview' && (
                      <div className="space-y-4">
                        {/* Status banner */}
                        <div className={userDetail.status === 'blocked' ? 'pm-alert-bad justify-between' : 'pm-inner p-3 flex items-center justify-between gap-3'}>
                          <StatusIndicator
                            label={`Account ${userDetail.status}`}
                            tone={userDetail.status === 'blocked' ? 'bad' : 'ok'}
                            className="font-bold text-xs capitalize"
                          />
                          <span className="text-[11px] font-mono text-[var(--text-muted)]">
                            ID: {userDetail.id}
                          </span>
                        </div>

                        {/* Summary Metrics Cards */}
                        <div className="grid grid-cols-3 gap-2.5">
                          <div className="pm-inner p-3 text-center">
                            <span className="text-[11px] text-[var(--text-subtle)] block">Bookings</span>
                            <span className="text-base font-bold text-[var(--text)] font-mono">
                              {userDetail.totalBookings}
                            </span>
                          </div>
                          <div className="pm-inner p-3 text-center">
                            <span className="text-[11px] text-[var(--text-subtle)] block">Spots Owned</span>
                            <span className="text-base font-bold text-[var(--text)] font-mono">
                              {spotsTabCount}
                            </span>
                          </div>
                          <div className="pm-inner p-3 text-center">
                            <span className="text-[11px] text-[var(--text-subtle)] block">Rating</span>
                            <span className="text-base font-bold text-[var(--warn)] font-mono flex items-center justify-center gap-1">
                              {userDetail.rating !== null ? (
                                <>
                                  <Star className="w-3.5 h-3.5 fill-current" />
                                  <span>{userDetail.rating.toFixed(1)}</span>
                                </>
                              ) : (
                                <span className="text-xs text-[var(--text-subtle)] font-normal">N/A</span>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Profile Info */}
                        <div className="pm-inner p-3.5 space-y-2.5">
                          <h4 className="text-xs font-bold text-[var(--text)] uppercase tracking-wider">
                            Profile Information
                          </h4>
                          <div className="space-y-2 text-xs divide-y divide-[var(--hairline)]">
                            <div className="flex items-center justify-between py-1 gap-2">
                              <span className="text-[var(--text-subtle)] shrink-0">Email</span>
                              <span className="font-mono text-[var(--text)] truncate max-w-[240px]">{userDetail.email}</span>
                            </div>
                            <div className="flex items-center justify-between py-1 gap-2">
                              <span className="text-[var(--text-subtle)] shrink-0">Mobile</span>
                              <span className="font-mono text-[var(--text)]">{userDetail.mobile || '-'}</span>
                            </div>
                            <div className="flex items-center justify-between py-1 gap-2">
                              <span className="text-[var(--text-subtle)] shrink-0">Phone Verification</span>
                              {userDetail.phoneVerified ? (
                                <StatusIndicator label="Verified" tone="ok" className="text-[11px]" />
                              ) : (
                                <StatusIndicator label="Not verified" tone="neutral" className="text-[11px]" />
                              )}
                            </div>
                            <div className="flex items-center justify-between py-1 gap-2">
                              <span className="text-[var(--text-subtle)] shrink-0">Joined Date</span>
                              <span className="font-mono text-[var(--text)]">{userDetail.joinedDate}</span>
                            </div>
                            <div className="flex items-center justify-between py-1 gap-2">
                              <span className="text-[var(--text-subtle)] shrink-0">User Role</span>
                              <span className="capitalize font-semibold text-[var(--text)]">
                                {userDetail.role === 'host' ? 'Host' : 'Driver / User'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* TAB 2: BOOKINGS */}
                    {drawerTab === 'bookings' && (
                      <div className="space-y-3">
                        {isBookingsLoading && bookingsData.length === 0 ? (
                          <div className="space-y-2 animate-pulse">
                            {Array.from({ length: 3 }).map((_, i) => (
                              <div key={i} className="h-16 bg-[var(--input)] rounded-lg" />
                            ))}
                          </div>
                        ) : bookingsError ? (
                          <div className="pm-inner p-4 text-center text-xs space-y-2">
                            <AlertCircle className="w-6 h-6 text-[var(--bad)] mx-auto" />
                            <p className="font-semibold text-xs text-[var(--text)]">{bookingsError}</p>
                          </div>
                        ) : bookingsData.length === 0 ? (
                          <div className="pm-inner p-8 text-center text-xs text-[var(--text-muted)]">
                            No bookings found for this user account.
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {bookingsData.map((b) => (
                              <div
                                key={b.id}
                                className="pm-inner p-3 space-y-1.5 min-w-0"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-mono font-bold text-xs text-[var(--text)]">
                                        {b.id}
                                      </span>
                                      <span className="text-[11px] text-[var(--text-subtle)]">·</span>
                                      <span className="text-xs text-[var(--text)] font-semibold truncate block">
                                        {b.spotTitle}
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-[var(--text-subtle)] block truncate mt-0.5">
                                      {b.bookingDate} · {b.startTime} - {b.endTime}
                                    </span>
                                  </div>
                                  <StatusIndicator
                                    label={b.status}
                                    tone={
                                      b.status === 'active' || b.status === 'completed'
                                        ? 'ok'
                                        : b.status === 'cancelled'
                                        ? 'bad'
                                        : b.status === 'upcoming'
                                        ? 'info'
                                        : 'neutral'
                                    }
                                    className="capitalize shrink-0"
                                  />
                                </div>
                                <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--hairline)] font-mono">
                                  <span>{b.vehicleNumber ? `Vehicle: ${b.vehicleNumber}` : 'Reserved bay'}</span>
                                  <span className="font-bold text-[var(--text)]">{formatINR(b.totalAmount)}</span>
                                </div>
                              </div>
                            ))}

                            {bookingsTotalPages > 1 && (
                              <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-muted)]">
                                <span>
                                  Page {bookingsPage} of {bookingsTotalPages}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setBookingsPage((p) => Math.max(1, p - 1))}
                                    disabled={bookingsPage === 1}
                                    className="pm-btn-secondary-pill"
                                  >
                                    Previous
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBookingsPage((p) => Math.min(bookingsTotalPages, p + 1))}
                                    disabled={bookingsPage >= bookingsTotalPages}
                                    className="pm-btn-secondary-pill"
                                  >
                                    Next
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TAB 3: SPOTS */}
                    {drawerTab === 'spots' && (
                      <div className="space-y-3">
                        {isSpotsLoading && spotsData.length === 0 ? (
                          <div className="space-y-2 animate-pulse">
                            {Array.from({ length: 2 }).map((_, i) => (
                              <div key={i} className="h-16 bg-[var(--input)] rounded-lg" />
                            ))}
                          </div>
                        ) : spotsError ? (
                          <div className="pm-inner p-4 text-center text-xs space-y-2">
                            <AlertCircle className="w-6 h-6 text-[var(--bad)] mx-auto" />
                            <p className="font-semibold text-xs text-[var(--text)]">{spotsError}</p>
                          </div>
                        ) : spotsData.length === 0 ? (
                          <div className="pm-inner p-8 text-center text-xs text-[var(--text-muted)]">
                            No parking spots registered under this host account.
                          </div>
                        ) : (
                          <div className="space-y-2.5">
                            {spotsData.map((s) => (
                              <div
                                key={s.id}
                                className="pm-inner p-3 space-y-1.5 min-w-0"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                      <Building2 className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                                      <span className="font-bold text-xs text-[var(--text)] truncate block">
                                        {s.title}
                                      </span>
                                    </div>
                                    <span className="text-[11px] text-[var(--text-subtle)] block break-words mt-0.5">
                                      {s.address}, {s.city}
                                    </span>
                                  </div>
                                  <StatusIndicator
                                    label={s.verificationStatus}
                                    tone={
                                      s.verificationStatus === 'approved'
                                        ? 'ok'
                                        : s.verificationStatus === 'rejected'
                                        ? 'bad'
                                        : 'warn'
                                    }
                                    className="capitalize shrink-0"
                                  />
                                </div>
                                <div className="flex items-center justify-between text-xs text-[var(--text-muted)] pt-1 border-t border-[var(--hairline)] font-mono">
                                  <span>{formatINR(s.pricePerHour)}/hr</span>
                                  <span className={s.isLive ? 'text-[var(--ok)] font-semibold' : 'text-[var(--text-subtle)]'}>
                                    {s.isLive ? 'Live on App' : 'Not Live'}
                                  </span>
                                </div>
                              </div>
                            ))}

                            {spotsTotalPages > 1 && (
                              <div className="flex items-center justify-between pt-2 text-xs text-[var(--text-muted)]">
                                <span>
                                  Page {spotsPage} of {spotsTotalPages}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSpotsPage((p) => Math.max(1, p - 1))}
                                    disabled={spotsPage === 1}
                                    className="pm-btn-secondary-pill"
                                  >
                                    Previous
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSpotsPage((p) => Math.min(spotsTotalPages, p + 1))}
                                    disabled={spotsPage >= spotsTotalPages}
                                    className="pm-btn-secondary-pill"
                                  >
                                    Next
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              {/* Sticky Drawer Footer: Close and Block buttons stack full width under 400px */}
              {userDetail && (
                <div
                  className="p-4 sm:p-5 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0 flex flex-col min-[400px]:flex-row items-stretch min-[400px]:items-center justify-between gap-3 sticky bottom-0 z-10"
                  style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
                >
                  <div className="text-xs text-[var(--text-muted)] font-mono truncate">
                    User: <strong>{userDetail.id}</strong>
                  </div>

                  <div className="flex flex-col min-[400px]:flex-row items-stretch min-[400px]:items-center gap-2">
                    <button
                      type="button"
                      onClick={closeUserDrawer}
                      className="pm-btn-secondary-pill w-full min-[400px]:w-auto"
                    >
                      Close
                    </button>

                    {userDetail.status === 'blocked' ? (
                      <button
                        type="button"
                        onClick={() => {
                          setUserToToggle({
                            id: userDetail.id,
                            name: userDetail.name,
                            email: userDetail.email,
                            mobile: userDetail.mobile,
                            role: userDetail.role,
                            status: userDetail.status,
                            joinedDate: userDetail.joinedDate,
                            totalBookings: userDetail.totalBookings,
                            totalSpotsOwned: userDetail.totalSpotsOwned,
                            phoneVerified: userDetail.phoneVerified,
                            rating: userDetail.rating,
                          });
                          setBlockReason('');
                          setBlockDialogOpen(true);
                        }}
                        disabled={currentUser?.userId === userDetail.id || updateStatusMutation.isPending}
                        title={currentUser?.userId === userDetail.id ? "You can't block your own account" : undefined}
                        className="pm-btn-primary-pill w-full min-[400px]:w-auto"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Unblock User</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setUserToToggle({
                            id: userDetail.id,
                            name: userDetail.name,
                            email: userDetail.email,
                            mobile: userDetail.mobile,
                            role: userDetail.role,
                            status: userDetail.status,
                            joinedDate: userDetail.joinedDate,
                            totalBookings: userDetail.totalBookings,
                            totalSpotsOwned: userDetail.totalSpotsOwned,
                            phoneVerified: userDetail.phoneVerified,
                            rating: userDetail.rating,
                          });
                          setBlockReason('');
                          setBlockDialogOpen(true);
                        }}
                        disabled={currentUser?.userId === userDetail.id || updateStatusMutation.isPending}
                        title={currentUser?.userId === userDetail.id ? "You can't block your own account" : undefined}
                        className="pm-btn-destructive-pill w-full min-[400px]:w-auto"
                      >
                        <Ban className="w-4 h-4" />
                        <span>Block User</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        );
        return typeof document !== 'undefined' ? createPortal(drawer, document.body) : drawer;
      })()}

      {/* 7. Block / Unblock Modal Dialog: Width min(100% - 2rem, 28rem), full-width textarea, buttons wrap onto 2 rows under 360px */}
      {blockDialogOpen && userToToggle && (() => {
        const closeBlockDialog = () => {
          if (updateStatusMutation.isPending) return;
          setBlockDialogOpen(false);
          setUserToToggle(null);
          setBlockActionError(null);
        };
        const blockModal = (
          <div
            className="fixed inset-0 z-[60] pm-overlay flex items-center justify-center p-4 sm:p-6"
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="block-user-dialog-title"
              className="pm-dialog w-[min(calc(100vw-2rem),28rem)] max-w-md max-h-[min(90vh,calc(100dvh-2rem))] sm:max-h-[min(90vh,calc(100dvh-3rem))] rounded-3xl flex flex-col overflow-hidden"
            >
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1 overscroll-contain">
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-[14px] flex items-center justify-center shrink-0 ${
                      userToToggle.status === 'blocked'
                        ? 'bg-[var(--ok-bg)] text-[var(--ok)]'
                        : 'bg-[var(--bad-bg)] text-[var(--bad)]'
                    }`}
                  >
                    {userToToggle.status === 'blocked' ? (
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    ) : (
                      <Ban className="w-5 h-5" aria-hidden="true" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 id="block-user-dialog-title" className="text-sm font-bold text-[var(--text)] break-words">
                      {userToToggle.status === 'blocked'
                        ? `Unblock ${userToToggle.name}?`
                        : `Block ${userToToggle.name}?`}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-1 break-words">
                      {userToToggle.status === 'blocked'
                        ? `Restore access for ${userToToggle.name} (${userToToggle.mobile || '-'}) to make bookings and host parking bays.`
                        : `Suspend account access for ${userToToggle.name}. The user will be logged out and cannot make new reservations.`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeBlockDialog}
                    disabled={updateStatusMutation.isPending}
                    aria-label="Close block confirmation dialog"
                    className="pm-btn-ghost-pill !p-0 !w-[44px] !min-h-[44px] -mr-2 -mt-2 shrink-0"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                {blockActionError && (
                  <div className="pm-alert-bad items-start">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <span className="break-words">{blockActionError}</span>
                  </div>
                )}

                {userToToggle.status === 'active' && (
                  <div>
                    <label
                      htmlFor="block-user-reason"
                      className="text-xs font-semibold text-[var(--text)] block mb-1.5"
                    >
                      Suspension Reason <span className="text-[var(--bad)]">*</span>
                    </label>
                    <textarea
                      id="block-user-reason"
                      value={blockReason}
                      onChange={(e) => setBlockReason(e.target.value)}
                      maxLength={500}
                      placeholder="State the reason for account suspension (maximum 500 characters)..."
                      className="pm-textarea h-24 resize-none"
                    />
                    <span className="text-[11px] text-[var(--text-subtle)] font-mono block text-right mt-1">
                      {blockReason.length}/500
                    </span>
                  </div>
                )}
              </div>

              {/* Buttons: Wrap onto two rows under 360px */}
              <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-3 flex flex-col min-[360px]:flex-row items-stretch min-[360px]:items-center justify-end gap-2 border-t border-[var(--hairline)] bg-[var(--card-solid)] shrink-0">
                <button
                  type="button"
                  onClick={closeBlockDialog}
                  disabled={updateStatusMutation.isPending}
                  className="pm-btn-ghost-pill w-full min-[360px]:w-auto"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleToggleStatus}
                  disabled={
                    updateStatusMutation.isPending ||
                    (userToToggle.status === 'active' && !blockReason.trim())
                  }
                  className={`w-full min-[360px]:w-auto ${
                    userToToggle.status === 'blocked'
                      ? 'pm-btn-primary'
                      : 'pm-btn-destructive'
                  }`}
                >
                  {updateStatusMutation.isPending ? (
                    <span className="w-3.5 h-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : userToToggle.status !== 'blocked' ? (
                    <Ban className="w-4 h-4" aria-hidden="true" />
                  ) : null}
                  <span>
                    {userToToggle.status === 'blocked' ? 'Confirm Unblock' : 'Confirm Suspension'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
        return typeof document !== 'undefined' ? createPortal(blockModal, document.body) : blockModal;
      })()}
    </div>
  );
};
