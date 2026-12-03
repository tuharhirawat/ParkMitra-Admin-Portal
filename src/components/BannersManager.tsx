import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Image as ImageIcon,
  ImageOff,
  Plus,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  UploadCloud,
  CheckCircle2,
  Calendar,
  ExternalLink,
  X,
  AlertCircle,
  AlertTriangle,
  HelpCircle,
  Search,
  RotateCcw,
  Copy,
} from 'lucide-react';
import {
  BannerItem,
  BannerStatus,
  CreateBannerRequest,
  UpdateBannerRequest,
  AdminBanner,
  AdminBannerSortBy,
  AdminBannerStatus,
  AdminBannersQuery,
  AdminBannerUpsertRequest,
} from '../types';
import { bannersService, computeBannerStatus, processAndDownscaleImage } from '../services/bannersService';
import {
  BANNER_RECOMMENDED_DIMENSIONS,
  BANNER_MAX_SIZE_BYTES,
  BANNER_ALLOWED_MIME_TYPES,
} from '../constants/bookingConstants';
import { isRealApi } from '../config/integration';
import {
  useAdminBanners,
  useCreateAdminBanner,
  useUpdateAdminBanner,
  useUpdateAdminBannerStatus,
} from '../hooks/useAdminBanners';
import {
  DEFAULT_BANNER_SORT_BY,
  DEFAULT_BANNER_SORT_ORDER,
  VALID_BANNER_SORT_FIELDS,
  VALID_BANNER_STATUSES,
  BANNER_PROPAGATION_HINT,
  buildAdminBannersParams,
  extractBannerErrorCode,
  formatBannerErrorMessage,
  formatBannerIstDate,
  formatBannerIstDateTime,
  formatBannerTypeLabel,
  getInitialSortOrderForBannerField,
  normalizeBannerType,
} from '../utils/banners';
import { ConfirmDialog } from './ConfirmDialog';
import { BannerStatusBadge } from './BannerStatusBadge';
import { BannerFormDialog, BannerFormMode } from './BannerFormDialog';
import { EmptyState } from './common/EmptyState';
import { ErrorState } from './common/ErrorState';
import { CardListSkeleton, TableSkeleton } from './common/Skeletons';
import { useAdmin } from '../context/AdminContext';

const SORT_OPTIONS: { value: AdminBannerSortBy; label: string }[] = [
  { value: 'createdAt', label: 'Created' },
  { value: 'title', label: 'Title' },
  { value: 'type', label: 'Type' },
  { value: 'order', label: 'Display order' },
  { value: 'startDate', label: 'Starts' },
  { value: 'endDate', label: 'Ends' },
  { value: 'status', label: 'Status' },
];

const BannerThumbnail: React.FC<{ banner: AdminBanner }> = ({ banner }) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const type = normalizeBannerType(banner.bannerType);

  if (type === 'maintenance') {
    return (
      <div
        role="img"
        aria-label="Maintenance notice text banner"
        className="w-24 h-14 rounded-lg bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)] flex flex-col items-center justify-center shrink-0"
      >
        <AlertTriangle className="w-5 h-5" aria-hidden="true" />
        <span className="text-[9px] font-semibold uppercase tracking-wider mt-0.5">
          Notice
        </span>
      </div>
    );
  }

  const imageUrl = banner.imageUrl?.trim() || '';
  const alt = banner.altText?.trim() || banner.title;

  if (!imageUrl || failedUrl === imageUrl) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-24 h-14 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-subtle)] flex items-center justify-center shrink-0"
      >
        <ImageOff className="w-5 h-5 opacity-60" aria-hidden="true" />
      </div>
    );
  }

  return (
    <div className="w-24 h-14 rounded-lg overflow-hidden bg-[var(--surface-2)] border border-[var(--border)] shrink-0">
      <img
        src={imageUrl}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(imageUrl)}
        className="w-full h-full object-cover"
      />
    </div>
  );
};

const RealBannersManager: React.FC = () => {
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

  // Read initial URL search params once on mount
  const initialParams = useMemo(() => {
    if (typeof window === 'undefined') return new URLSearchParams();
    return new URLSearchParams(window.location.search);
  }, []);

  const initialStatus = useMemo((): 'all' | AdminBannerStatus => {
    const s = initialParams.get('status');
    if (s && (VALID_BANNER_STATUSES as readonly string[]).includes(s)) {
      return s as AdminBannerStatus;
    }
    return 'all';
  }, [initialParams]);

  const initialSearch = useMemo(() => initialParams.get('search') || '', [initialParams]);

  const initialSortBy = useMemo((): AdminBannerSortBy => {
    const s = initialParams.get('sortBy');
    if (s && (VALID_BANNER_SORT_FIELDS as readonly string[]).includes(s)) {
      return s as AdminBannerSortBy;
    }
    return DEFAULT_BANNER_SORT_BY;
  }, [initialParams]);

  const initialSortOrder = useMemo((): 'asc' | 'desc' => {
    const o = initialParams.get('sortOrder');
    if (o === 'asc' || o === 'desc') return o;
    return DEFAULT_BANNER_SORT_ORDER;
  }, [initialParams]);

  const initialPage = useMemo(() => {
    const p = parseInt(initialParams.get('page') || '1', 10);
    return isNaN(p) || p < 1 ? 1 : p;
  }, [initialParams]);

  const [searchInput, setSearchInput] = useState<string>(initialSearch);
  const [appliedSearch, setAppliedSearch] = useState<string>(initialSearch.trim());
  const [statusFilter, setStatusFilter] = useState<'all' | AdminBannerStatus>(initialStatus);
  const [sortBy, setSortBy] = useState<AdminBannerSortBy>(initialSortBy);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(initialSortOrder);
  const [currentPage, setCurrentPage] = useState<number>(initialPage);

  // Shared 400ms debounce for search
  const isFirstMount = useRef(true);
  useEffect(() => {
    if (isFirstMount.current) {
      isFirstMount.current = false;
      return;
    }
    const timer = setTimeout(() => {
      setAppliedSearch(searchInput.trim());
      setCurrentPage(1);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const activeQuery: AdminBannersQuery = useMemo(
    () => ({
      search: appliedSearch || undefined,
      status: statusFilter,
      sortBy,
      sortOrder,
      page: currentPage,
    }),
    [appliedSearch, statusFilter, sortBy, sortOrder, currentPage]
  );

  // Keep active tab and filters synchronized in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const urlParams = new URLSearchParams();
    const built = buildAdminBannersParams(activeQuery);
    if (built.search) urlParams.set('search', String(built.search));
    if (built.status) urlParams.set('status', String(built.status));
    if (sortBy !== DEFAULT_BANNER_SORT_BY) urlParams.set('sortBy', sortBy);
    if (sortOrder !== DEFAULT_BANNER_SORT_ORDER) urlParams.set('sortOrder', sortOrder);
    if (currentPage > 1) urlParams.set('page', String(currentPage));

    const qs = urlParams.toString();
    const targetUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    if (`${window.location.pathname}${window.location.search}` !== targetUrl) {
      window.history.replaceState({}, '', targetUrl);
    }
  }, [activeQuery, sortBy, sortOrder, currentPage]);

  const {
    data: listResponse,
    isLoading: isListLoading,
    isFetching: isListFetching,
    error: listError,
    refetch: refetchList,
  } = useAdminBanners(activeQuery);

  const createMutation = useCreateAdminBanner();
  const updateMutation = useUpdateAdminBanner();
  const statusMutation = useUpdateAdminBannerStatus();

  const [toast, setToast] = useState<{
    message: string;
    hint?: string;
    variant?: 'success' | 'error';
  } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = (
    message: string,
    hint?: string,
    variant: 'success' | 'error' = 'success'
  ) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, hint, variant });
    toastTimerRef.current = setTimeout(() => setToast(null), 5000);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Form Dialog state
  const [formState, setFormState] = useState<{
    isOpen: boolean;
    mode: BannerFormMode;
    banner: AdminBanner | null;
    serverError: string | null;
  }>({
    isOpen: false,
    mode: 'create',
    banner: null,
    serverError: null,
  });

  // Keep open banner synced if list updates from server/cache (e.g., status change)
  const activeModalBanner = useMemo(() => {
    if (!formState.banner) return null;
    const latest = listResponse?.data.find((b) => b.id === formState.banner?.id);
    return latest || formState.banner;
  }, [formState.banner, listResponse?.data]);

  // Show/Hide ConfirmDialog state
  const [visibilityTarget, setVisibilityTarget] = useState<AdminBanner | null>(null);
  const [visibilityError, setVisibilityError] = useState<string | null>(null);

  // Clamp page once if current page exceeds server totalPages
  const clampedOnceRef = useRef(false);
  useEffect(() => {
    if (!listResponse) return;
    const maxPages = Math.max(1, listResponse.totalPages || 1);
    if (currentPage > maxPages && !clampedOnceRef.current) {
      clampedOnceRef.current = true;
      setCurrentPage(maxPages);
    } else if (currentPage <= maxPages) {
      clampedOnceRef.current = false;
    }
  }, [listResponse, currentPage]);

  const counts = listResponse?.counts || {
    all: 0,
    live: 0,
    scheduled: 0,
    hidden: 0,
    expired: 0,
  };

  const banners = listResponse?.data || [];
  const totalCount = listResponse?.total || 0;
  const totalPages = Math.max(1, listResponse?.totalPages || 1);
  const limit = listResponse?.limit || 20;
  const showingStart = totalCount === 0 ? 0 : (currentPage - 1) * limit + 1;
  const showingEnd = Math.min(currentPage * limit, totalCount);

  const isInitialLoading = isListLoading && !listResponse;
  const isBackgroundRefetching = isListFetching && Boolean(listResponse);
  const listErrorStatus = (listError as any)?.response?.status;
  const hasActiveFilters = Boolean(
    searchInput.trim() || appliedSearch || statusFilter !== 'all'
  );

  const statusTabs: {
    id: 'all' | AdminBannerStatus;
    label: string;
    count: number;
  }[] = [
    { id: 'all', label: 'All', count: counts.all },
    { id: 'live', label: 'Live', count: counts.live },
    { id: 'scheduled', label: 'Scheduled', count: counts.scheduled },
    { id: 'hidden', label: 'Hidden', count: counts.hidden },
    { id: 'expired', label: 'Expired', count: counts.expired },
  ];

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
  }, [totalPages, currentPage]);

  const handleSortFieldChange = (field: AdminBannerSortBy) => {
    setSortBy(field);
    setSortOrder(getInitialSortOrderForBannerField(field));
    setCurrentPage(1);
  };

  const handleToggleSortOrder = () => {
    setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setCurrentPage(1);
  };

  const handleClearFilters = () => {
    setSearchInput('');
    setAppliedSearch('');
    setStatusFilter('all');
    setCurrentPage(1);
  };

  const openAddDialog = () => {
    setFormState({
      isOpen: true,
      mode: 'create',
      banner: null,
      serverError: null,
    });
  };

  const openEditDialog = (banner: AdminBanner) => {
    setFormState({
      isOpen: true,
      mode: 'edit',
      banner,
      serverError: null,
    });
  };

  const openViewDialog = (banner: AdminBanner) => {
    setFormState({
      isOpen: true,
      mode: 'view',
      banner,
      serverError: null,
    });
  };

  const openDuplicateDialog = (banner: AdminBanner) => {
    setFormState({
      isOpen: true,
      mode: 'duplicate',
      banner,
      serverError: null,
    });
  };

  const handleFormSubmit = async (payload: AdminBannerUpsertRequest, bannerId?: string) => {
    setFormState((prev) => ({ ...prev, serverError: null }));
    try {
      if (bannerId && formState.mode === 'edit') {
        const updated = await updateMutation.mutateAsync({ id: bannerId, payload });
        setFormState((prev) => ({ ...prev, isOpen: false, banner: updated }));
        showToast(`Banner "${updated.title}" updated.`, BANNER_PROPAGATION_HINT);
      } else {
        const created = await createMutation.mutateAsync(payload);
        setFormState((prev) => ({ ...prev, isOpen: false, banner: null }));
        showToast(`Banner "${created.title}" created.`, BANNER_PROPAGATION_HINT);
      }
    } catch (err) {
      const msg = formatBannerErrorMessage(err, 'save');
      setFormState((prev) => ({ ...prev, serverError: msg }));
    }
  };

  const handleConfirmToggleVisibility = async () => {
    if (!visibilityTarget) return;
    setVisibilityError(null);
    const nextIsActive = !visibilityTarget.isActive;
    try {
      const updated = await statusMutation.mutateAsync({
        id: visibilityTarget.id,
        isActive: nextIsActive,
      });
      if (activeModalBanner?.id === updated.id) {
        setFormState((prev) => ({ ...prev, banner: updated }));
      }
      setVisibilityTarget(null);
      showToast(
        nextIsActive
          ? `Banner "${updated.title}" is now visible within its schedule.`
          : `Banner "${updated.title}" is now hidden.`,
        BANNER_PROPAGATION_HINT
      );
    } catch (err) {
      const code = extractBannerErrorCode(err);
      const msg = formatBannerErrorMessage(err, 'status');
      if (code === 'BANNER_EXPIRED' || (err as any)?.response?.status === 409) {
        setVisibilityTarget(null);
        showToast(msg, undefined, 'error');
        return;
      }
      setVisibilityError(msg);
      throw err;
    }
  };

  const renderRowActions = (banner: AdminBanner, fullWidthMobile = false) => {
    const isRowUpdating =
      statusMutation.isPending && statusMutation.variables?.id === banner.id;

    if (banner.status === 'expired') {
      return (
        <div
          className={`flex items-center gap-2 ${
            fullWidthMobile ? 'justify-end flex-wrap' : 'justify-end'
          }`}
        >
          <button
            type="button"
            onClick={() => openViewDialog(banner)}
            aria-label={`View ${banner.title}`}
            className="min-h-[44px] px-3 bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>View</span>
          </button>
          <button
            type="button"
            onClick={() => openDuplicateDialog(banner)}
            aria-label={`Duplicate ${banner.title}`}
            className="min-h-[44px] px-3 bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Duplicate</span>
          </button>
        </div>
      );
    }

    const isShowAction = banner.status === 'hidden';

    return (
      <div
        className={`flex items-center gap-2 ${
          fullWidthMobile ? 'justify-end flex-wrap' : 'justify-end'
        }`}
      >
        <button
          type="button"
          onClick={() => openEditDialog(banner)}
          disabled={isRowUpdating}
          aria-label={`Edit ${banner.title}`}
          className="min-h-[44px] px-3 bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-50"
        >
          <Edit2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setVisibilityError(null);
            setVisibilityTarget(banner);
          }}
          disabled={isRowUpdating || statusMutation.isPending}
          aria-label={
            isShowAction ? `Show ${banner.title}` : `Hide ${banner.title}`
          }
          className={`min-h-[44px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-50 ${
            isShowAction
              ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)] hover:opacity-90'
              : 'bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)] border-[var(--border)]'
          }`}
        >
          {isShowAction ? (
            <>
              <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Show</span>
            </>
          ) : (
            <>
              <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Hide</span>
            </>
          )}
        </button>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="space-y-5 w-full min-w-0">
      {/* Toast Notification */}
      {toast && (
        <div
          role={toast.variant === 'error' ? 'alert' : 'status'}
          className={`fixed top-4 right-4 z-50 max-w-sm flex items-start gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-sm animate-in slide-in-from-top-2 duration-200 ${
            toast.variant === 'error'
              ? 'bg-[var(--surface)] text-[var(--status-danger)] border-[var(--status-danger-border)]'
              : 'bg-[var(--surface)] text-[var(--text)] border-[var(--border-strong)]'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" aria-hidden="true" />
          )}
          <div className="min-w-0">
            <p className="text-xs font-semibold text-[var(--text)]">{toast.message}</p>
            {toast.hint && (
              <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{toast.hint}</p>
            )}
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">
            Banners
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Banners shown to customers on the home page. Banners are never deleted.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddDialog}
          className="min-h-[44px] px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold rounded-lg text-xs sm:text-sm shadow-xs transition-colors cursor-pointer inline-flex items-center justify-center gap-2 shrink-0 touch-manipulation self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add banner</span>
        </button>
      </div>

      {/* Status Tabs */}
      <div
        role="tablist"
        aria-label="Banner statuses"
        className="flex items-center gap-1.5 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg overflow-x-auto no-scrollbar snap-x"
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
              className={`min-h-[40px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 snap-start cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded font-mono tabular-nums ${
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

      {/* Search, Sort & Refresh Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center gap-2.5">
        <div className="relative flex-1 min-w-0">
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by title or link"
            aria-label="Search banners"
            className="w-full min-h-[44px] pl-9 pr-16 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[32px] px-2 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--surface-2)] rounded cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Sort Dropdown + Asc/Desc Toggle */}
          <div className="flex items-center gap-1.5">
            <select
              value={sortBy}
              onChange={(e) => handleSortFieldChange(e.target.value as AdminBannerSortBy)}
              aria-label="Sort banners by"
              className="min-h-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)] cursor-pointer"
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
              aria-label={`Sort order: ${
                sortOrder === 'asc' ? 'Ascending' : 'Descending'
              }. Toggle sort order`}
              title={sortOrder === 'asc' ? 'Ascending' : 'Descending'}
              className="min-h-[44px] min-w-[44px] px-2.5 bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-2)] rounded-lg text-[var(--text)] inline-flex items-center justify-center transition-colors cursor-pointer touch-manipulation"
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
            onClick={() => refetchList()}
            disabled={isListFetching}
            aria-label="Refresh banners"
            title="Refresh"
            className="min-h-[44px] min-w-[44px] px-3 bg-[var(--surface)] border border-[var(--border)] hover:bg-[var(--surface-2)] rounded-lg text-xs font-medium text-[var(--text)] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer touch-manipulation disabled:opacity-50"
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
              className="min-h-[44px] px-3 bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] cursor-pointer touch-manipulation"
            >
              Clear filters
            </button>
          )}
        </div>
      </div>

      {/* Results Summary */}
      {!isInitialLoading && listResponse && totalCount > 0 && (
        <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
          <span>
            Showing <strong className="text-[var(--text)] tabular-nums">{showingStart}–{showingEnd}</strong> of{' '}
            <strong className="text-[var(--text)] tabular-nums">{totalCount}</strong>{' '}
            {totalCount === 1 ? 'banner' : 'banners'}
          </span>
        </div>
      )}

      {/* Main Content */}
      {isInitialLoading ? (
        <>
          <div className="md:hidden">
            <CardListSkeleton count={4} />
          </div>
          <div className="hidden md:block">
            <TableSkeleton rows={5} cols={6} />
          </div>
        </>
      ) : listError && !listResponse ? (
        <ErrorState
          error={listError}
          title="Unable to Load Banners"
          message={formatBannerErrorMessage(listError, 'list')}
          onRetry={listErrorStatus === 403 ? undefined : () => refetchList()}
        />
      ) : banners.length === 0 ? (
        <EmptyState
          icon={ImageIcon}
          title={hasActiveFilters ? 'No banners match these filters' : 'No banners yet'}
          description={
            hasActiveFilters
              ? 'Try clearing your search or status filter to view more banners.'
              : 'Create your first home page offer, announcement, or maintenance notice.'
          }
          isFiltered={hasActiveFilters}
          onClearFilters={handleClearFilters}
          actionLabel="Add banner"
          onAction={openAddDialog}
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
              <span>{formatBannerErrorMessage(listError, 'list')}</span>
              {listErrorStatus !== 403 && (
                <button
                  type="button"
                  onClick={() => refetchList()}
                  className="min-h-[36px] px-3 py-1 rounded bg-[var(--surface)] border border-[var(--border)] text-[var(--text)] font-semibold cursor-pointer"
                >
                  Retry
                </button>
              )}
            </div>
          )}

          {/* 1. Mobile Cards (< 768px) */}
          <div className="md:hidden space-y-3">
            {banners.map((banner) => {
              const creator = banner.createdByName || banner.createdBy || 'Admin';
              const updater = banner.updatedByName || banner.updatedBy;
              return (
                <article
                  key={banner.id}
                  className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3 shadow-xs w-full min-w-0"
                >
                  <div className="flex items-start gap-3">
                    <BannerThumbnail banner={banner} />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {formatBannerTypeLabel(banner.bannerType)}
                        </span>
                        <BannerStatusBadge status={banner.status} />
                      </div>
                      <h2 className="text-sm font-semibold text-[var(--text)] leading-snug break-words">
                        {banner.title}
                      </h2>
                      {banner.linkUrl && (
                        <p className="text-[11px] font-mono text-[var(--accent-text)] truncate flex items-center gap-1">
                          <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                          <span className="truncate">{banner.linkUrl}</span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-1.5 text-xs py-2.5 border-y border-[var(--border)] text-[var(--text-muted)]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[var(--text-subtle)]">Display order</span>
                      <span className="font-mono font-semibold text-[var(--text)] tabular-nums">
                        #{banner.displayOrder}
                      </span>
                    </div>
                    <div className="flex items-start gap-1.5 text-[11px] text-[var(--text-muted)] font-mono">
                      <Calendar className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--text-subtle)]" aria-hidden="true" />
                      <span>
                        Starts {formatBannerIstDateTime(banner.startDate)} · Ends{' '}
                        {formatBannerIstDateTime(banner.endDate)}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="text-[11px] text-[var(--text-subtle)] space-y-0.5">
                      <p>
                        Created by <strong className="font-medium text-[var(--text-muted)]">{creator}</strong> on{' '}
                        {formatBannerIstDate(banner.createdAt)}
                      </p>
                      {banner.updatedAt && (
                        <p>
                          Last updated by{' '}
                          <strong className="font-medium text-[var(--text-muted)]">
                            {updater || 'Admin'}
                          </strong>{' '}
                          on {formatBannerIstDate(banner.updatedAt)}
                        </p>
                      )}
                    </div>
                    {renderRowActions(banner, true)}
                  </div>
                </article>
              );
            })}
          </div>

          {/* 2. Desktop / Tablet Table (>= 768px) */}
          <div className="hidden md:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs w-full min-w-0">
            <div className="overflow-x-auto w-full max-w-full">
              <table className="w-full text-left border-collapse text-xs min-w-[740px]">
                <caption className="sr-only">Home page banners</caption>
                <thead>
                  <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider">
                    <th scope="col" className="py-3 px-4">
                      Banner
                    </th>
                    <th scope="col" className="py-3 px-3 whitespace-nowrap">
                      Order
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Schedule (IST)
                    </th>
                    <th scope="col" className="py-3 px-3 whitespace-nowrap">
                      Status
                    </th>
                    <th scope="col" className="py-3 px-3">
                      Activity
                    </th>
                    <th scope="col" className="py-3 px-4 text-right whitespace-nowrap">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {banners.map((banner) => {
                    const creator = banner.createdByName || banner.createdBy || 'Admin';
                    const updater = banner.updatedByName || banner.updatedBy;
                    return (
                      <tr
                        key={banner.id}
                        className="hover:bg-[var(--surface-2)]/70 transition-colors align-middle"
                      >
                        {/* Banner Thumbnail, Title, Type, Link */}
                        <td className="py-3.5 px-4 max-w-[320px]">
                          <div className="flex items-center gap-3 min-w-0">
                            <BannerThumbnail banner={banner} />
                            <div className="min-w-0 space-y-1">
                              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                                {formatBannerTypeLabel(banner.bannerType)}
                              </div>
                              <div
                                className="text-xs font-semibold text-[var(--text)] line-clamp-2 break-words"
                                title={banner.title}
                              >
                                {banner.title}
                              </div>
                              {banner.linkUrl && (
                                <div className="text-[11px] font-mono text-[var(--accent-text)] flex items-center gap-1 truncate">
                                  <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                                  <span className="truncate">{banner.linkUrl}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Display Order */}
                        <td className="py-3.5 px-3 font-mono font-semibold text-[var(--text)] tabular-nums whitespace-nowrap">
                          #{banner.displayOrder}
                        </td>

                        {/* Schedule (IST) */}
                        <td className="py-3.5 px-3 text-[11px] text-[var(--text-muted)] font-mono">
                          <div className="flex items-start gap-1.5">
                            <Calendar
                              className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[var(--text-subtle)]"
                              aria-hidden="true"
                            />
                            <div className="space-y-0.5 leading-snug">
                              <div className="whitespace-nowrap">
                                <span className="font-sans text-[var(--text-subtle)]">Starts </span>
                                {formatBannerIstDateTime(banner.startDate)}
                              </div>
                              <div className="whitespace-nowrap">
                                <span className="font-sans text-[var(--text-subtle)]">Ends </span>
                                {formatBannerIstDateTime(banner.endDate)}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Status Badge */}
                        <td className="py-3.5 px-3 whitespace-nowrap">
                          <BannerStatusBadge status={banner.status} />
                        </td>

                        {/* Created / Last Updated */}
                        <td className="py-3.5 px-3 text-[11px] text-[var(--text-muted)] space-y-1">
                          <div className="leading-snug">
                            <span className="text-[var(--text-subtle)]">Created by </span>
                            <span className="font-medium text-[var(--text)] whitespace-nowrap">{creator}</span>
                            <span className="block text-[var(--text-subtle)] whitespace-nowrap">
                              {formatBannerIstDate(banner.createdAt)}
                            </span>
                          </div>
                          {banner.updatedAt && (
                            <div className="leading-snug">
                              <span className="text-[var(--text-subtle)]">Updated by </span>
                              <span className="font-medium text-[var(--text-muted)] whitespace-nowrap">
                                {updater || 'Admin'}
                              </span>
                              <span className="block text-[var(--text-subtle)] whitespace-nowrap">
                                {formatBannerIstDate(banner.updatedAt)}
                              </span>
                            </div>
                          )}
                        </td>

                        {/* Row Actions */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          {renderRowActions(banner)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {totalCount > 0 && (
            <div className="p-3.5 border border-[var(--border)] bg-[var(--surface)] rounded-xl flex items-center justify-between gap-2 text-xs w-full min-w-0">
              <button
                type="button"
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="min-h-[44px] px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--surface)] transition-colors cursor-pointer inline-flex items-center justify-center touch-manipulation shrink-0"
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
                          className={`min-h-[44px] min-w-[44px] rounded-lg text-xs font-semibold border transition-colors cursor-pointer inline-flex items-center justify-center tabular-nums touch-manipulation ${
                            pg === currentPage
                              ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                              : 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface)]'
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
                  className="min-h-[44px] px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text)] font-semibold disabled:opacity-30 disabled:cursor-not-allowed hover:bg-[var(--surface)] transition-colors cursor-pointer inline-flex items-center justify-center touch-manipulation shrink-0"
                  aria-label="Go to next page"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit / View / Duplicate Dialog */}
      <BannerFormDialog
        isOpen={formState.isOpen}
        mode={formState.mode}
        banner={activeModalBanner}
        isSaving={createMutation.isPending || updateMutation.isPending}
        serverError={formState.serverError}
        onClose={() =>
          setFormState({ isOpen: false, mode: 'create', banner: null, serverError: null })
        }
        onSubmit={handleFormSubmit}
        onSwitchToDuplicate={(b) => openDuplicateDialog(b)}
      />

      {/* Show / Hide Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(visibilityTarget)}
        onClose={() => {
          if (!statusMutation.isPending) {
            setVisibilityTarget(null);
            setVisibilityError(null);
          }
        }}
        onConfirm={handleConfirmToggleVisibility}
        isLoading={statusMutation.isPending}
        title={visibilityTarget?.isActive ? 'Hide banner?' : 'Show banner?'}
        consequence={
          visibilityError ||
          (visibilityTarget?.isActive
            ? 'Customers will stop seeing this banner immediately after the cache refreshes.'
            : 'This banner will be shown to customers within its schedule.')
        }
        confirmText={visibilityTarget?.isActive ? 'Hide banner' : 'Show banner'}
        variant={visibilityTarget?.isActive ? 'danger' : 'primary'}
        summaryRows={
          visibilityTarget
            ? [
                { label: 'Title', value: visibilityTarget.title },
                { label: 'Type', value: formatBannerTypeLabel(visibilityTarget.bannerType) },
              ]
            : undefined
        }
      />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Legacy Mock Banners View (VITE_USE_MOCKS=true) — preserved unchanged
// ---------------------------------------------------------------------------

const MockBannersManager: React.FC = () => {
  const { currentAdmin, logAudit } = useAdmin();
  const [banners, setBanners] = useState<BannerItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Modal / Drawer state for Add/Edit
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingBanner, setEditingBanner] = useState<BannerItem | null>(null);

  // Form Fields
  const [formTitle, setFormTitle] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formAltText, setFormAltText] = useState('');
  const [formLinkUrl, setFormLinkUrl] = useState('');
  const [formStartDate, setFormStartDate] = useState('');
  const [formEndDate, setFormEndDate] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  // Confirmation dialogs
  const [deleteTarget, setDeleteTarget] = useState<BannerItem | null>(null);
  const [toggleVisibilityTarget, setToggleVisibilityTarget] = useState<BannerItem | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadBanners = async () => {
    setIsLoading(true);
    try {
      const data = await bannersService.getBanners();
      setBanners(data);
    } catch (err) {
      console.error(err);
      showToast('Failed to load promotional banners');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadBanners();
  }, []);

  const openAddForm = () => {
    setEditingBanner(null);
    setFormTitle('');
    setFormImageUrl('');
    setFormAltText('');
    setFormLinkUrl('');
    setFormStartDate('');
    setFormEndDate('');
    setFormIsActive(true);
    setFormError(null);
    setIsFormOpen(true);
  };

  const openEditForm = (banner: BannerItem) => {
    setEditingBanner(banner);
    setFormTitle(banner.title);
    setFormImageUrl(banner.imageUrl);
    setFormAltText(banner.altText);
    setFormLinkUrl(banner.linkUrl || '');
    setFormStartDate(banner.startDate || '');
    setFormEndDate(banner.endDate || '');
    setFormIsActive(banner.isActive);
    setFormError(null);
    setIsFormOpen(true);
  };

  const handleImageFile = async (file: File) => {
    setFormError(null);
    if (!BANNER_ALLOWED_MIME_TYPES.includes(file.type)) {
      setFormError('Invalid file format. Please upload JPG, PNG, or WebP images only.');
      return;
    }
    if (file.size > BANNER_MAX_SIZE_BYTES) {
      setFormError('File size exceeds the 2MB limit. Please upload an image under 2MB.');
      return;
    }

    try {
      setIsProcessingImage(true);
      const dataUrl = await processAndDownscaleImage(file);
      setFormImageUrl(dataUrl);
    } catch (err) {
      console.error(err);
      setFormError('Failed to process image. Please try another file.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formTitle.trim()) {
      setFormError('Banner title is required.');
      return;
    }
    if (!formImageUrl) {
      setFormError('Please upload an image for the promotional banner.');
      return;
    }
    if (!formAltText.trim()) {
      setFormError('Alt text is required for accessibility.');
      return;
    }
    if (formStartDate && formEndDate && formStartDate > formEndDate) {
      setFormError('Start date cannot be after end date.');
      return;
    }

    try {
      if (editingBanner) {
        const updateData: UpdateBannerRequest = {
          title: formTitle,
          imageUrl: formImageUrl,
          altText: formAltText,
          linkUrl: formLinkUrl,
          startDate: formStartDate,
          endDate: formEndDate,
          isActive: formIsActive,
        };
        const updated = await bannersService.updateBanner(editingBanner.id, updateData);
        logAudit(
          'BANNER_UPDATED',
          'system',
          updated.id,
          `Banner "${updated.title}" updated by ${currentAdmin?.fullName || currentAdmin?.name || 'Admin'}.`
        );
        showToast('Banner updated successfully.');
      } else {
        const createData: CreateBannerRequest = {
          title: formTitle,
          imageUrl: formImageUrl,
          altText: formAltText,
          linkUrl: formLinkUrl,
          startDate: formStartDate,
          endDate: formEndDate,
          isActive: formIsActive,
        };
        const created = await bannersService.createBanner(createData);
        logAudit(
          'BANNER_CREATED',
          'system',
          created.id,
          `Banner "${created.title}" created by ${currentAdmin?.fullName || currentAdmin?.name || 'Admin'}.`
        );
        showToast('New banner added successfully.');
      }
      setIsFormOpen(false);
      loadBanners();
    } catch (err) {
      console.error(err);
      setFormError(err instanceof Error ? err.message : 'Failed to save banner.');
    }
  };

  const handleMove = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= banners.length) return;

    const newBanners = [...banners];
    const [moved] = newBanners.splice(index, 1);
    newBanners.splice(targetIndex, 0, moved);

    setBanners(newBanners);
    const orderedIds = newBanners.map((b) => b.id);
    try {
      await bannersService.reorderBanners(orderedIds);
      logAudit(
        'BANNER_REORDERED',
        'system',
        moved.id,
        `Banner "${moved.title}" moved ${direction} to position ${targetIndex + 1}.`
      );
    } catch (err) {
      console.error(err);
      showToast('Failed to save banner order');
      loadBanners();
    }
  };

  const confirmToggleVisibility = async () => {
    if (!toggleVisibilityTarget) return;
    try {
      const updated = await bannersService.toggleBannerVisibility(toggleVisibilityTarget.id);
      logAudit(
        updated.isActive ? 'BANNER_ACTIVATED' : 'BANNER_DEACTIVATED',
        'system',
        updated.id,
        `Banner "${updated.title}" set to ${updated.isActive ? 'Active' : 'Hidden'} by ${currentAdmin?.fullName || currentAdmin?.name || 'Admin'}.`
      );
      showToast(`Banner "${updated.title}" is now ${updated.isActive ? 'active' : 'hidden'}.`);
      setToggleVisibilityTarget(null);
      loadBanners();
    } catch (err) {
      console.error(err);
      showToast('Failed to update banner visibility');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await bannersService.deleteBanner(deleteTarget.id);
      logAudit(
        'BANNER_DELETED',
        'system',
        deleteTarget.id,
        `Banner "${deleteTarget.title}" deleted by ${currentAdmin?.fullName || currentAdmin?.name || 'Admin'}.`
      );
      showToast('Banner deleted successfully.');
      setDeleteTarget(null);
      loadBanners();
    } catch (err) {
      console.error(err);
      showToast('Failed to delete banner');
    }
  };

  const liveBanners = banners.filter((b) => computeBannerStatus(b) === 'live');

  const getStatusBadge = (status: BannerStatus) => {
    switch (status) {
      case 'live':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Live
          </span>
        );
      case 'scheduled':
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-sky-500/10 text-sky-500 border border-sky-500/20">
            <Calendar className="w-3 h-3" />
            Scheduled
          </span>
        );
      case 'expired':
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)]">
            Expired
          </span>
        );
      case 'hidden':
      default:
        return (
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
            <EyeOff className="w-3 h-3" />
            Hidden
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-top-2 duration-200 text-sm">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">Promotional Banners</h1>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)]">
              Demo data
            </span>
          </div>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Manage carousel promotions, service announcements, and event passes on the customer mobile app.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddForm}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold rounded-lg text-sm shadow-xs transition-colors cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Banner
        </button>
      </div>

      {/* Customer App Live Preview Carousel */}
      <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[var(--accent)]" />
            <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Customer App Live Preview ({liveBanners.length} Live)
            </h2>
          </div>
          <span className="text-xs text-[var(--text-subtle)]">
            Only live, scheduled banners appear in the driver home carousel
          </span>
        </div>

        {liveBanners.length === 0 ? (
          <div className="p-6 text-center border border-dashed border-[var(--border)] rounded-lg text-sm text-[var(--text-muted)]">
            No live banners currently active. Hidden or out-of-schedule banners are omitted.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {liveBanners.map((banner, idx) => (
              <div
                key={banner.id}
                className="relative rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--surface-2)] shadow-xs group"
              >
                <div className="aspect-[3/1] w-full overflow-hidden bg-[var(--surface)] relative">
                  <img
                    src={banner.imageUrl}
                    alt={banner.altText}
                    className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                  />
                  <div className="absolute top-2 left-2 bg-black/60 backdrop-blur-xs text-white text-[10px] font-mono px-2 py-0.5 rounded">
                    #{idx + 1}
                  </div>
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-medium text-[var(--text)] truncate">{banner.title}</p>
                  {banner.linkUrl && (
                    <p className="text-[11px] text-[var(--accent-text)] flex items-center gap-1 mt-0.5 truncate">
                      <ExternalLink className="w-3 h-3 shrink-0" />
                      {banner.linkUrl}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* All Banners List Table */}
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
        <div className="p-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold text-[var(--text)]">All Configured Banners ({banners.length})</h2>
          <span className="text-xs text-[var(--text-muted)]">Use arrows to adjust customer display order</span>
        </div>

        {isLoading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-[var(--surface-2)] animate-pulse rounded-lg" />
            ))}
          </div>
        ) : banners.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ImageIcon className="w-10 h-10 text-[var(--text-subtle)] mx-auto" />
            <h3 className="text-sm font-medium text-[var(--text)]">No promotional banners yet</h3>
            <p className="text-xs text-[var(--text-muted)] max-w-sm mx-auto">
              Create your first promotional carousel banner to display updates, coupons, and announcements on the driver app.
            </p>
            <button
              type="button"
              onClick={openAddForm}
              className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 text-xs font-semibold bg-[var(--accent)] text-[var(--on-accent)] rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Banner
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[var(--border)]">
            {banners.map((banner, index) => {
              const status = computeBannerStatus(banner);
              return (
                <div
                  key={banner.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[var(--surface-2)] transition-colors"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="flex flex-col items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'up')}
                        disabled={index === 0}
                        aria-label={`Move ${banner.title} up`}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--border)] disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-xs font-mono font-semibold text-[var(--text-subtle)]">
                        {banner.displayOrder}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleMove(index, 'down')}
                        disabled={index === banners.length - 1}
                        aria-label={`Move ${banner.title} down`}
                        className="p-1 rounded text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--border)] disabled:opacity-20 disabled:cursor-not-allowed transition-colors cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="w-24 h-12 rounded-md overflow-hidden bg-[var(--bg)] border border-[var(--border)] shrink-0">
                      <img
                        src={banner.imageUrl}
                        alt={banner.altText}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--text)] truncate max-w-xs sm:max-w-md">
                          {banner.title}
                        </span>
                        {getStatusBadge(status)}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] flex-wrap">
                        <span>Alt: &quot;{banner.altText}&quot;</span>
                        {(banner.startDate || banner.endDate) && (
                          <span className="flex items-center gap-1 text-[var(--text-subtle)]">
                            <Calendar className="w-3 h-3" />
                            {banner.startDate || 'Immediate'} → {banner.endDate || 'Indefinite'}
                          </span>
                        )}
                        <span className="text-[var(--text-subtle)]">
                          Updated: {new Date(banner.updatedAt).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    <button
                      type="button"
                      onClick={() => setToggleVisibilityTarget(banner)}
                      aria-label={banner.isActive ? 'Hide banner' : 'Show banner'}
                      className={`p-2 rounded-lg border border-[var(--border)] text-xs font-medium transition-colors cursor-pointer flex items-center gap-1.5 ${
                        banner.isActive
                          ? 'bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text)]'
                          : 'bg-emerald-500/10 text-emerald-500 border-emerald-500/30'
                      }`}
                      title={banner.isActive ? 'Hide from app' : 'Activate in app'}
                    >
                      {banner.isActive ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Hide</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Show</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditForm(banner)}
                      aria-label={`Edit ${banner.title}`}
                      className="p-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] text-xs transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteTarget(banner)}
                      aria-label={`Delete ${banner.title}`}
                      className="p-2 rounded-lg bg-[var(--surface-2)] hover:bg-rose-500/10 text-rose-500 border border-[var(--border)] hover:border-rose-500/30 text-xs transition-colors cursor-pointer"
                      title="Delete banner"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add / Edit Drawer / Dialog */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsFormOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="banner-form-title"
            className="w-full max-w-xl bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl shadow-2xl p-6 overflow-y-auto max-h-[90vh] space-y-5 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
              <div>
                <h2 id="banner-form-title" className="text-base font-semibold text-[var(--text)]">
                  {editingBanner ? 'Edit Promotional Banner' : 'Add New Promotional Banner'}
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Appears in the header carousel of the ParkMitra driver application.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              <div className="space-y-1">
                <label htmlFor="banner-title" className="block text-xs font-medium text-[var(--text-muted)]">
                  Banner Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="banner-title"
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Diwali Weekend Flash Pass"
                  className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-[var(--text-muted)]">
                    Banner Image (JPG, PNG, WebP) <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[var(--text-subtle)] flex items-center gap-1">
                    <HelpCircle className="w-3 h-3" />
                    Recommended: {BANNER_RECOMMENDED_DIMENSIONS}
                  </span>
                </div>

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                    formImageUrl
                      ? 'border-[var(--border)] bg-[var(--surface-2)]'
                      : 'border-[var(--border)] hover:border-[var(--focus-ring)] bg-[var(--bg)]'
                  }`}
                >
                  {formImageUrl ? (
                    <div className="space-y-3">
                      <div className="relative aspect-[3/1] max-w-md mx-auto rounded-lg overflow-hidden border border-[var(--border)]">
                        <img src={formImageUrl} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                      <div className="flex items-center justify-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="px-3 py-1.5 text-xs font-medium bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
                        >
                          Replace Image
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormImageUrl('')}
                          className="px-3 py-1.5 text-xs font-medium text-rose-500 hover:bg-rose-500/10 border border-rose-500/20 rounded-lg transition-colors cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2 py-3">
                      <UploadCloud className="w-8 h-8 text-[var(--text-subtle)] mx-auto" />
                      <p className="text-xs text-[var(--text)] font-medium">
                        Drag and drop image here, or{' '}
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="text-[var(--accent)] hover:underline font-semibold cursor-pointer"
                        >
                          browse files
                        </button>
                      </p>
                      <p className="text-[11px] text-[var(--text-subtle)]">
                        Max size: 2MB. Optimized for 3:1 aspect ratio displays.
                      </p>
                    </div>
                  )}

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleImageFile(e.target.files[0]);
                      }
                    }}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="banner-alt" className="block text-xs font-medium text-[var(--text-muted)]">
                  Alt Text (for accessibility) <span className="text-rose-500">*</span>
                </label>
                <input
                  id="banner-alt"
                  type="text"
                  required
                  value={formAltText}
                  onChange={(e) => setFormAltText(e.target.value)}
                  placeholder="e.g. Promotional advertisement showcasing 20% discount on monthly subscriptions"
                  className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors"
                />
              </div>

              <div className="space-y-1">
                <label htmlFor="banner-link" className="block text-xs font-medium text-[var(--text-muted)]">
                  Click-Through Link URL (Optional)
                </label>
                <input
                  id="banner-link"
                  type="url"
                  value={formLinkUrl}
                  onChange={(e) => setFormLinkUrl(e.target.value)}
                  placeholder="https://dev.parkmitra.co.in/promo/diwali"
                  className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors font-mono text-xs"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label htmlFor="banner-start-date" className="block text-xs font-medium text-[var(--text-muted)]">
                    Start Date (Optional)
                  </label>
                  <input
                    id="banner-start-date"
                    type="date"
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="banner-end-date" className="block text-xs font-medium text-[var(--text-muted)]">
                    End Date (Optional)
                  </label>
                  <input
                    id="banner-end-date"
                    type="date"
                    value={formEndDate}
                    onChange={(e) => setFormEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors"
                  />
                </div>
              </div>

              <div className="p-3 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-[var(--text)]">Enable Banner</span>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    When enabled, banner shows during its scheduled window.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formIsActive}
                    onChange={(e) => setFormIsActive(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-[var(--border)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-[var(--accent)]" />
                </label>
              </div>

              <div className="pt-3 border-t border-[var(--border)] flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  className="px-4 py-2 text-xs font-medium bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessingImage}
                  className="px-4 py-2 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                >
                  {editingBanner ? 'Save Changes' : 'Create Banner'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Delete Promotional Banner?"
        consequence={`This will permanently remove "${deleteTarget?.title}" from the customer app carousel.`}
        confirmText="Delete Banner"
        variant="danger"
        summaryRows={
          deleteTarget
            ? [
                { label: 'Banner ID', value: deleteTarget.id },
                { label: 'Display Order', value: `#${deleteTarget.displayOrder}` },
              ]
            : undefined
        }
      />

      <ConfirmDialog
        isOpen={Boolean(toggleVisibilityTarget)}
        onClose={() => setToggleVisibilityTarget(null)}
        onConfirm={confirmToggleVisibility}
        title={toggleVisibilityTarget?.isActive ? 'Hide Banner from Customer App?' : 'Publish Banner to Customer App?'}
        consequence={
          toggleVisibilityTarget?.isActive
            ? `Banner "${toggleVisibilityTarget?.title}" will immediately be removed from the driver app carousel.`
            : `Banner "${toggleVisibilityTarget?.title}" will become visible to all drivers according to its schedule.`
        }
        confirmText={toggleVisibilityTarget?.isActive ? 'Hide Banner' : 'Publish Banner'}
        variant={toggleVisibilityTarget?.isActive ? 'danger' : 'primary'}
      />
    </div>
  );
};

export const BannersManager: React.FC = () => {
  if (isRealApi('banners')) {
    return <RealBannersManager />;
  }
  return <MockBannersManager />;
};
