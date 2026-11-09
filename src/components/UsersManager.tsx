import React, { useState, useMemo, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import {
  AdminDirectoryUser,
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
  const pageSize = 10;

  // Validation
  const minVal = minBookings !== '' ? Number(minBookings) : NaN;
  const maxVal = maxBookings !== '' ? Number(maxBookings) : NaN;
  const bookingsValidationError = !isNaN(minVal) && !isNaN(maxVal) && minVal > maxVal;
  const dateValidationError = Boolean(joinedFrom && joinedTo && joinedFrom > joinedTo);
  const isInputValid = !bookingsValidationError && !dateValidationError;

  // Applied filters state (only committed after 400ms debounce or mobile Apply)
  const [appliedFilters, setAppliedFilters] = useState<{
    search: string;
    roles: DirectoryUserRole[];
    statuses: DirectoryUserStatus[];
    phoneVerified: 'any' | 'yes' | 'no';
    hasSpots: 'any' | 'yes' | 'no';
    joinedFrom: string;
    joinedTo: string;
    minBookings?: number;
    maxBookings?: number;
  }>(() => ({
    search: (initialParams.get('search') || '').trim(),
    roles: initialRoles,
    statuses: initialStatuses,
    phoneVerified: initialPhoneVerified,
    hasSpots: initialHasSpots,
    joinedFrom: initialParams.get('joinedFrom') || '',
    joinedTo: initialParams.get('joinedTo') || '',
    minBookings: initialParams.get('minBookings') ? parseInt(initialParams.get('minBookings')!, 10) : undefined,
    maxBookings: initialParams.get('maxBookings') ? parseInt(initialParams.get('maxBookings')!, 10) : undefined,
  }));

  // Shared 400ms debounce: commits all UI filter changes as one request and resets page to 1
  const isFirstMountRef = useRef(true);
  useEffect(() => {
    if (isFirstMountRef.current) {
      isFirstMountRef.current = false;
      return;
    }

    if (!isInputValid) {
      // Don't send invalid or half-typed input. Keep showing last result.
      return;
    }

    const timer = setTimeout(() => {
      setAppliedFilters((prev) => {
        const next = {
          search: searchInput.trim(),
          roles: selectedRoles,
          statuses: selectedStatuses,
          phoneVerified: phoneVerifiedFilter,
          hasSpots: hasSpotsFilter,
          joinedFrom,
          joinedTo,
          minBookings: !isNaN(minVal) && minVal >= 0 ? Math.floor(minVal) : undefined,
          maxBookings: !isNaN(maxVal) && maxVal >= 0 ? Math.floor(maxVal) : undefined,
        };

        const changed =
          prev.search !== next.search ||
          JSON.stringify(prev.roles) !== JSON.stringify(next.roles) ||
          JSON.stringify(prev.statuses) !== JSON.stringify(next.statuses) ||
          prev.phoneVerified !== next.phoneVerified ||
          prev.hasSpots !== next.hasSpots ||
          prev.joinedFrom !== next.joinedFrom ||
          prev.joinedTo !== next.joinedTo ||
          prev.minBookings !== next.minBookings ||
          prev.maxBookings !== next.maxBookings;

        if (changed) {
          setCurrentPage(1);
          return next;
        }
        return prev;
      });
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
    isInputValid,
    minVal,
    maxVal,
  ]);

  // Combined applied query for React Query
  const appliedQuery: AdminUsersQuery = useMemo(() => ({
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
    page: currentPage,
    limit: pageSize,
  }), [appliedFilters, sortBy, sortOrder, currentPage, pageSize]);

  // URL sync via replaceState (does not trigger network requests)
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
    if (appliedFilters.minBookings !== undefined) params.set('minBookings', appliedFilters.minBookings.toString());
    if (appliedFilters.maxBookings !== undefined) params.set('maxBookings', appliedFilters.maxBookings.toString());

    params.set('sortBy', sortBy);
    params.set('sortOrder', sortOrder);

    if (currentPage > 1) params.set('page', currentPage.toString());

    const newQuery = params.toString();
    const newUrl = `${window.location.pathname}${newQuery ? `?${newQuery}` : ''}`;
    window.history.replaceState(null, '', newUrl);
  }, [appliedFilters, sortBy, sortOrder, currentPage]);

  // ---------------------------------------------------------------------------
  // Data Fetching via React Query hooks
  // ---------------------------------------------------------------------------
  const {
    data: listResponse,
    isLoading: isListInitialLoading,
    isFetching: isListFetching,
    error: listQueryError,
    refetch: refetchList,
  } = useAdminUsersList(appliedQuery);

  const usersList = listResponse?.data || [];
  const totalPages = listResponse?.totalPages || 1;
  const totalCount = listResponse?.total || 0;
  const summary = listResponse?.summary || { total: totalCount, active: 0, blocked: 0 };
  const isInitialSkeleton = isListInitialLoading && !listResponse;

  // Page clamping: if response page > totalPages, set page to last valid page once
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
  };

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

    if (isMobileFiltersOpen) {
      closeMobileSheet();
    }
  };

  // Detail Drawer state & hooks
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'bookings' | 'spots'>('overview');
  const [bookingsPage, setBookingsPage] = useState<number>(1);

  const {
    data: userDetail,
    isLoading: isDetailLoading,
    error: detailErrorRaw,
    refetch: refetchDetail,
  } = useAdminUser(selectedUserId);

  const {
    data: bookingsResponse,
    isLoading: isBookingsLoading,
    error: bookingsErrorRaw,
  } = useAdminUserBookings(selectedUserId, bookingsPage, drawerTab === 'bookings');

  const {
    data: spotsResponse,
    isLoading: isSpotsLoading,
    error: spotsErrorRaw,
  } = useAdminUserSpots(selectedUserId, drawerTab === 'spots');

  const bookingsData = bookingsResponse?.data || [];
  const bookingsTotalPages = bookingsResponse?.totalPages || 1;
  const bookingsTotal = bookingsResponse?.total ?? (bookingsResponse?.data ? bookingsResponse.data.length : 0);
  const spotsData = spotsResponse || [];

  const bookingsTabCount = bookingsTotal !== null ? bookingsTotal : userDetail?.totalBookings ?? 0;
  const spotsTabCount = spotsData.length > 0 ? spotsData.length : userDetail?.totalSpotsOwned ?? 0;

  const detailError = detailErrorRaw
    ? (detailErrorRaw as any)?.response?.data?.message || (detailErrorRaw as any)?.message || 'Failed to load user details.'
    : null;
  const bookingsError = bookingsErrorRaw
    ? (bookingsErrorRaw as any)?.response?.data?.message || (bookingsErrorRaw as any)?.message || 'Failed to load bookings.'
    : null;
  const spotsError = spotsErrorRaw
    ? (spotsErrorRaw as any)?.response?.data?.message || (spotsErrorRaw as any)?.message || 'Failed to load parking spots.'
    : null;

  // Block/Unblock dialog & mutation
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [userToToggle, setUserToToggle] = useState<AdminDirectoryUser | null>(null);
  const [blockReason, setBlockReason] = useState('');
  const [blockActionError, setBlockActionError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const updateStatusMutation = useUpdateUserStatus();

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 4000);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleToggleStatus = async () => {
    if (!userToToggle) return;
    setBlockActionError(null);

    const newStatus: DirectoryUserStatus = userToToggle.status === 'blocked' ? 'active' : 'blocked';
    const reasonToSend = newStatus === 'blocked' ? blockReason.trim() : undefined;

    try {
      await updateStatusMutation.mutateAsync({
        id: userToToggle.id,
        status: newStatus,
        reason: reasonToSend,
      });

      setToastMessage(
        newStatus === 'blocked'
          ? `Account for ${userToToggle.name} has been blocked.`
          : `Account for ${userToToggle.name} has been unblocked.`
      );
      setBlockDialogOpen(false);
      setBlockReason('');
      setUserToToggle(null);
    } catch (err: any) {
      setBlockActionError(formatBlockErrorMessage(err));
    }
  };

  const toggleRole = (role: DirectoryUserRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const toggleStatus = (st: DirectoryUserStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(st) ? prev.filter((s) => s !== st) : [...prev, st]
    );
  };

  const toggleDraftRole = (role: DirectoryUserRole) => {
    if (!mobileDraft) return;
    const roles = mobileDraft.roles.includes(role)
      ? mobileDraft.roles.filter((r) => r !== role)
      : [...mobileDraft.roles, role];
    setMobileDraft({ ...mobileDraft, roles });
  };

  const toggleDraftStatus = (st: DirectoryUserStatus) => {
    if (!mobileDraft) return;
    const statuses = mobileDraft.statuses.includes(st)
      ? mobileDraft.statuses.filter((s) => s !== st)
      : [...mobileDraft.statuses, st];
    setMobileDraft({ ...mobileDraft, statuses });
  };

  const handleSortChange = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortOrder('desc');
    }
  };

  const getSortAria = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortBy !== field) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  const renderStatusBadge = (st: string) => {
    if (st === 'active') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
          Active
        </span>
      );
    }
    if (st === 'blocked') {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]">
          Blocked
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
        {st}
      </span>
    );
  };

  const renderRoleBadge = (role: string) => {
    const isHost = role === 'host';
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
          isHost
            ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]'
            : 'bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--accent-subtle)]'
        }`}
      >
        {isHost ? 'Host' : 'User'}
      </span>
    );
  };

  const activeFiltersCount =
    (appliedFilters.search ? 1 : 0) +
    appliedFilters.roles.length +
    appliedFilters.statuses.length +
    (appliedFilters.phoneVerified !== 'any' ? 1 : 0) +
    (appliedFilters.hasSpots !== 'any' ? 1 : 0) +
    (appliedFilters.joinedFrom ? 1 : 0) +
    (appliedFilters.joinedTo ? 1 : 0) +
    (appliedFilters.minBookings !== undefined ? 1 : 0) +
    (appliedFilters.maxBookings !== undefined ? 1 : 0);

  const showingStart = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const showingEnd = Math.min(currentPage * pageSize, totalCount);

  // Format list error
  const listErrorMessage = listQueryError
    ? (listQueryError as any)?.response?.status === 403
      ? "You don't have permission to view the user directory"
      : (listQueryError as any)?.response?.data?.message || (listQueryError as any)?.message || 'Failed to load user directory.'
    : null;

  return (
    <div ref={containerRef} className="@container space-y-4 w-full min-w-0 max-w-full">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2.5 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-xl text-xs sm:text-sm animate-in slide-in-from-top-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-[var(--status-success)] shrink-0" />
          <span>{toastMessage}</span>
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

      {/* 1. Page Header */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-wrap items-start sm:items-center justify-between gap-3.5 transition-colors">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-bold text-[var(--text)] flex items-center gap-2 flex-wrap">
            <Users className="w-5 h-5 text-[var(--text-subtle)] shrink-0" />
            <span>Customer & Host Directory</span>
            {!isRealApi('users') && (
              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                Demo data
              </span>
            )}
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Directory of registered drivers, parking spot hosts, and verified property managers.
          </p>
        </div>

        {/* Directory Metrics */}
        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{summary.total}</span> Total Registered
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{summary.active}</span> Active
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{summary.blocked}</span> Blocked
          </div>
        </div>
      </div>

      {/* 2. Filter Controls Container */}
      <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-3.5 transition-colors w-full min-w-0">
        {/* Search Bar */}
        <div className="relative w-full min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, mobile, or GUID..."
            aria-label="Search users"
            className="w-full min-h-[44px] pl-10 pr-10 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl text-xs text-[var(--text)] placeholder-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] transition-colors"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[var(--text-subtle)] hover:text-[var(--text)] rounded cursor-pointer"
              aria-label="Clear search input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Compact Bar (< 768px): Filter button & Mobile Sort */}
        {isCompact && (
          <div className="flex items-center gap-2 pt-1 w-full min-w-0">
            <button
              type="button"
              onClick={openMobileSheet}
              className="flex-1 min-h-[40px] px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-2 hover:bg-[var(--surface)] transition-colors cursor-pointer"
              aria-label="Open filter options"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--accent)] text-[var(--on-accent)]">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                aria-label="Sort users by"
                className="min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none cursor-pointer"
              >
                <option value="joinedDate">Date Joined</option>
                <option value="name">Name</option>
                <option value="status">Status</option>
                <option value="totalBookings">Bookings</option>
              </select>

              <button
                type="button"
                onClick={() => setSortOrder((o) => (o === 'asc' ? 'desc' : 'asc'))}
                className="min-h-[40px] min-w-[40px] rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] flex items-center justify-center hover:bg-[var(--surface)] transition-colors cursor-pointer"
                aria-label={`Toggle sort order (currently ${sortOrder === 'asc' ? 'ascending' : 'descending'})`}
              >
                {sortOrder === 'asc' ? <ArrowUp className="w-4 h-4" /> : <ArrowDown className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {/* Full Desktop / Tablet Filter Controls (>= 768px) */}
        {!isCompact && (
          <div className="space-y-3.5 pt-1 w-full min-w-0">
            {/* Roles and Statuses Chip Rows */}
            <div className="flex flex-col gap-2.5 w-full min-w-0">
              {/* Role Filter Chips */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-[var(--text-subtle)] font-medium shrink-0">Role:</span>
                <div className="flex flex-wrap items-center gap-1">
                  {(['user', 'host'] as DirectoryUserRole[]).map((r) => {
                    const isSel = selectedRoles.includes(r);
                    return (
                      <button
                        key={r}
                        type="button"
                        onClick={() => toggleRole(r)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium border capitalize transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                            : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {r === 'user' ? 'User' : 'Host'}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Status Filter Chips */}
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-[var(--text-subtle)] font-medium shrink-0">Status:</span>
                <div className="flex flex-wrap items-center gap-1">
                  {(['active', 'blocked'] as DirectoryUserStatus[]).map((st) => {
                    const isSel = selectedStatuses.includes(st);
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => toggleStatus(st)}
                        className={`px-2.5 py-1 rounded text-[11px] font-medium border capitalize transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                            : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                        }`}
                      >
                        {st === 'active' ? 'Active' : 'Blocked'}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Responsive Grid: 4 cells with NO gaps (1 col <480px, 2 cols <900px, 4 cols >=900px) */}
            <div className={`grid ${gridColsClass} gap-2.5 items-start w-full min-w-0`}>
              {/* Cell 1: Phone Verification */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium mb-1 block">
                  Phone
                </label>
                <select
                  value={phoneVerifiedFilter}
                  onChange={(e) => setPhoneVerifiedFilter(e.target.value as any)}
                  aria-label="Filter by phone verification"
                  className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  <option value="any">Phone: Any</option>
                  <option value="yes">Phone: Verified</option>
                  <option value="no">Phone: Not verified</option>
                </select>
              </div>

              {/* Cell 2: Spots Owned */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium mb-1 block">
                  Spots Owned
                </label>
                <select
                  value={hasSpotsFilter}
                  onChange={(e) => setHasSpotsFilter(e.target.value as any)}
                  aria-label="Filter by spots owned"
                  className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
                >
                  <option value="any">Any</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>

              {/* Cell 3: Joined Date Range */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium mb-1 block">
                  Joined Date (From – To)
                </label>
                <div className="grid grid-cols-2 gap-1.5 w-full min-w-0">
                  <input
                    type="date"
                    value={joinedFrom}
                    onChange={(e) => setJoinedFrom(e.target.value)}
                    aria-label="Joined from date"
                    className="w-full min-w-0 min-h-[36px] px-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="date"
                    value={joinedTo}
                    onChange={(e) => setJoinedTo(e.target.value)}
                    aria-label="Joined to date"
                    className="w-full min-w-0 min-h-[36px] px-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                {dateValidationError && (
                  <span className="text-[11px] text-[var(--status-danger)] mt-1 block">
                    &apos;From&apos; must be before &apos;To&apos;
                  </span>
                )}
              </div>

              {/* Cell 4: Bookings Count Range */}
              <div className="w-full min-w-0 flex flex-col">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium mb-1 block">
                  Bookings Count (Min – Max)
                </label>
                <div className="grid grid-cols-2 gap-1.5 w-full min-w-0">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={minBookings}
                    onChange={(e) => setMinBookings(e.target.value)}
                    aria-label="Minimum bookings"
                    className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={maxBookings}
                    onChange={(e) => setMaxBookings(e.target.value)}
                    aria-label="Maximum bookings"
                    className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
                {bookingsValidationError && (
                  <span className="text-[11px] text-[var(--status-danger)] mt-1 block">
                    Min can&apos;t be higher than max
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Active Filter Chips & Result Counter */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs w-full min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5">
              <span className="text-[var(--text-muted)] font-medium">
                Showing <strong className="text-[var(--text)] tabular-nums">{showingStart}–{showingEnd}</strong> of{' '}
                <span className="tabular-nums">{summary.total}</span> users
              </span>
              {isListFetching && !isInitialSkeleton && (
                <span
                  className="inline-block w-3.5 h-3.5 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin ml-1 align-middle"
                  aria-hidden="true"
                  title="Updating list..."
                />
              )}
              <button
                type="button"
                onClick={() => refetchList()}
                disabled={isListFetching}
                aria-label="Refresh list"
                className="p-1 rounded text-[var(--text-subtle)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer disabled:opacity-50 ml-1"
                title="Refresh list"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${isListFetching ? 'animate-spin text-[var(--accent-text)]' : ''}`} />
              </button>
            </div>

            {/* Render Chips for Active Filters */}
            {appliedFilters.search && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Search: &ldquo;{appliedFilters.search}&rdquo;
                <button
                  type="button"
                  onClick={() => setSearchInput('')}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove search filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {appliedFilters.roles.map((r) => (
              <span
                key={r}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] capitalize"
              >
                Role: {r}
                <button
                  type="button"
                  onClick={() => toggleRole(r)}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label={`Remove role filter ${r}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {appliedFilters.statuses.map((st) => (
              <span
                key={st}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] capitalize"
              >
                Status: {st}
                <button
                  type="button"
                  onClick={() => toggleStatus(st)}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label={`Remove status filter ${st}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {appliedFilters.phoneVerified !== 'any' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Phone: {appliedFilters.phoneVerified === 'yes' ? 'Verified' : 'Not verified'}
                <button
                  type="button"
                  onClick={() => setPhoneVerifiedFilter('any')}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove phone verification filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {appliedFilters.hasSpots !== 'any' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Has spots: {appliedFilters.hasSpots}
                <button
                  type="button"
                  onClick={() => setHasSpotsFilter('any')}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove spots filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(appliedFilters.joinedFrom || appliedFilters.joinedTo) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] font-mono">
                Joined: {appliedFilters.joinedFrom || '…'} → {appliedFilters.joinedTo || '…'}
                <button
                  type="button"
                  onClick={() => {
                    setJoinedFrom('');
                    setJoinedTo('');
                  }}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove date range filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(appliedFilters.minBookings !== undefined || appliedFilters.maxBookings !== undefined) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] font-mono">
                Bookings: {appliedFilters.minBookings !== undefined ? appliedFilters.minBookings : '0'} –{' '}
                {appliedFilters.maxBookings !== undefined ? appliedFilters.maxBookings : '∞'}
                <button
                  type="button"
                  onClick={() => {
                    setMinBookings('');
                    setMaxBookings('');
                  }}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove bookings range filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          {activeFiltersCount > 0 && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--status-danger)] flex items-center gap-1 transition-colors cursor-pointer shrink-0 ml-auto"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear all filters</span>
            </button>
          )}
        </div>
      </div>

      {/* Error state */}
      {listErrorMessage && !listResponse && (
        <div className="p-8 text-center text-xs text-[var(--text-muted)] bg-[var(--surface)] rounded-xl border border-[var(--border)] space-y-3">
          <AlertCircle className="w-8 h-8 text-[var(--status-danger)] mx-auto" />
          <p className="font-semibold text-sm text-[var(--text)]">{listErrorMessage}</p>
          {(listQueryError as any)?.response?.status !== 403 && (
            <p className="text-[11px] text-[var(--text-muted)]">
              Please check your connection or try again.
            </p>
          )}
          <button
            type="button"
            onClick={() => refetchList()}
            className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 3. Results Section: Stacked Cards (< 768px) vs Table (>= 768px) */}
      {(!listErrorMessage || listResponse) && (
        <>
          {isCompact ? (
            /* Compact Stacked Cards (< 768px) */
            <div
              className={`space-y-3 w-full min-w-0 ${isListFetching ? 'opacity-60 transition-opacity' : ''}`}
              aria-busy={isListFetching}
            >
              {isInitialSkeleton ? (
                Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={i}
                    className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-3 animate-pulse"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div className="w-10 h-10 rounded-full bg-[var(--surface-2)] shrink-0" />
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="h-3.5 bg-[var(--surface-2)] rounded w-32" />
                          <div className="h-2.5 bg-[var(--surface-2)] rounded w-24" />
                        </div>
                      </div>
                      <div className="w-16 h-5 bg-[var(--surface-2)] rounded" />
                    </div>
                    <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)]">
                      <div className="h-8 bg-[var(--surface-2)] rounded" />
                      <div className="h-8 bg-[var(--surface-2)] rounded" />
                    </div>
                  </div>
                ))
              ) : usersList.length === 0 ? (
                <div className="p-8 text-center text-xs text-[var(--text-muted)] bg-[var(--surface)] rounded-xl border border-[var(--border)] space-y-3">
                  <Users className="w-8 h-8 text-[var(--text-subtle)] mx-auto opacity-50" />
                  <p className="font-semibold text-sm text-[var(--text)]">No matching users found</p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    No users match the selected filters or search query.
                  </p>
                  <button
                    type="button"
                    onClick={handleClearAll}
                    className="px-3.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-semibold hover:bg-[var(--surface)] transition-colors cursor-pointer"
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
                      onClick={() => setSelectedUserId(user.id)}
                      className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="w-10 h-10 rounded-full bg-[var(--surface-2)] text-[var(--text)] flex items-center justify-center font-bold text-sm shrink-0 uppercase border border-[var(--border)]">
                            {user.name.charAt(0)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <h4 className="text-sm font-bold text-[var(--text)] truncate">
                                {user.name}
                              </h4>
                              {user.rating !== null && (
                                <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--accent-text)]">
                                  <Star className="w-3 h-3 fill-current" />
                                  <span>{user.rating.toFixed(1)}</span>
                                </span>
                              )}
                              {isSelf && (
                                <span className="text-[10px] text-[var(--accent-text)] font-mono font-semibold">
                                  (You)
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[var(--text-muted)] truncate">{user.email}</p>
                          </div>
                        </div>
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {renderStatusBadge(user.status)}
                          {renderRoleBadge(user.role)}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-[var(--border)]">
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Phone</span>
                          <span className="font-mono text-[var(--text)] truncate block">{user.mobile || '-'}</span>
                          <div className="mt-0.5">
                            {user.phoneVerified ? (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[var(--status-success)]">
                                <CheckCircle2 className="w-3 h-3" />
                                Verified
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-medium text-[var(--text-muted)]">
                                <Clock className="w-3 h-3" />
                                Not verified
                              </span>
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Joined</span>
                          <span className="font-mono text-[var(--text)] block">{user.joinedDate}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Bookings</span>
                          <span className="font-semibold text-[var(--text)] tabular-nums">{user.totalBookings}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Spots Owned</span>
                          <span className="font-semibold text-[var(--text)] tabular-nums">{user.totalSpotsOwned}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUserToToggle(user);
                            setBlockReason('');
                            setBlockDialogOpen(true);
                          }}
                          disabled={isSelf || updateStatusMutation.isPending}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold border flex items-center gap-1.5 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                            user.status === 'blocked'
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                              : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
                          }`}
                        >
                          {user.status === 'blocked' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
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
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUserId(user.id);
                          }}
                          className="min-h-[36px] px-3 rounded-lg text-xs font-semibold bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] flex items-center gap-1 hover:bg-[var(--surface)] transition-colors cursor-pointer"
                        >
                          <span>Details</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            /* High-Density Desktop Table (>= 768px) */
            <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs transition-colors w-full min-w-0">
              <div className="overflow-x-auto">
                <table
                  className={`w-full text-left border-collapse text-xs ${isListFetching ? 'opacity-60 transition-opacity' : ''}`}
                  aria-busy={isListFetching}
                >
                  <thead>
                    <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider sticky top-0 z-10">
                      <th
                        className="py-3.5 px-4 cursor-pointer hover:text-[var(--text)] transition-colors select-none"
                        onClick={() => handleSortChange('name')}
                        aria-sort={getSortAria('name')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>User</span>
                          {sortBy === 'name' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th className="py-3.5 px-4">Role</th>
                      <th className="py-3.5 px-4">Phone</th>
                      <th className="py-3.5 px-4">Spots Owned</th>
                      <th
                        className="py-3.5 px-4 cursor-pointer hover:text-[var(--text)] transition-colors select-none"
                        onClick={() => handleSortChange('totalBookings')}
                        aria-sort={getSortAria('totalBookings')}
                      >
                        <div className="flex items-center gap-1.5">
                          <span>Bookings</span>
                          {sortBy === 'totalBookings' ? (
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--accent-text)]" />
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
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--accent-text)]" />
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
                            sortOrder === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[var(--accent-text)]" /> : <ArrowDown className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          ) : (
                            <ArrowUpDown className="w-3 h-3 opacity-40" />
                          )}
                        </div>
                      </th>
                      <th className="py-3.5 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {isInitialSkeleton ? (
                      Array.from({ length: 5 }).map((_, i) => (
                        <tr key={i} className="animate-pulse">
                          <td className="py-4 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-[var(--surface-2)] shrink-0" />
                              <div className="space-y-1.5 flex-1">
                                <div className="h-3.5 bg-[var(--surface-2)] rounded w-28" />
                                <div className="h-2.5 bg-[var(--surface-2)] rounded w-36" />
                              </div>
                            </div>
                          </td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-14" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-24" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-8" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-10" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-20" /></td>
                          <td className="py-4 px-4"><div className="h-4 bg-[var(--surface-2)] rounded w-16" /></td>
                          <td className="py-4 px-4 text-right"><div className="h-8 bg-[var(--surface-2)] rounded w-16 ml-auto" /></td>
                        </tr>
                      ))
                    ) : usersList.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-12 text-center text-xs text-[var(--text-muted)]">
                          <div className="space-y-3 max-w-sm mx-auto">
                            <Users className="w-8 h-8 text-[var(--text-subtle)] mx-auto opacity-50" />
                            <p className="font-semibold text-sm text-[var(--text)]">No matching users found</p>
                            <p className="text-[11px] text-[var(--text-muted)]">
                              No users match the selected filters or search query.
                            </p>
                            <button
                              type="button"
                              onClick={handleClearAll}
                              className="px-3.5 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-semibold hover:bg-[var(--surface)] transition-colors cursor-pointer"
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
                            onClick={() => setSelectedUserId(user.id)}
                            className="hover:bg-[var(--surface-2)] transition-colors cursor-pointer group"
                          >
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                <div className="w-8 h-8 rounded-full bg-[var(--surface-2)] text-[var(--text)] flex items-center justify-center font-bold text-xs shrink-0 uppercase border border-[var(--border)] group-hover:border-[var(--border-strong)] transition-colors">
                                  {user.name.charAt(0)}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-bold text-[var(--text)] group-hover:text-[var(--accent-text)] transition-colors">
                                      {user.name}
                                    </span>
                                    {user.rating !== null && (
                                      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--accent-text)]">
                                        <Star className="w-3 h-3 fill-current" />
                                        <span>{user.rating.toFixed(1)}</span>
                                      </span>
                                    )}
                                    {isSelf && (
                                      <span className="text-[10px] text-[var(--accent-text)] font-mono font-semibold">
                                        (You)
                                      </span>
                                    )}
                                  </div>
                                  <span className="text-[11px] text-[var(--text-muted)] block truncate">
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
                                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[var(--status-success)]">
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    <span>Verified</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)]">
                                    <Clock className="w-3 h-3 shrink-0" />
                                    <span>Not verified</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[var(--text)]">
                              {user.totalSpotsOwned > 0 ? (
                                <span className="font-semibold">{user.totalSpotsOwned} bays</span>
                              ) : (
                                <span className="text-[var(--text-subtle)]">0</span>
                              )}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[var(--text)] font-semibold">
                              {user.totalBookings}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap font-mono text-[var(--text-muted)] text-[11px]">
                              {user.joinedDate}
                            </td>

                            <td className="py-3 px-4 whitespace-nowrap">
                              {renderStatusBadge(user.status)}
                            </td>

                            <td className="py-3 px-4 text-right whitespace-nowrap">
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
                                  className={`min-h-[36px] min-w-[36px] rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center border ${
                                    user.status === 'blocked'
                                      ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)] hover:bg-[var(--status-success)] hover:text-white'
                                      : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)] hover:bg-[var(--status-danger)] hover:text-white'
                                  }`}
                                  aria-label={
                                    user.status === 'blocked'
                                      ? `Unblock ${user.name}`
                                      : `Block ${user.name}`
                                  }
                                >
                                  {user.status === 'blocked' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  ) : (
                                    <Ban className="w-3.5 h-3.5" />
                                  )}
                                </button>

                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedUserId(user.id);
                                  }}
                                  className="min-h-[36px] min-w-[36px] rounded-lg hover:bg-[var(--surface)] text-[var(--text-subtle)] hover:text-[var(--text)] transition-colors cursor-pointer inline-flex items-center justify-center border border-[var(--border)]"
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

          {/* 4. Pagination */}
          {!isInitialSkeleton && totalCount > 0 && (
            <div className="p-3.5 border-t border-[var(--border)] bg-[var(--surface-2)] rounded-xl flex flex-wrap items-center justify-between gap-3 text-xs w-full min-w-0">
              <span className="text-[var(--text-muted)] font-medium">
                Page <strong className="text-[var(--text)] tabular-nums">{currentPage}</strong> of{' '}
                <strong className="text-[var(--text)] tabular-nums">{totalPages}</strong>
              </span>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="min-h-[44px] px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--surface-2)] transition-colors cursor-pointer inline-flex items-center justify-center touch-manipulation"
                  aria-label="Go to previous page"
                >
                  Previous
                </button>

                {!isCompact && totalPages > 1 && (
                  <div className="hidden sm:flex items-center gap-1">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((pg) => (
                      <button
                        key={pg}
                        type="button"
                        onClick={() => setCurrentPage(pg)}
                        className={`min-h-[44px] min-w-[44px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center tabular-nums touch-manipulation ${
                          pg === currentPage
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                            : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface-2)]'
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
                  className="min-h-[44px] px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--surface-2)] transition-colors cursor-pointer inline-flex items-center justify-center touch-manipulation"
                  aria-label="Go to next page"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* 5. Mobile Filters Bottom Sheet (Edits Draft Copy) */}
      {isMobileFiltersOpen && mobileDraft && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end">
          <div className="w-full bg-[var(--surface)] border-t border-[var(--border)] rounded-t-2xl max-h-[85vh] flex flex-col p-4 space-y-4 overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)] shrink-0">
              <h3 className="text-sm font-bold text-[var(--text)] flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[var(--accent-text)]" />
                <span>Filter User Directory</span>
                {activeFiltersCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-[var(--accent)] text-[var(--on-accent)]">
                    {activeFiltersCount}
                  </span>
                )}
              </h3>
              <button
                type="button"
                onClick={closeMobileSheet}
                className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-subtle)] flex items-center justify-center cursor-pointer"
                aria-label="Close filters sheet"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4 text-xs overflow-y-auto">
              {/* Role */}
              <div>
                <span className="font-semibold text-[var(--text)] block mb-1.5">Roles</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['user', 'host'] as DirectoryUserRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleDraftRole(r)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        mobileDraft.roles.includes(r)
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]'
                      }`}
                    >
                      {r === 'user' ? 'User' : 'Host'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div>
                <span className="font-semibold text-[var(--text)] block mb-1.5">Status</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['active', 'blocked'] as DirectoryUserStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleDraftStatus(st)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        mobileDraft.statuses.includes(st)
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]'
                      }`}
                    >
                      {st === 'active' ? 'Active' : 'Blocked'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Phone */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Phone</label>
                <select
                  value={mobileDraft.phoneVerified}
                  onChange={(e) => setMobileDraft({ ...mobileDraft, phoneVerified: e.target.value as any })}
                  aria-label="Filter by phone verification"
                  className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none cursor-pointer"
                >
                  <option value="any">Phone: Any</option>
                  <option value="yes">Phone: Verified</option>
                  <option value="no">Phone: Not verified</option>
                </select>
              </div>

              {/* Spots */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Spots Owned</label>
                <select
                  value={mobileDraft.hasSpots}
                  onChange={(e) => setMobileDraft({ ...mobileDraft, hasSpots: e.target.value as any })}
                  className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none cursor-pointer"
                >
                  <option value="any">Any</option>
                  <option value="yes">Yes</option>
                  <option value="no">No</option>
                </select>
              </div>

              {/* Dates */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Joined Date Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={mobileDraft.joinedFrom}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, joinedFrom: e.target.value })}
                    aria-label="Joined from date"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={mobileDraft.joinedTo}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, joinedTo: e.target.value })}
                    aria-label="Joined to date"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                </div>
                {draftDateError && (
                  <span className="text-[11px] text-[var(--status-danger)] mt-1 block">
                    &apos;From&apos; must be before &apos;To&apos;
                  </span>
                )}
              </div>

              {/* Bookings */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Bookings Count Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={mobileDraft.minBookings}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, minBookings: e.target.value })}
                    aria-label="Minimum bookings"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={mobileDraft.maxBookings}
                    onChange={(e) => setMobileDraft({ ...mobileDraft, maxBookings: e.target.value })}
                    aria-label="Maximum bookings"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                </div>
                {draftBookingsError && (
                  <span className="text-[11px] text-[var(--status-danger)] mt-1 block">
                    Min can&apos;t be higher than max
                  </span>
                )}
              </div>
            </div>

            {/* Bottom Sheet Actions */}
            <div className="pt-2 flex items-center gap-2 shrink-0 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={handleClearAll}
                className="flex-1 min-h-[44px] rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] cursor-pointer"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={handleApplyMobileFilters}
                disabled={draftBookingsError || draftDateError}
                className="flex-1 min-h-[44px] rounded-lg bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Detail Drawer */}
      {selectedUserId && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedUserId(null)}
          />

          <div className="fixed inset-0 sm:inset-y-0 sm:right-0 sm:left-auto flex max-w-full">
            <div className="w-full sm:w-screen sm:max-w-xl bg-[var(--surface)] sm:border-l border-[var(--border)] shadow-2xl flex flex-col h-full max-h-[100dvh]">
              {/* Sticky Drawer Header */}
              <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface-2)] shrink-0 sticky top-0 z-10">
                {isDetailLoading ? (
                  <div className="flex items-center gap-3 min-w-0 animate-pulse flex-1">
                    <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-[var(--border)] shrink-0" />
                    <div className="space-y-2 flex-1">
                      <div className="h-4 bg-[var(--border)] rounded w-36" />
                      <div className="h-3 bg-[var(--border)] rounded w-48" />
                    </div>
                  </div>
                ) : userDetail ? (
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-base sm:text-lg uppercase shrink-0">
                      {userDetail.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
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
                  <div className="text-xs text-[var(--text-muted)]">User Details</div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedUserId(null)}
                  className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--surface)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Drawer Tabs */}
              <div className="flex items-center border-b border-[var(--border)] px-4 sm:px-5 bg-[var(--surface)] shrink-0 overflow-x-auto no-scrollbar">
                {[
                  { id: 'overview' as const, label: 'Overview' },
                  { id: 'bookings' as const, label: `Bookings (${bookingsTabCount})` },
                  { id: 'spots' as const, label: `Parking Spots (${spotsTabCount})` },
                ].map((tab) => {
                  const isActive = drawerTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDrawerTab(tab.id)}
                      className={`min-h-[44px] px-3.5 text-xs font-semibold border-b-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
                        isActive
                          ? 'border-[var(--accent)] text-[var(--accent-text)]'
                          : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Scrollable Drawer Content */}
              <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4 text-xs">
                {isDetailLoading && !userDetail ? (
                  <div className="space-y-4 animate-pulse">
                    <div className="h-24 bg-[var(--surface-2)] rounded-xl" />
                    <div className="h-32 bg-[var(--surface-2)] rounded-xl" />
                    <div className="grid grid-cols-3 gap-3">
                      <div className="h-16 bg-[var(--surface-2)] rounded-lg" />
                      <div className="h-16 bg-[var(--surface-2)] rounded-lg" />
                      <div className="h-16 bg-[var(--surface-2)] rounded-lg" />
                    </div>
                  </div>
                ) : detailError && !userDetail ? (
                  <div className="p-6 text-center text-xs space-y-3 bg-[var(--surface-2)] rounded-xl border border-[var(--border)]">
                    <AlertCircle className="w-8 h-8 text-[var(--status-danger)] mx-auto" />
                    <p className="font-semibold text-sm text-[var(--text)]">{detailError}</p>
                    <button
                      type="button"
                      onClick={() => refetchDetail()}
                      className="px-4 py-2 rounded-lg bg-[var(--accent)] text-[var(--on-accent)] font-semibold cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                ) : userDetail ? (
                  <>
                    {/* TAB 1: OVERVIEW */}
                    {drawerTab === 'overview' && (
                      <div className="space-y-4">
                        {/* Status Alert if Blocked */}
                        {userDetail.status === 'blocked' && (
                          <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-[var(--status-danger)] flex items-start gap-2.5">
                            <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                            <div>
                              <p className="font-bold">Account Suspended</p>
                              <p className="text-[11px] mt-0.5">
                                Reason: {userDetail.blockReason || 'No reason recorded'}
                              </p>
                              {userDetail.blockedAt && (
                                <p className="text-[10px] text-[var(--status-danger)] mt-1 font-mono">
                                  Suspended on {new Date(userDetail.blockedAt).toLocaleDateString()} by{' '}
                                  {userDetail.blockedBy || 'System/Admin'}
                                </p>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Contact Details */}
                        <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
                          <h4 className="font-semibold text-[var(--text)]">Contact Details</h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div>
                              <span className="text-[10px] text-[var(--text-subtle)] block">Mobile</span>
                              <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                                <span className="font-mono text-[var(--text)]">{userDetail.mobile || '-'}</span>
                                {userDetail.phoneVerified ? (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                                    Verified
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]">
                                    <Clock className="w-3 h-3 shrink-0" />
                                    Not verified
                                  </span>
                                )}
                              </div>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--text-subtle)] block">Phone verification</span>
                              <div className="mt-0.5">
                                {userDetail.phoneVerified ? (
                                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--status-success)]">
                                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                    <span>Verified</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                                    <Clock className="w-3.5 h-3.5 shrink-0" />
                                    <span>Not verified</span>
                                  </span>
                                )}
                              </div>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--text-subtle)] block">Email</span>
                              <span className="text-[var(--text)] truncate block mt-0.5">{userDetail.email}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--text-subtle)] block">Joined Date</span>
                              <span className="font-mono text-[var(--text)] mt-0.5 block">{userDetail.joinedDate}</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-[var(--text-subtle)] block">Account Status</span>
                              <div className="mt-0.5">{renderStatusBadge(userDetail.status)}</div>
                            </div>
                          </div>
                        </div>

                        {/* Summary Stats: Bookings, Spots Owned & Host rating */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
                          <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex flex-col justify-between">
                            <span className="text-[10px] text-[var(--text-subtle)] font-medium block">Lifetime Bookings</span>
                            <span className="text-lg font-bold text-[var(--text)] font-mono mt-1 block">
                              {userDetail.totalBookings}
                            </span>
                          </div>
                          <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex flex-col justify-between">
                            <span className="text-[10px] text-[var(--text-subtle)] font-medium block">Spots Owned</span>
                            <span className="text-lg font-bold text-[var(--text)] font-mono mt-1 block">
                              {userDetail.totalSpotsOwned}
                            </span>
                          </div>
                          <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex flex-col justify-between text-left">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] text-[var(--text-subtle)] font-medium block">Host rating</span>
                              {userDetail.role === 'host' && userDetail.rating !== null && (
                                <Star className="w-3.5 h-3.5 text-[var(--accent-text)] fill-current" />
                              )}
                            </div>
                            <div className="mt-1">
                              {userDetail.role !== 'host' ? (
                                <span className="text-xs font-medium text-[var(--text-muted)]">Not a host</span>
                              ) : userDetail.rating !== null ? (
                                <div className="flex items-baseline gap-1">
                                  <span className="text-lg font-bold text-[var(--text)] font-mono">
                                    {userDetail.rating.toFixed(1)}
                                  </span>
                                  <span className="text-[10px] text-[var(--text-subtle)] font-mono">/ 5.0</span>
                                </div>
                              ) : (
                                <span className="text-xs font-medium text-[var(--text-muted)]">No ratings yet</span>
                              )}
                            </div>
                            <span className="text-[9px] text-[var(--text-subtle)] block mt-1 leading-tight">
                              Average of reviews across this host&apos;s parking spaces
                            </span>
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
                              <div key={i} className="h-16 bg-[var(--surface-2)] rounded-lg" />
                            ))}
                          </div>
                        ) : bookingsError ? (
                          <div className="p-4 text-center text-xs space-y-2 bg-[var(--surface-2)] rounded-xl border border-[var(--border)]">
                            <AlertCircle className="w-6 h-6 text-[var(--status-danger)] mx-auto" />
                            <p className="font-semibold text-xs text-[var(--text)]">{bookingsError}</p>
                          </div>
                        ) : bookingsData.length === 0 ? (
                          <div className="p-8 text-center text-xs text-[var(--text-muted)] bg-[var(--surface-2)] rounded-xl border border-[var(--border)]">
                            No parking bookings found for this customer.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {bookingsData.map((b) => (
                              <div
                                key={b.id}
                                className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-bold text-[var(--text)] block truncate">
                                      {b.spotTitle}
                                    </span>
                                    <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                                      {b.id} {b.vehicleNumber ? `· ${b.vehicleNumber}` : ''}
                                    </span>
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                                      b.status === 'completed'
                                        ? 'bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]'
                                        : b.status === 'active'
                                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                                        : b.status === 'upcoming'
                                        ? 'bg-[var(--status-info-bg)] text-[var(--status-info)] border border-[var(--status-info-border)]'
                                        : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                                    }`}
                                  >
                                    {b.status}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border)] font-mono">
                                  <span>
                                    {b.bookingDate} · {b.startTime}–{b.endTime}
                                  </span>
                                  <span className="font-bold text-[var(--text)]">
                                    {formatINR(b.totalAmount)}
                                  </span>
                                </div>
                              </div>
                            ))}

                            {/* Bookings Pagination */}
                            {bookingsTotalPages > 1 && (
                              <div className="flex items-center justify-between pt-2 border-t border-[var(--border)] text-xs">
                                <span className="text-[var(--text-muted)] font-mono text-[11px]">
                                  Page {bookingsPage} of {bookingsTotalPages}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setBookingsPage((p) => Math.max(1, p - 1))}
                                    disabled={bookingsPage === 1}
                                    className="px-2.5 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] disabled:opacity-30 cursor-pointer"
                                  >
                                    Prev
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setBookingsPage((p) => Math.min(bookingsTotalPages, p + 1))}
                                    disabled={bookingsPage >= bookingsTotalPages}
                                    className="px-2.5 py-1 rounded bg-[var(--surface-2)] border border-[var(--border)] disabled:opacity-30 cursor-pointer"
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
                              <div key={i} className="h-16 bg-[var(--surface-2)] rounded-lg" />
                            ))}
                          </div>
                        ) : spotsError ? (
                          <div className="p-4 text-center text-xs space-y-2 bg-[var(--surface-2)] rounded-xl border border-[var(--border)]">
                            <AlertCircle className="w-6 h-6 text-[var(--status-danger)] mx-auto" />
                            <p className="font-semibold text-xs text-[var(--text)]">{spotsError}</p>
                          </div>
                        ) : spotsData.length === 0 ? (
                          <div className="p-8 text-center text-xs text-[var(--text-muted)] bg-[var(--surface-2)] rounded-xl border border-[var(--border)]">
                            No parking spots registered under this host account.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {spotsData.map((s) => (
                              <div
                                key={s.id}
                                className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5">
                                      <Building2 className="w-3.5 h-3.5 text-[var(--text-subtle)] shrink-0" />
                                      <span className="font-bold text-[var(--text)] truncate block">
                                        {s.title}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-[var(--text-subtle)] block truncate mt-0.5">
                                      {s.address}, {s.city}
                                    </span>
                                  </div>
                                  <span
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider shrink-0 ${
                                      s.verificationStatus === 'approved'
                                        ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                                        : s.verificationStatus === 'rejected'
                                        ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                                        : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                                    }`}
                                  >
                                    {s.verificationStatus}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border)] font-mono">
                                  <span>{formatINR(s.pricePerHour)}/hr</span>
                                  <span className={s.isLive ? 'text-[var(--status-success)]' : 'text-[var(--text-subtle)]'}>
                                    {s.isLive ? '● Live on App' : '○ Paused'}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                ) : null}
              </div>

              {/* Sticky Drawer Footer with Block / Unblock action */}
              {userDetail && (
                <div className="p-4 sm:p-5 border-t border-[var(--border)] bg-[var(--surface-2)] shrink-0 flex items-center justify-between gap-3">
                  <div className="text-[11px] text-[var(--text-muted)] font-mono">
                    User: <strong>{userDetail.id}</strong>
                  </div>

                  <div className="flex items-center gap-2">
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
                        className="min-h-[44px] px-4 rounded-lg bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] text-xs font-semibold hover:bg-[var(--status-success)] hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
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
                        className="min-h-[44px] px-4 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs font-semibold hover:bg-[var(--status-danger)] hover:text-white transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5"
                      >
                        <Ban className="w-3.5 h-3.5" />
                        <span>Block User</span>
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 7. Block / Unblock Modal Dialog */}
      {blockDialogOpen && userToToggle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-5 shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                  userToToggle.status === 'blocked'
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                {userToToggle.status === 'blocked' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Ban className="w-5 h-5" />
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="text-sm font-bold text-[var(--text)]">
                  {userToToggle.status === 'blocked'
                    ? `Unblock ${userToToggle.name}?`
                    : `Block ${userToToggle.name}?`}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {userToToggle.status === 'blocked'
                    ? `Restore access for ${userToToggle.name} (${userToToggle.mobile || '-'}) to make bookings and host parking bays.`
                    : `Suspend account access for ${userToToggle.name}. The user will be logged out and cannot make new reservations.`}
                </p>
              </div>
            </div>

            {blockActionError && (
              <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{blockActionError}</span>
              </div>
            )}

            {userToToggle.status === 'active' && (
              <div>
                <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                  Suspension Reason <span className="text-[var(--status-danger)]">*</span>
                </label>
                <textarea
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  maxLength={500}
                  placeholder="State the reason for account suspension (maximum 500 characters)..."
                  className="w-full h-24 p-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)] resize-none"
                />
                <span className="text-[10px] text-[var(--text-subtle)] font-mono block text-right">
                  {blockReason.length}/500
                </span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--border)]">
              <button
                type="button"
                onClick={() => {
                  setBlockDialogOpen(false);
                  setUserToToggle(null);
                  setBlockActionError(null);
                }}
                disabled={updateStatusMutation.isPending}
                className="min-h-[40px] px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface)] transition-colors cursor-pointer disabled:opacity-50"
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
                className={`min-h-[40px] px-4 rounded-lg text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-1.5 ${
                  userToToggle.status === 'blocked'
                    ? 'bg-[var(--status-success)] text-white hover:bg-[var(--status-success)]/90'
                    : 'bg-[var(--status-danger)] text-white hover:bg-[var(--status-danger)]/90'
                }`}
              >
                {updateStatusMutation.isPending && (
                  <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                )}
                <span>
                  {userToToggle.status === 'blocked' ? 'Confirm Unblock' : 'Confirm Suspension'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
