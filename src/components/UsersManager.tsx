import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Users,
  Search,
  CheckCircle2,
  Clock,
  ChevronRight,
  X,
  MapPin,
  Star,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  RotateCcw,
  SlidersHorizontal,
  Ban,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { User, UserAccountRole, UserAccountStatus, Booking, ParkingSpot } from '../types';
import { formatINR } from '../utils/revenue';

type SortField = 'name' | 'city' | 'status' | 'totalBookings' | 'joinedDate';
type SortOrder = 'asc' | 'desc';

export const UsersManager: React.FC = () => {
  const { users, updateUserStatus, bookings, spots } = useAdmin();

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

  // Read initial filter values from URL search params
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  // Filter & Search states
  const [searchInput, setSearchInput] = useState<string>(initialParams.get('search') || '');
  const [debouncedSearch, setDebouncedSearch] = useState<string>(initialParams.get('search') || '');

  const [selectedRoles, setSelectedRoles] = useState<UserAccountRole[]>(() => {
    const r = initialParams.get('roles');
    if (r) return r.split(',').filter(Boolean) as UserAccountRole[];
    return [];
  });

  const [selectedStatuses, setSelectedStatuses] = useState<UserAccountStatus[]>(() => {
    const s = initialParams.get('statuses');
    if (s) return s.split(',').filter(Boolean) as UserAccountStatus[];
    return [];
  });

  const [selectedCities, setSelectedCities] = useState<string[]>(() => {
    const c = initialParams.get('cities');
    if (c) return c.split(',').filter(Boolean);
    return [];
  });

  const [kycFilter, setKycFilter] = useState<'any' | 'verified' | 'unverified'>(() => {
    const k = initialParams.get('kyc');
    return k === 'verified' || k === 'unverified' ? k : 'any';
  });

  const [hasSpotsFilter, setHasSpotsFilter] = useState<'any' | 'yes' | 'no'>(() => {
    const h = initialParams.get('hasSpots');
    return h === 'yes' || h === 'no' ? h : 'any';
  });

  const [joinedFrom, setJoinedFrom] = useState<string>(initialParams.get('joinedFrom') || '');
  const [joinedTo, setJoinedTo] = useState<string>(initialParams.get('joinedTo') || '');
  const [minBookings, setMinBookings] = useState<string>(initialParams.get('minBookings') || '');
  const [maxBookings, setMaxBookings] = useState<string>(initialParams.get('maxBookings') || '');

  // Sorting states
  const [sortBy, setSortBy] = useState<SortField>(() => {
    const s = initialParams.get('sortBy');
    if (s === 'name' || s === 'city' || s === 'status' || s === 'totalBookings' || s === 'joinedDate') {
      return s;
    }
    return 'joinedDate';
  });

  const [sortOrder, setSortOrder] = useState<SortOrder>(() => {
    const o = initialParams.get('sortOrder');
    return o === 'asc' ? 'asc' : 'desc';
  });

  const [currentPage, setCurrentPage] = useState<number>(() => {
    const p = parseInt(initialParams.get('page') || '1', 10);
    return isNaN(p) || p < 1 ? 1 : p;
  });

  const pageSize = 10;

  // Mobile filters bottom sheet
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);

  // Selected User for Detail Drawer (Tabs: Overview, Bookings, Parking Spots)
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [drawerTab, setDrawerTab] = useState<'overview' | 'bookings' | 'spots'>('overview');

  // Block/Unblock dialog state
  const [blockDialogOpen, setBlockDialogOpen] = useState(false);
  const [blockReason, setBlockReason] = useState('');
  const [isSubmittingBlock, setIsSubmittingBlock] = useState(false);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase());
      setCurrentPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Sync to URL Query String
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);

    if (debouncedSearch) params.set('search', debouncedSearch);
    else params.delete('search');

    if (selectedRoles.length > 0) params.set('roles', selectedRoles.join(','));
    else params.delete('roles');

    if (selectedStatuses.length > 0) params.set('statuses', selectedStatuses.join(','));
    else params.delete('statuses');

    if (selectedCities.length > 0) params.set('cities', selectedCities.join(','));
    else params.delete('cities');

    if (kycFilter !== 'any') params.set('kyc', kycFilter);
    else params.delete('kyc');

    if (hasSpotsFilter !== 'any') params.set('hasSpots', hasSpotsFilter);
    else params.delete('hasSpots');

    if (joinedFrom) params.set('joinedFrom', joinedFrom);
    else params.delete('joinedFrom');

    if (joinedTo) params.set('joinedTo', joinedTo);
    else params.delete('joinedTo');

    if (minBookings) params.set('minBookings', minBookings);
    else params.delete('minBookings');

    if (maxBookings) params.set('maxBookings', maxBookings);
    else params.delete('maxBookings');

    params.set('sortBy', sortBy);
    params.set('sortOrder', sortOrder);

    if (currentPage > 1) params.set('page', currentPage.toString());
    else params.delete('page');

    const newQuery = params.toString();
    const newUrl = `${window.location.pathname}${newQuery ? `?${newQuery}` : ''}`;
    window.history.replaceState(null, '', newUrl);
  }, [
    debouncedSearch,
    selectedRoles,
    selectedStatuses,
    selectedCities,
    kycFilter,
    hasSpotsFilter,
    joinedFrom,
    joinedTo,
    minBookings,
    maxBookings,
    sortBy,
    sortOrder,
    currentPage,
  ]);

  // Cities list from users
  const availableCities = useMemo(() => {
    const set = new Set<string>();
    users.forEach((u) => {
      if (u.city) set.add(u.city);
    });
    return Array.from(set).sort();
  }, [users]);

  // Filtered Users List
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      // 1. Search: name, email, mobile, ID
      if (debouncedSearch) {
        const matchesName = u.name.toLowerCase().includes(debouncedSearch);
        const matchesEmail = u.email.toLowerCase().includes(debouncedSearch);
        const matchesMobile = u.mobile.toLowerCase().includes(debouncedSearch);
        const matchesId = u.id.toLowerCase().includes(debouncedSearch);
        if (!matchesName && !matchesEmail && !matchesMobile && !matchesId) {
          return false;
        }
      }

      // 2. Roles (multi-select)
      if (selectedRoles.length > 0 && !selectedRoles.includes(u.role)) {
        return false;
      }

      // 3. Statuses (multi-select)
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(u.status)) {
        return false;
      }

      // 4. Cities (multi-select)
      if (selectedCities.length > 0) {
        const lowerCities = selectedCities.map((c) => c.toLowerCase());
        if (!lowerCities.includes(u.city.toLowerCase())) return false;
      }

      // 5. KYC Filter
      if (kycFilter === 'verified' && !u.kycVerified) return false;
      if (kycFilter === 'unverified' && u.kycVerified) return false;

      // 6. Has spots
      const spotsCount = u.totalSpotsOwned || 0;
      if (hasSpotsFilter === 'yes' && spotsCount === 0 && u.role === 'driver') return false;
      if (hasSpotsFilter === 'no' && (spotsCount > 0 || u.role === 'host' || u.role === 'both')) return false;

      // 7. Joined date range
      if (joinedFrom) {
        const fromDate = new Date(joinedFrom).getTime();
        if (new Date(u.joinedDate).getTime() < fromDate) return false;
      }
      if (joinedTo) {
        const toDate = new Date(joinedTo).getTime() + 86400000;
        if (new Date(u.joinedDate).getTime() > toDate) return false;
      }

      // 8. Bookings range
      if (minBookings !== '') {
        const minVal = parseInt(minBookings, 10);
        if (!isNaN(minVal) && u.totalBookings < minVal) return false;
      }
      if (maxBookings !== '') {
        const maxVal = parseInt(maxBookings, 10);
        if (!isNaN(maxVal) && u.totalBookings > maxVal) return false;
      }

      return true;
    });
  }, [
    users,
    debouncedSearch,
    selectedRoles,
    selectedStatuses,
    selectedCities,
    kycFilter,
    hasSpotsFilter,
    joinedFrom,
    joinedTo,
    minBookings,
    maxBookings,
  ]);

  // Sorted Users List
  const sortedUsers = useMemo(() => {
    const list = [...filteredUsers];
    list.sort((a, b) => {
      let valA: any;
      let valB: any;

      if (sortBy === 'name') {
        valA = a.name.toLowerCase();
        valB = b.name.toLowerCase();
      } else if (sortBy === 'city') {
        valA = a.city.toLowerCase();
        valB = b.city.toLowerCase();
      } else if (sortBy === 'status') {
        valA = a.status;
        valB = b.status;
      } else if (sortBy === 'totalBookings') {
        valA = a.totalBookings;
        valB = b.totalBookings;
      } else {
        valA = new Date(a.joinedDate).getTime();
        valB = new Date(b.joinedDate).getTime();
      }

      if (typeof valA === 'string') {
        return sortOrder === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });
    return list;
  }, [filteredUsers, sortBy, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(sortedUsers.length / pageSize));
  const paginatedUsers = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedUsers.slice(start, start + pageSize);
  }, [sortedUsers, currentPage, pageSize]);

  // Sort toggle handler
  const handleSortToggle = (field: SortField) => {
    if (sortBy === field) {
      setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortOrder('asc');
    }
  };

  // Clear all filters
  const handleClearAll = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setSelectedRoles([]);
    setSelectedStatuses([]);
    setSelectedCities([]);
    setKycFilter('any');
    setHasSpotsFilter('any');
    setJoinedFrom('');
    setJoinedTo('');
    setMinBookings('');
    setMaxBookings('');
    setCurrentPage(1);
  };

  // Active filter count
  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (debouncedSearch) count++;
    count += selectedRoles.length;
    count += selectedStatuses.length;
    count += selectedCities.length;
    if (kycFilter !== 'any') count++;
    if (hasSpotsFilter !== 'any') count++;
    if (joinedFrom || joinedTo) count++;
    if (minBookings !== '' || maxBookings !== '') count++;
    return count;
  }, [
    debouncedSearch,
    selectedRoles,
    selectedStatuses,
    selectedCities,
    kycFilter,
    hasSpotsFilter,
    joinedFrom,
    joinedTo,
    minBookings,
    maxBookings,
  ]);

  // Multi-select toggle helpers
  const toggleRole = (r: UserAccountRole) => {
    setSelectedRoles((prev) =>
      prev.includes(r) ? prev.filter((item) => item !== r) : [...prev, r]
    );
    setCurrentPage(1);
  };

  const toggleStatus = (s: UserAccountStatus) => {
    setSelectedStatuses((prev) =>
      prev.includes(s) ? prev.filter((item) => item !== s) : [...prev, s]
    );
    setCurrentPage(1);
  };

  const toggleCity = (c: string) => {
    setSelectedCities((prev) =>
      prev.includes(c) ? prev.filter((item) => item !== c) : [...prev, c]
    );
    setCurrentPage(1);
  };

  // Linked Bookings for Selected User
  const userBookings: Booking[] = useMemo(() => {
    if (!selectedUser) return [];
    const cleanEmail = selectedUser.email.toLowerCase();
    const cleanPhone = selectedUser.mobile.replace(/\s+/g, '');
    return bookings.filter(
      (b) =>
        b.customerEmail.toLowerCase() === cleanEmail ||
        b.customerPhone.replace(/\s+/g, '') === cleanPhone ||
        b.customerName.toLowerCase() === selectedUser.name.toLowerCase()
    );
  }, [selectedUser, bookings]);

  // Linked Spots for Selected User
  const userSpots: ParkingSpot[] = useMemo(() => {
    if (!selectedUser) return [];
    return spots.filter(
      (s) =>
        s.hostId === selectedUser.id ||
        s.hostEmail.toLowerCase() === selectedUser.email.toLowerCase() ||
        s.hostName.toLowerCase() === selectedUser.name.toLowerCase()
    );
  }, [selectedUser, spots]);

  // Handle Block / Unblock
  const handleToggleStatus = async () => {
    if (!selectedUser) return;
    setIsSubmittingBlock(true);
    try {
      if (selectedUser.status === 'blocked') {
        const updated = await updateUserStatus(selectedUser.id, 'active');
        setSelectedUser(updated);
        setBlockDialogOpen(false);
      } else {
        const updated = await updateUserStatus(selectedUser.id, 'blocked', blockReason);
        setSelectedUser(updated);
        setBlockDialogOpen(false);
        setBlockReason('');
      }
    } finally {
      setIsSubmittingBlock(false);
    }
  };

  const getSortAria = (field: SortField): 'ascending' | 'descending' | 'none' => {
    if (sortBy !== field) return 'none';
    return sortOrder === 'asc' ? 'ascending' : 'descending';
  };

  return (
    <div ref={containerRef} className="@container space-y-4 w-full min-w-0 max-w-full">
      {/* 1. Page Header: Title and count badges wrap onto second line instead of overflowing */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-wrap items-start sm:items-center justify-between gap-3.5 transition-colors">
        <div className="min-w-0 flex-1">
          <h2 className="text-sm sm:text-base font-bold text-[var(--text)] flex items-center gap-2 flex-wrap">
            <Users className="w-5 h-5 text-[var(--text-subtle)] shrink-0" />
            <span>Customer & Host Directory</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Directory of registered drivers, parking spot hosts, and verified property managers.
          </p>
        </div>

        {/* Directory Metrics - wraps onto second line instead of overflowing */}
        <div className="flex flex-wrap items-center gap-2 text-xs shrink-0">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{users.length}</span> Total Registered
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{users.filter((u) => u.status === 'active').length}</span> Active
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] font-medium whitespace-nowrap">
            <span className="font-bold tabular-nums">{users.filter((u) => u.status === 'blocked').length}</span> Blocked
          </div>
        </div>
      </div>

      {/* 2. Advanced Filter Controls Container */}
      <div className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-3.5 transition-colors w-full min-w-0">
        {/* Search Bar - Full Width & Always Visible */}
        <div className="relative w-full min-w-0">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by name, email, mobile number, or user ID..."
            aria-label="Search users"
            className="w-full min-h-[44px] pl-10 pr-20 py-2 bg-[var(--surface-2)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors focus:outline-none"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] rounded bg-[var(--surface)] border border-[var(--border)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        {/* Small content area (< 768px): Collapse filters into button + Sort Dropdown/Toggle */}
        {isCompact ? (
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => setIsMobileFiltersOpen(true)}
              className="flex-1 min-h-[44px] px-3.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[var(--accent)] text-[var(--on-accent)]">
                  {activeFiltersCount}
                </span>
              )}
            </button>

            {/* Sort Dropdown + Ascending/Descending Toggle on Small Screens */}
            <div className="flex items-center gap-1.5 flex-1 min-w-0">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortField)}
                className="w-full min-w-0 min-h-[44px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] cursor-pointer focus:outline-none"
                aria-label="Sort users by"
              >
                <option value="name">Sort: Name</option>
                <option value="city">Sort: City</option>
                <option value="status">Sort: Status</option>
                <option value="totalBookings">Sort: Bookings</option>
                <option value="joinedDate">Sort: Joined Date</option>
              </select>
              <button
                type="button"
                onClick={() => setSortOrder(sortOrder === 'asc' ? 'desc' : 'asc')}
                className="min-h-[44px] min-w-[44px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] flex items-center justify-center text-[var(--text)] cursor-pointer shrink-0 transition-colors"
                aria-label={`Toggle sort order, current: ${sortOrder === 'asc' ? 'ascending' : 'descending'}`}
              >
                {sortOrder === 'asc' ? (
                  <ArrowUp className="w-4 h-4 text-[var(--accent-text)]" />
                ) : (
                  <ArrowDown className="w-4 h-4 text-[var(--accent-text)]" />
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Large content area (>= 768px): Inline Expanded Filters */
          <div className="space-y-3.5 pt-1">
            {/* Role and Status chip groups - wrap onto multiple lines and never get clipped */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2.5 text-xs">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-[var(--text-subtle)] font-medium shrink-0">Role:</span>
                <div className="flex flex-wrap items-center gap-1">
                  {(['driver', 'host', 'both'] as UserAccountRole[]).map((r) => {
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
                        {r}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] text-[var(--text-subtle)] font-medium shrink-0">Status:</span>
                <div className="flex flex-wrap items-center gap-1">
                  {(['active', 'blocked', 'pending'] as UserAccountStatus[]).map((st) => {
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
                        {st}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* KYC, Spots Owned, Joined From/To and Bookings Min/Max in a responsive grid */}
            {/* 1 column below 480px, 2 columns up to 900px, 4 columns above. Every input has min-width: 0, full width in its cell, visible label */}
            <div className={`grid ${gridColsClass} gap-3 text-xs w-full min-w-0`}>
              {/* KYC Select */}
              <div className="min-w-0 w-full">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                  KYC Status
                </label>
                <select
                  value={kycFilter}
                  onChange={(e) => {
                    setKycFilter(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="any">KYC: Any</option>
                  <option value="verified">Verified Only</option>
                  <option value="unverified">Unverified Only</option>
                </select>
              </div>

              {/* Spots Owned Select */}
              <div className="min-w-0 w-full">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                  Spots Owned
                </label>
                <select
                  value={hasSpotsFilter}
                  onChange={(e) => {
                    setHasSpotsFilter(e.target.value as any);
                    setCurrentPage(1);
                  }}
                  className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                >
                  <option value="any">Spots: Any</option>
                  <option value="yes">Has Spots (Yes)</option>
                  <option value="no">No Spots (No)</option>
                </select>
              </div>

              {/* Joined Date Range */}
              <div className="min-w-0 w-full">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                  Joined Date (From / To)
                </label>
                <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                  <input
                    type="date"
                    value={joinedFrom}
                    onChange={(e) => {
                      setJoinedFrom(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Joined from date"
                    className="w-full min-w-0 min-h-[36px] px-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-[11px] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="date"
                    value={joinedTo}
                    onChange={(e) => {
                      setJoinedTo(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Joined to date"
                    className="w-full min-w-0 min-h-[36px] px-2 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-[11px] text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>

              {/* Bookings Range */}
              <div className="min-w-0 w-full">
                <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                  Bookings Count (Min / Max)
                </label>
                <div className="grid grid-cols-2 gap-1.5 min-w-0 w-full">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={minBookings}
                    onChange={(e) => {
                      setMinBookings(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Minimum bookings"
                    className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={maxBookings}
                    onChange={(e) => {
                      setMaxBookings(e.target.value);
                      setCurrentPage(1);
                    }}
                    aria-label="Maximum bookings"
                    className="w-full min-w-0 min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>
              </div>
            </div>

            {/* City Chips - Horizontally scrollable row with snap */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pt-2 border-t border-[var(--border)] text-xs w-full min-w-0">
              <span className="text-[10px] text-[var(--text-subtle)] font-medium shrink-0 mr-1">Cities:</span>
              {availableCities.map((cityName) => {
                const isSel = selectedCities.includes(cityName);
                return (
                  <button
                    key={cityName}
                    type="button"
                    onClick={() => toggleCity(cityName)}
                    className={`snap-start shrink-0 px-2.5 py-0.5 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                      isSel
                        ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                        : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)]'
                    }`}
                  >
                    {cityName}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Filter Chips & Result Counter - Visible in both compact and expanded layouts */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)] text-xs w-full min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[var(--text-muted)] font-medium">
              Showing <strong className="text-[var(--text)] tabular-nums">{sortedUsers.length}</strong> of{' '}
              <span className="tabular-nums">{users.length}</span> users
            </span>

            {/* Render Chips for Active Filters */}
            {debouncedSearch && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Search: &ldquo;{debouncedSearch}&rdquo;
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

            {selectedRoles.map((r) => (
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

            {selectedStatuses.map((s) => (
              <span
                key={s}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] capitalize"
              >
                Status: {s}
                <button
                  type="button"
                  onClick={() => toggleStatus(s)}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label={`Remove status filter ${s}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {selectedCities.map((c) => (
              <span
                key={c}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]"
              >
                City: {c}
                <button
                  type="button"
                  onClick={() => toggleCity(c)}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label={`Remove city filter ${c}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}

            {kycFilter !== 'any' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] capitalize">
                KYC: {kycFilter}
                <button
                  type="button"
                  onClick={() => setKycFilter('any')}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove KYC filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {hasSpotsFilter !== 'any' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)] capitalize">
                Has spots: {hasSpotsFilter}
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

            {(joinedFrom || joinedTo) && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Joined: {joinedFrom || 'start'} to {joinedTo || 'now'}
                <button
                  type="button"
                  onClick={() => {
                    setJoinedFrom('');
                    setJoinedTo('');
                  }}
                  className="hover:text-[var(--status-danger)] cursor-pointer"
                  aria-label="Remove joined date filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {(minBookings !== '' || maxBookings !== '') && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--surface-2)] border border-[var(--border)] text-[11px] text-[var(--text)]">
                Bookings: {minBookings || '0'}–{maxBookings || '∞'}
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
              className="text-xs font-semibold text-[var(--accent-text)] hover:underline flex items-center gap-1 cursor-pointer shrink-0"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Clear all filters</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Results Section: Stacked Cards (< 768px content width) vs Table (>= 768px content width) */}
      {isCompact ? (
        /* Compact Stacked Cards (< 768px) */
        <div className="space-y-3 w-full min-w-0">
          {paginatedUsers.length === 0 ? (
            <div className="p-8 text-center text-xs text-[var(--text-muted)] bg-[var(--surface)] rounded-xl border border-[var(--border)]">
              <CheckCircle2 className="w-8 h-8 text-[var(--text-subtle)] mx-auto mb-2" />
              <p className="font-semibold text-[var(--text)]">No users match your criteria</p>
              <p className="mt-1">Try modifying your search or clearing active filters.</p>
              <button
                type="button"
                onClick={handleClearAll}
                className="mt-3 px-3 py-1.5 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold hover:border-[var(--border-strong)] cursor-pointer"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            paginatedUsers.map((user) => (
              <div
                key={user.id}
                onClick={() => setSelectedUser(user)}
                className="p-4 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs space-y-3 hover:border-[var(--border-strong)] transition-colors cursor-pointer"
              >
                {/* Card Top: Identity, Status & Role */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-sm uppercase shrink-0">
                      {user.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-sm text-[var(--text)] flex items-center gap-1.5 flex-wrap">
                        <span className="truncate">{user.name}</span>
                        {user.rating && (
                          <span className="text-[10px] text-[var(--text-subtle)] font-normal inline-flex items-center gap-0.5 shrink-0">
                            <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                            {user.rating.toFixed(1)}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                        {user.mobile} · {user.id}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0">
                    {/* Status Badge */}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                        user.status === 'active'
                          ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                          : user.status === 'blocked'
                          ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                          : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                      }`}
                    >
                      {user.status}
                    </span>

                    {/* Role Badge */}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                        user.role === 'host'
                          ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]'
                          : user.role === 'both'
                          ? 'bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--accent-subtle)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]'
                      }`}
                    >
                      {user.role}
                    </span>
                  </div>
                </div>

                {/* Card Metadata Grid: City, KYC, Bookings, Joined Date */}
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)] text-xs">
                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">City</span>
                    <span className="text-[var(--text)] font-medium flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3 text-[var(--text-subtle)] shrink-0" />
                      <span className="truncate">{user.city}</span>
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">KYC Verification</span>
                    <div className="mt-0.5">
                      {user.kycVerified ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-success)]">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Verified</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-subtle)]">
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span>Pending</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">Total Bookings</span>
                    <span className="font-mono font-bold tabular-nums text-[var(--text)] text-sm">
                      {user.totalBookings}
                    </span>
                  </div>

                  <div>
                    <span className="text-[10px] text-[var(--text-subtle)] block">Joined Date</span>
                    <span className="font-mono text-[11px] text-[var(--text-muted)]">
                      {user.joinedDate}
                    </span>
                  </div>
                </div>

                {/* View Button - at least 44px tall */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedUser(user);
                  }}
                  className="w-full min-h-[44px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  aria-label={`View details for ${user.name}`}
                >
                  <span>View Details</span>
                  <ChevronRight className="w-4 h-4 text-[var(--text-subtle)]" />
                </button>
              </div>
            ))
          )}
        </div>
      ) : (
        /* Desktop High-Density Table with Sticky Header & Sticky First Column */
        <div className="w-full max-w-full overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)] shadow-xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs text-[var(--text)] border-collapse min-w-[720px]">
              <thead className="bg-[var(--surface-2)] text-[var(--text-subtle)] uppercase text-[10px] tracking-wider border-b border-[var(--border)] sticky top-0 z-20">
                <tr>
                  {/* Sticky First Column Header */}
                  <th
                    scope="col"
                    aria-sort={getSortAria('name')}
                    onClick={() => handleSortToggle('name')}
                    className="py-3 px-4 font-semibold cursor-pointer select-none hover:text-[var(--text)] transition-colors sticky left-0 z-30 bg-[var(--surface-2)] border-r border-[var(--border)] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Customer / User</span>
                      {sortBy === 'name' ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-[var(--accent-text)]" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-[var(--accent-text)]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </div>
                  </th>

                  <th scope="col" className="py-3 px-4 font-semibold">
                    Role
                  </th>

                  {/* City Header */}
                  <th
                    scope="col"
                    aria-sort={getSortAria('city')}
                    onClick={() => handleSortToggle('city')}
                    className="py-3 px-4 font-semibold cursor-pointer select-none hover:text-[var(--text)] transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>City</span>
                      {sortBy === 'city' ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-[var(--accent-text)]" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-[var(--accent-text)]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </div>
                  </th>

                  <th scope="col" className="py-3 px-4 font-semibold">
                    KYC
                  </th>

                  {/* Bookings Header */}
                  <th
                    scope="col"
                    aria-sort={getSortAria('totalBookings')}
                    onClick={() => handleSortToggle('totalBookings')}
                    className="py-3 px-4 font-semibold cursor-pointer select-none hover:text-[var(--text)] transition-colors text-right"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Bookings</span>
                      {sortBy === 'totalBookings' ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-[var(--accent-text)]" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-[var(--accent-text)]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </div>
                  </th>

                  {/* Status Header */}
                  <th
                    scope="col"
                    aria-sort={getSortAria('status')}
                    onClick={() => handleSortToggle('status')}
                    className="py-3 px-4 font-semibold cursor-pointer select-none hover:text-[var(--text)] transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Status</span>
                      {sortBy === 'status' ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-[var(--accent-text)]" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-[var(--accent-text)]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </div>
                  </th>

                  {/* Joined Date Header */}
                  <th
                    scope="col"
                    aria-sort={getSortAria('joinedDate')}
                    onClick={() => handleSortToggle('joinedDate')}
                    className="py-3 px-4 font-semibold cursor-pointer select-none hover:text-[var(--text)] transition-colors"
                  >
                    <div className="flex items-center gap-1.5">
                      <span>Joined Date</span>
                      {sortBy === 'joinedDate' ? (
                        sortOrder === 'asc' ? (
                          <ArrowUp className="w-3 h-3 text-[var(--accent-text)]" />
                        ) : (
                          <ArrowDown className="w-3 h-3 text-[var(--accent-text)]" />
                        )
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </div>
                  </th>

                  <th scope="col" className="py-3 px-4 font-semibold text-right">
                    Action
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-[var(--border)]">
                {paginatedUsers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="py-12 px-4 text-center text-xs text-[var(--text-muted)]">
                      <CheckCircle2 className="w-8 h-8 text-[var(--text-subtle)] mx-auto mb-2" />
                      <p className="font-semibold text-[var(--text)]">No users match your criteria</p>
                      <p className="mt-1">Try modifying your search or clearing active filters.</p>
                      <button
                        type="button"
                        onClick={handleClearAll}
                        className="mt-3 px-3 py-1.5 rounded-md bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] text-xs font-semibold hover:border-[var(--border-strong)] cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  paginatedUsers.map((user) => (
                    <tr
                      key={user.id}
                      onClick={() => setSelectedUser(user)}
                      className="hover:bg-[var(--surface-2)] transition-colors cursor-pointer group"
                    >
                      {/* Sticky First Column Data */}
                      <td className="py-3 px-4 sticky left-0 z-10 bg-[var(--surface)] group-hover:bg-[var(--surface-2)] border-r border-[var(--border)] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.06)]">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-xs uppercase shrink-0">
                            {user.name.charAt(0)}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                              <span className="truncate">{user.name}</span>
                              {user.rating && (
                                <span className="text-[10px] text-[var(--text-subtle)] font-normal flex items-center gap-0.5 shrink-0">
                                  <Star className="w-2.5 h-2.5 text-amber-500 fill-amber-500" />
                                  {user.rating.toFixed(1)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] font-mono truncate">
                              {user.mobile} · {user.id}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Role */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            user.role === 'host'
                              ? 'bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border)]'
                              : user.role === 'both'
                              ? 'bg-[var(--accent-subtle)] text-[var(--accent-text)] border border-[var(--accent-subtle)]'
                              : 'bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]'
                          }`}
                        >
                          {user.role}
                        </span>
                      </td>

                      {/* City */}
                      <td className="py-3 px-4 text-[var(--text)]">{user.city}</td>

                      {/* KYC */}
                      <td className="py-3 px-4">
                        {user.kycVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--status-success)]">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--text-subtle)]">
                            <Clock className="w-3.5 h-3.5 shrink-0" />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      {/* Bookings */}
                      <td className="py-3 px-4 text-right font-mono font-semibold tabular-nums text-[var(--text)]">
                        {user.totalBookings}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${
                            user.status === 'active'
                              ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]'
                              : user.status === 'blocked'
                              ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]'
                              : 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]'
                          }`}
                        >
                          {user.status}
                        </span>
                      </td>

                      {/* Joined Date */}
                      <td className="py-3 px-4 text-[var(--text-muted)] font-mono text-[11px]">
                        {user.joinedDate}
                      </td>

                      {/* Action View */}
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedUser(user);
                          }}
                          className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--surface)] text-[var(--text-subtle)] hover:text-[var(--text)] transition-colors cursor-pointer inline-flex items-center justify-center"
                          aria-label={`View details for ${user.name}`}
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. Pagination: Previous/Next + page numbers that collapse to "Page X of Y" on small screens with >= 44px targets */}
      {sortedUsers.length > 0 && (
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

            {/* Numerical page buttons on wider screens */}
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
              disabled={currentPage === totalPages}
              className="min-h-[44px] px-3.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--surface-2)] transition-colors cursor-pointer inline-flex items-center justify-center touch-manipulation"
              aria-label="Go to next page"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* 5. Mobile Filters Bottom Sheet */}
      {isMobileFiltersOpen && (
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
                onClick={() => setIsMobileFiltersOpen(false)}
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
                  {(['driver', 'host', 'both'] as UserAccountRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => toggleRole(r)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        selectedRoles.includes(r)
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {/* Status */}
              <div>
                <span className="font-semibold text-[var(--text)] block mb-1.5">Status</span>
                <div className="flex flex-wrap gap-1.5">
                  {(['active', 'blocked', 'pending'] as UserAccountStatus[]).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => toggleStatus(st)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border cursor-pointer ${
                        selectedStatuses.includes(st)
                          ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)]'
                          : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>

              {/* KYC & Spots */}
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-semibold text-[var(--text)] block mb-1">KYC Status</label>
                  <select
                    value={kycFilter}
                    onChange={(e) => setKycFilter(e.target.value as any)}
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  >
                    <option value="any">Any</option>
                    <option value="verified">Verified Only</option>
                    <option value="unverified">Unverified Only</option>
                  </select>
                </div>

                <div>
                  <label className="font-semibold text-[var(--text)] block mb-1">Has Spots</label>
                  <select
                    value={hasSpotsFilter}
                    onChange={(e) => setHasSpotsFilter(e.target.value as any)}
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  >
                    <option value="any">Any</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                  </select>
                </div>
              </div>

              {/* Dates */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Joined Date Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={joinedFrom}
                    onChange={(e) => setJoinedFrom(e.target.value)}
                    aria-label="Joined from date"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                  <input
                    type="date"
                    value={joinedTo}
                    onChange={(e) => setJoinedTo(e.target.value)}
                    aria-label="Joined to date"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Bookings */}
              <div>
                <label className="font-semibold text-[var(--text)] block mb-1">Bookings Count Range</label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min="0"
                    placeholder="Min"
                    value={minBookings}
                    onChange={(e) => setMinBookings(e.target.value)}
                    aria-label="Minimum bookings"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Max"
                    value={maxBookings}
                    onChange={(e) => setMaxBookings(e.target.value)}
                    aria-label="Maximum bookings"
                    className="w-full min-h-[40px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none"
                  />
                </div>
              </div>

              {/* Cities inside Sheet */}
              <div>
                <span className="font-semibold text-[var(--text)] block mb-1.5">Cities</span>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {availableCities.map((cityName) => {
                    const isSel = selectedCities.includes(cityName);
                    return (
                      <button
                        key={cityName}
                        type="button"
                        onClick={() => toggleCity(cityName)}
                        className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-semibold'
                            : 'bg-[var(--surface-2)] text-[var(--text-muted)] border-[var(--border)]'
                        }`}
                      >
                        {cityName}
                      </button>
                    );
                  })}
                </div>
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
                onClick={() => setIsMobileFiltersOpen(false)}
                className="flex-1 min-h-[44px] rounded-lg bg-[var(--accent)] text-[var(--on-accent)] text-xs font-semibold cursor-pointer"
              >
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 6. Detail Drawer: Full screen under 640px (<sm:), right-side drawer above 640px */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity"
            onClick={() => setSelectedUser(null)}
          />

          <div className="fixed inset-0 sm:inset-y-0 sm:right-0 sm:left-auto flex max-w-full">
            <div className="w-full sm:w-screen sm:max-w-xl bg-[var(--surface)] sm:border-l border-[var(--border)] shadow-2xl flex flex-col h-full max-h-[100dvh]">
              {/* Sticky Drawer Header */}
              <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between bg-[var(--surface-2)] shrink-0 sticky top-0 z-10">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 sm:w-12 h-10 sm:h-12 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-base sm:text-lg uppercase shrink-0">
                    {selectedUser.name.charAt(0)}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-bold text-[var(--text)] truncate">{selectedUser.name}</h3>
                    <div className="flex items-center gap-1.5 mt-0.5 text-xs text-[var(--text-muted)] font-mono flex-wrap">
                      <span>{selectedUser.id}</span>
                      <span>·</span>
                      <span className="capitalize">{selectedUser.role}</span>
                      <span>·</span>
                      <span>{selectedUser.city}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="min-h-[44px] min-w-[44px] rounded-lg hover:bg-[var(--surface)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center cursor-pointer shrink-0"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Horizontal Scrollable Tabs */}
              <div className="flex items-center border-b border-[var(--border)] px-4 sm:px-5 bg-[var(--surface)] shrink-0 overflow-x-auto no-scrollbar">
                {[
                  { id: 'overview' as const, label: 'Overview' },
                  { id: 'bookings' as const, label: `Bookings (${userBookings.length})` },
                  { id: 'spots' as const, label: `Parking Spots (${userSpots.length})` },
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
                {/* TAB 1: OVERVIEW */}
                {drawerTab === 'overview' && (
                  <div className="space-y-4">
                    {/* Status Alert if Blocked */}
                    {selectedUser.status === 'blocked' && (
                      <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-[var(--status-danger)] flex items-start gap-2.5">
                        <Ban className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold">Account Suspended</p>
                          <p className="text-[11px] mt-0.5">
                            Reason: {selectedUser.blockReason || 'Policy non-compliance'}
                          </p>
                          {selectedUser.blockedAt && (
                            <p className="text-[10px] text-[var(--status-danger)] mt-1 font-mono">
                              Suspended on {new Date(selectedUser.blockedAt).toLocaleDateString()} by{' '}
                              {selectedUser.blockedBy}
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Contact Details */}
                    <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
                      <h4 className="font-semibold text-[var(--text)]">Contact & KYC Details</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Mobile</span>
                          <span className="font-mono text-[var(--text)]">{selectedUser.mobile}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Email</span>
                          <span className="text-[var(--text)] truncate block">{selectedUser.email}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">Registered City</span>
                          <span className="text-[var(--text)]">{selectedUser.city}</span>
                        </div>
                        <div>
                          <span className="text-[10px] text-[var(--text-subtle)] block">KYC Verification</span>
                          <span
                            className={
                              selectedUser.kycVerified
                                ? 'text-[var(--status-success)] font-semibold'
                                : 'text-[var(--status-warning)]'
                            }
                          >
                            {selectedUser.kycVerified ? 'Verified Government ID' : 'Pending Verification'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Summary Stats */}
                    <div className="grid grid-cols-3 gap-2.5 text-center">
                      <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                        <span className="text-[10px] text-[var(--text-subtle)] block">Bookings</span>
                        <span className="text-base font-bold font-mono text-[var(--text)]">
                          {selectedUser.totalBookings}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                        <span className="text-[10px] text-[var(--text-subtle)] block">Spots Owned</span>
                        <span className="text-base font-bold font-mono text-[var(--text)]">
                          {selectedUser.totalSpotsOwned || 0}
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]">
                        <span className="text-[10px] text-[var(--text-subtle)] block">Rating</span>
                        <span className="text-base font-bold font-mono text-[var(--text)]">
                          {selectedUser.rating ? selectedUser.rating.toFixed(1) : '5.0'}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 2: BOOKINGS */}
                {drawerTab === 'bookings' && (
                  <div className="space-y-3">
                    {userBookings.length === 0 ? (
                      <div className="p-8 text-center text-[var(--text-muted)] bg-[var(--surface-2)] rounded-lg border border-[var(--border)]">
                        No parking bookings found for this customer.
                      </div>
                    ) : (
                      userBookings.map((b) => (
                        <div
                          key={b.id}
                          className="p-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-[var(--text)]">{b.id}</span>
                            <span className="font-mono font-semibold text-[var(--accent-text)]">
                              {formatINR(b.totalAmount)}
                            </span>
                          </div>
                          <p className="font-medium text-[var(--text)]">{b.spotTitle}</p>
                          <div className="flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
                            <span>Plate: {b.vehicleNumber}</span>
                            <span className="capitalize">{b.status}</span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* TAB 3: PARKING SPOTS */}
                {drawerTab === 'spots' && (
                  <div className="space-y-3">
                    {userSpots.length === 0 ? (
                      <div className="p-8 text-center text-[var(--text-muted)] bg-[var(--surface-2)] rounded-lg border border-[var(--border)]">
                        No parking spots registered under this host account.
                      </div>
                    ) : (
                      userSpots.map((s) => (
                        <div
                          key={s.id}
                          className="p-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-mono font-bold text-[var(--text)]">{s.id}</span>
                            <span className="capitalize text-[11px] text-[var(--text-muted)]">
                              {s.verificationStatus}
                            </span>
                          </div>
                          <p className="font-semibold text-[var(--text)]">{s.title}</p>
                          <p className="text-[11px] text-[var(--text-subtle)]">{s.address}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Sticky Drawer Footer Actions */}
              <div className="p-4 border-t border-[var(--border)] bg-[var(--surface-2)] flex items-center justify-between gap-3 shrink-0 sticky bottom-0 z-10">
                <button
                  type="button"
                  onClick={() => setSelectedUser(null)}
                  className="min-h-[44px] px-4 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--border)] transition-colors cursor-pointer"
                >
                  Close
                </button>

                {/* Block / Unblock Action Button */}
                {selectedUser.status === 'blocked' ? (
                  <button
                    type="button"
                    onClick={() => setBlockDialogOpen(true)}
                    className="min-h-[44px] px-4 rounded-lg bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)] text-xs font-semibold hover:bg-[var(--status-success)] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Unblock User</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setBlockDialogOpen(true)}
                    className="min-h-[44px] px-4 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs font-semibold hover:bg-[var(--status-danger)] hover:text-white transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Ban className="w-3.5 h-3.5 shrink-0" />
                    <span>Block Account</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Block / Unblock Confirmation Modal */}
      {blockDialogOpen && selectedUser && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-xs" onClick={() => setBlockDialogOpen(false)} />
          <div className="relative w-full max-w-md bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  selectedUser.status === 'blocked'
                    ? 'bg-[var(--status-success-bg)] text-[var(--status-success)]'
                    : 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
                }`}
              >
                {selectedUser.status === 'blocked' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : (
                  <Ban className="w-5 h-5" />
                )}
              </div>
              <div>
                <h3 className="text-base font-bold text-[var(--text)]">
                  {selectedUser.status === 'blocked' ? 'Unblock Account' : 'Block User Account'}
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {selectedUser.status === 'blocked'
                    ? `Restore access for ${selectedUser.name} (${selectedUser.mobile}) to make bookings and host parking bays.`
                    : `Suspend access for ${selectedUser.name}. This will prevent new bookings and temporarily pause active host listings.`}
                </p>
              </div>
            </div>

            {selectedUser.status !== 'blocked' && (
              <div>
                <label className="block text-xs font-semibold text-[var(--text)] mb-1">
                  Reason for Suspension <span className="text-[var(--status-danger)]">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  value={blockReason}
                  onChange={(e) => setBlockReason(e.target.value)}
                  placeholder="e.g., Gate evasion, forged lease document, safety policy violation..."
                  className="w-full p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setBlockDialogOpen(false)}
                className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleToggleStatus}
                disabled={isSubmittingBlock || (selectedUser.status !== 'blocked' && !blockReason.trim())}
                className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-40 ${
                  selectedUser.status === 'blocked'
                    ? 'bg-[var(--status-success)] hover:opacity-90'
                    : 'bg-[var(--status-danger)] hover:opacity-90'
                }`}
              >
                {isSubmittingBlock
                  ? 'Processing...'
                  : selectedUser.status === 'blocked'
                  ? 'Confirm Unblock'
                  : 'Confirm Suspension'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
