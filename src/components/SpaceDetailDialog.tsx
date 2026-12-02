import React, { useState, useEffect, useMemo, useRef, useId } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  X,
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  ShieldCheck,
  Check,
  Ban,
  AlertTriangle,
  AlertCircle,
  Loader2,
  User as UserIcon,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  Save,
  RotateCcw,
  Star,
} from 'lucide-react';
import {
  AdminChecklistState,
  AdminSpaceDetail,
} from '../types';
import { useAdmin } from '../context/AdminContext';
import {
  useAdminSpace,
  useAdminSpaceReviews,
  useUpdateSpaceVerification,
  useReviewSpace,
} from '../hooks/useAdminSpaces';
import {
  ChecklistDraftMap,
  SpaceDetailTab,
  CHECKLIST_REMARK_MAX_LENGTH,
  SPACE_REASON_MIN_LENGTH,
  SPACE_REASON_MAX_LENGTH,
  buildChecklistDraft,
  getDefaultSpaceDetailTab,
  getSpaceMandatoryProgress,
  getChecklistValidationErrors,
  getChangedChecklistItems,
  canEditSpaceVerification,
  canToggleSpaceAvailability,
  formatSpaceCapacity,
  formatSpaceIstDate,
  formatSpaceIstDateTime,
  extractSpaceErrorCode,
  formatSpaceErrorMessage,
  groupChecklistByCategory,
} from '../utils/spaces';
import { formatINR } from '../utils/revenue';
import { AMENITIES } from '../constants/amenities';
import { SpaceStatusBadge } from './SpaceStatusBadge';
import { SpaceReviewsTab } from './SpaceReviewsTab';
import { ErrorState } from './common/ErrorState';
import { DrawerSkeleton } from './common/Skeletons';
import { ConfirmDialog } from './ConfirmDialog';

export interface SpaceDetailDialogProps {
  spaceId: string | null;
  onClose: () => void;
  onRequestAvailability: (detail: AdminSpaceDetail, mode: 'disable' | 'enable') => void;
  onToast: (message: string) => void;
}

export const SpaceDetailDialog: React.FC<SpaceDetailDialogProps> = ({
  spaceId,
  onClose,
  onRequestAvailability,
  onToast,
}) => {
  const { currentUser } = useAdmin();
  const queryClient = useQueryClient();
  const titleId = useId();
  const rejectTitleId = useId();
  const rejectReasonId = useId();
  const verificationTabId = useId();
  const reviewsTabId = useId();
  const verificationPanelId = useId();
  const reviewsPanelId = useId();

  const dialogRef = useRef<HTMLDivElement>(null);
  const rejectDialogRef = useRef<HTMLDivElement>(null);
  const verificationTabRef = useRef<HTMLButtonElement>(null);
  const reviewsTabRef = useRef<HTMLButtonElement>(null);

  const {
    data: detail,
    isLoading,
    error: detailError,
    refetch: refetchDetail,
  } = useAdminSpace(spaceId);

  const updateVerificationMutation = useUpdateSpaceVerification();
  const reviewMutation = useReviewSpace();

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [failedPhotos, setFailedPhotos] = useState<Record<number, boolean>>({});
  const [draft, setDraft] = useState<ChecklistDraftMap>({});
  const [actionError, setActionError] = useState<string | null>(null);
  const [userTab, setUserTab] = useState<SpaceDetailTab | null>(null);
  const [reviewsPage, setReviewsPage] = useState(1);

  // Nested dialogs
  const [isApproveConfirmOpen, setIsApproveConfirmOpen] = useState(false);
  const [isRejectDialogOpen, setIsRejectDialogOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  const role = currentUser?.role ?? null;
  const adminName = currentUser?.fullName || currentUser?.name || 'Admin';

  const activeTab: SpaceDetailTab = userTab ?? getDefaultSpaceDetailTab(detail?.status);
  const isReviewsTabOpen = Boolean(
    spaceId && detail && detail.id === spaceId && activeTab === 'reviews'
  );

  const {
    data: reviewsData,
    isLoading: isReviewsLoading,
    isFetching: isReviewsFetching,
    error: reviewsError,
    refetch: refetchReviews,
  } = useAdminSpaceReviews(spaceId, reviewsPage, isReviewsTabOpen);

  // Reset local state when opening another space or receiving updated checklist
  useEffect(() => {
    setActivePhotoIndex(0);
    setFailedPhotos({});
    setActionError(null);
    setUserTab(null);
    setReviewsPage(1);
    setIsApproveConfirmOpen(false);
    setIsRejectDialogOpen(false);
    setRejectReason('');
    setRejectError(null);
  }, [spaceId]);

  useEffect(() => {
    if (detail?.checklist) {
      setDraft(buildChecklistDraft(detail.checklist));
    }
  }, [detail]);

  const isBusy =
    updateVerificationMutation.isPending || reviewMutation.isPending;

  // Body scroll lock, Esc key, and focus trap
  useEffect(() => {
    if (!spaceId) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      // Sub-dialogs handle their own Esc first
      if (isApproveConfirmOpen) return;
      if (isRejectDialogOpen) {
        if (e.key === 'Escape' && !reviewMutation.isPending) {
          e.preventDefault();
          setIsRejectDialogOpen(false);
        }
        return;
      }

      if (e.key === 'Escape' && !isBusy) {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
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
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [spaceId, isBusy, isApproveConfirmOpen, isRejectDialogOpen, reviewMutation.isPending, onClose]);

  const checklistEntries = useMemo(() => {
    if (!detail?.checklist) return [];
    // Show active items, plus any inactive item that already had historical non-pending data
    return detail.checklist.filter((item) => item.active || item.state !== 'pending');
  }, [detail?.checklist]);

  const groupedChecklist = useMemo(
    () => groupChecklistByCategory(checklistEntries),
    [checklistEntries]
  );

  const progress = useMemo(
    () => getSpaceMandatoryProgress(detail?.checklist || [], draft),
    [detail?.checklist, draft]
  );

  const changedItems = useMemo(
    () => getChangedChecklistItems(detail?.checklist || [], draft),
    [detail?.checklist, draft]
  );

  const validationErrors = useMemo(
    () => getChecklistValidationErrors(detail?.checklist || [], draft),
    [detail?.checklist, draft]
  );

  if (!spaceId) return null;

  const canEdit = Boolean(detail && canEditSpaceVerification(role, detail.status));
  const canToggleAvail = Boolean(detail && canToggleSpaceAvailability(role, detail.status));
  const canApprove =
    canEdit && progress.allMandatoryVerified && validationErrors.length === 0 && !isBusy;

  const handleStateChange = (itemId: string, nextState: AdminChecklistState) => {
    if (!canEdit) return;
    setActionError(null);
    setDraft((prev) => ({
      ...prev,
      [itemId]: {
        state: nextState,
        remark: prev[itemId]?.remark ?? '',
      },
    }));
  };

  const handleRemarkChange = (itemId: string, remark: string) => {
    if (!canEdit) return;
    setActionError(null);
    setDraft((prev) => ({
      ...prev,
      [itemId]: {
        state: prev[itemId]?.state ?? 'pending',
        remark,
      },
    }));
  };

  const handleConflictRefresh = () => {
    queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    refetchDetail();
  };

  const handleSaveProgress = async () => {
    if (!detail || !canEdit || changedItems.length === 0 || isBusy) return;
    if (validationErrors.length > 0) {
      setActionError(validationErrors[0]);
      return;
    }

    setActionError(null);
    try {
      await updateVerificationMutation.mutateAsync({
        id: detail.id,
        payload: { items: changedItems },
        adminName,
      });
      onToast('Verification progress saved');
    } catch (err: any) {
      const code = extractSpaceErrorCode(err);
      setActionError(formatSpaceErrorMessage(err, 'verification'));
      if (code === 'SPACE_NOT_PENDING') {
        handleConflictRefresh();
      }
    }
  };

  const handleConfirmApprove = async () => {
    if (!detail || !canApprove) return;
    setActionError(null);
    try {
      if (changedItems.length > 0) {
        await updateVerificationMutation.mutateAsync({
          id: detail.id,
          payload: { items: changedItems },
          adminName,
        });
      }
      await reviewMutation.mutateAsync({
        id: detail.id,
        payload: { action: 'approve' },
        adminName,
      });
      setIsApproveConfirmOpen(false);
      onToast(`"${detail.title}" approved and published live`);
      onClose();
    } catch (err: any) {
      const code = extractSpaceErrorCode(err);
      setIsApproveConfirmOpen(false);
      setActionError(formatSpaceErrorMessage(err, 'review'));
      if (code === 'SPACE_NOT_PENDING') {
        handleConflictRefresh();
      }
    }
  };

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail || isBusy) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < SPACE_REASON_MIN_LENGTH || trimmed.length > SPACE_REASON_MAX_LENGTH) {
      setRejectError(
        `Please enter a reason between ${SPACE_REASON_MIN_LENGTH} and ${SPACE_REASON_MAX_LENGTH} characters.`
      );
      return;
    }

    setRejectError(null);
    try {
      await reviewMutation.mutateAsync({
        id: detail.id,
        payload: { action: 'reject', reason: trimmed },
        adminName,
      });
      setIsRejectDialogOpen(false);
      onToast(`"${detail.title}" rejected`);
      onClose();
    } catch (err: any) {
      const code = extractSpaceErrorCode(err);
      const msg = formatSpaceErrorMessage(err, 'review');
      if (code === 'SPACE_NOT_PENDING') {
        setIsRejectDialogOpen(false);
        setActionError(msg);
        handleConflictRefresh();
      } else {
        setRejectError(msg);
      }
    }
  };

  const photos = detail?.imageUrls || [];
  const activePhotoUrl = photos[activePhotoIndex] || photos[0] || null;
  const activePhotoFailed = Boolean(failedPhotos[activePhotoIndex]);

  const trimmedRejectLen = rejectReason.trim().length;
  const isRejectReasonValid =
    trimmedRejectLen >= SPACE_REASON_MIN_LENGTH && trimmedRejectLen <= SPACE_REASON_MAX_LENGTH;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 max-sm:p-0"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isBusy && !isApproveConfirmOpen && !isRejectDialogOpen) {
            onClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          className="w-full max-w-5xl bg-[var(--surface)] border border-[var(--border)] rounded-xl max-sm:rounded-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:max-w-none shadow-2xl overflow-hidden flex flex-col max-h-[92dvh]"
        >
          {/* Sticky Modal Header */}
          <header className="p-4 sm:p-5 border-b border-[var(--border)] flex items-start justify-between gap-3 bg-[var(--surface)] shrink-0">
            <div className="min-w-0 flex-1">
              {detail ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-subtle)]">
                    <span className="font-mono font-medium text-[var(--text-muted)]">
                      {detail.spaceReference || detail.id}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Submitted {formatSpaceIstDate(detail.createdAt)}</span>
                    <SpaceStatusBadge status={detail.status} />
                    {detail.status === 'pending' && (
                      <span className="font-semibold text-[var(--accent-text)] bg-[var(--accent-subtle)] px-2 py-0.5 rounded">
                        Progress: {progress.verifiedMandatory} of {progress.totalMandatory} verified
                      </span>
                    )}
                  </div>
                  <h2
                    id={titleId}
                    className="text-base sm:text-lg font-bold text-[var(--text)] truncate mt-1"
                  >
                    {detail.title}
                  </h2>
                </>
              ) : (
                <h2 id={titleId} className="text-base font-bold text-[var(--text)]">
                  Parking Space Details
                </h2>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40"
              aria-label="Close space details"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </header>

          {/* Scrollable Body */}
          <div className="p-4 sm:p-6 overflow-y-auto overscroll-contain space-y-5 text-xs flex-1">
            {isLoading ? (
              <DrawerSkeleton />
            ) : detailError || !detail ? (
              <ErrorState
                error={detailError}
                title="Unable to Load Parking Space"
                message={formatSpaceErrorMessage(detailError, 'detail')}
                onRetry={() => refetchDetail()}
              />
            ) : (
              <>
                {actionError && (
                  <div
                    role="alert"
                    className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-[var(--status-danger)] flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                    <div className="flex-1">
                      <p className="font-semibold">{actionError}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActionError(null)}
                      aria-label="Dismiss error"
                      className="text-[var(--status-danger)] hover:opacity-80 p-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
                  {/* Column 1: Photos, Location & Property, Tariffs, Amenities, Host, Review/Disabled Info */}
                  <div className="space-y-4">
                    {/* Photos Gallery */}
                    <section className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <h3 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                          <Camera className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                          <span>Photos ({photos.length})</span>
                        </h3>
                      </div>

                      <div className="relative h-56 sm:h-64 bg-[var(--surface-2)] rounded-lg overflow-hidden border border-[var(--border)] flex items-center justify-center">
                        {activePhotoUrl && !activePhotoFailed ? (
                          <img
                            src={activePhotoUrl}
                            alt={`Photo ${activePhotoIndex + 1} of ${detail.title}`}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedPhotos((prev) => ({
                                ...prev,
                                [activePhotoIndex]: true,
                              }))
                            }
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="flex flex-col items-center justify-center text-[var(--text-subtle)] gap-2 p-4">
                            <Camera className="w-8 h-8 opacity-40" aria-hidden="true" />
                            <span className="text-xs font-medium">No photo available</span>
                          </div>
                        )}

                        {photos.length > 1 && (
                          <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none">
                            <button
                              type="button"
                              onClick={() =>
                                setActivePhotoIndex((prev) =>
                                  prev > 0 ? prev - 1 : photos.length - 1
                                )
                              }
                              className="pointer-events-auto min-w-[44px] min-h-[44px] rounded-full bg-black/60 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                              aria-label="Previous photo"
                            >
                              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setActivePhotoIndex((prev) =>
                                  prev < photos.length - 1 ? prev + 1 : 0
                                )
                              }
                              className="pointer-events-auto min-w-[44px] min-h-[44px] rounded-full bg-black/60 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                              aria-label="Next photo"
                            >
                              <ChevronRight className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        )}
                      </div>

                      {photos.length > 1 && (
                        <div className="flex gap-2 overflow-x-auto pb-1">
                          {photos.map((photo, idx) => (
                            <button
                              key={`${photo}-${idx}`}
                              type="button"
                              onClick={() => setActivePhotoIndex(idx)}
                              aria-label={`View photo ${idx + 1} of ${detail.title}`}
                              className={`w-20 h-16 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer bg-[var(--surface-2)] ${
                                activePhotoIndex === idx
                                  ? 'border-[var(--accent)] ring-2 ring-[var(--accent-subtle)]'
                                  : 'border-[var(--border)] opacity-70 hover:opacity-100'
                              }`}
                            >
                              {!failedPhotos[idx] ? (
                                <img
                                  src={photo}
                                  alt={`Photo ${idx + 1} of ${detail.title}`}
                                  loading="lazy"
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedPhotos((prev) => ({ ...prev, [idx]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-subtle)]">
                                  <Camera className="w-4 h-4 opacity-50" aria-hidden="true" />
                                </div>
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </section>

                    {/* Location & Property */}
                    <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                      <h3 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                        <span>Location &amp; Property</span>
                      </h3>
                      <p className="text-xs text-[var(--text)] leading-relaxed">
                        {detail.address}, {detail.city}
                      </p>
                      {detail.description && (
                        <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                          {detail.description}
                        </p>
                      )}
                      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-[var(--border)] text-[11px]">
                        <div>
                          <span className="text-[var(--text-subtle)] block">GPS Coordinates</span>
                          <span className="font-mono text-[var(--text)]">
                            {detail.lat}, {detail.lng}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--text-subtle)] block">Timezone</span>
                          <span className="font-mono text-[var(--text)]">{detail.timezone}</span>
                        </div>
                        <div className="col-span-2 pt-1">
                          <span className="text-[var(--text-subtle)] block">Bay Capacity</span>
                          <span className="font-mono font-semibold text-[var(--text)]">
                            {formatSpaceCapacity(detail.carSlots, detail.bikeSlots)}
                          </span>
                        </div>
                      </div>
                    </section>

                    {/* Tariffs (Hourly & Daily only) */}
                    <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                      <h3 className="font-semibold text-[var(--text)]">Tariffs</h3>
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <span className="text-[11px] text-[var(--text-subtle)] block">
                            Hourly rate
                          </span>
                          <span className="font-mono font-bold text-sm text-[var(--text)] tabular-nums">
                            {formatINR(detail.pricePerHour)}/hr
                          </span>
                        </div>
                        {detail.pricePerDay != null && (
                          <div>
                            <span className="text-[11px] text-[var(--text-subtle)] block">
                              Daily rate
                            </span>
                            <span className="font-mono font-bold text-sm text-[var(--text)] tabular-nums">
                              {formatINR(detail.pricePerDay)}/day
                            </span>
                          </div>
                        )}
                      </div>
                    </section>

                    {/* Amenities */}
                    <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                      <h3 className="font-semibold text-[var(--text)]">Amenities</h3>
                      {detail.features && detail.features.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {detail.features.map((featureName) => {
                            const amenity = AMENITIES.find((a) => a.value === featureName);
                            const Icon = amenity?.icon;
                            return (
                              <span
                                key={featureName}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--surface)] text-[var(--text)] border border-[var(--border)]"
                              >
                                {Icon && (
                                  <Icon className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                                )}
                                <span>{featureName}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--text-subtle)] italic">
                          No amenities listed
                        </p>
                      )}
                    </section>

                    {/* Host Details */}
                    <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                          <UserIcon className="w-4 h-4 text-[var(--accent-text)]" aria-hidden="true" />
                          <span>Host</span>
                        </h3>
                        {detail.hostPhoneVerified ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                            <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                            <span>Phone verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-[var(--surface)] text-[var(--text-muted)] border border-[var(--border)]">
                            <XCircle className="w-3 h-3" aria-hidden="true" />
                            <span>Phone not verified</span>
                          </span>
                        )}
                      </div>

                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-[var(--text)]">{detail.hostName}</p>
                        {detail.hostMobile && (
                          <p className="text-[var(--text-muted)] font-mono flex items-center gap-1.5">
                            <Phone className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                            <span>{detail.hostMobile}</span>
                          </p>
                        )}
                        {detail.hostEmail && (
                          <p className="text-[var(--text-muted)] flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[var(--text-subtle)]" aria-hidden="true" />
                            <span>{detail.hostEmail}</span>
                          </p>
                        )}
                      </div>
                    </section>

                    {/* Review Details / Rejection / Disabled Boxes */}
                    {(detail.reviewedByName ||
                      detail.reviewedAt ||
                      detail.rejectionReason ||
                      detail.reapplyCount > 0) && (
                      <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-2">
                        <h3 className="font-semibold text-[var(--text)]">Review Details</h3>
                        {(detail.reviewedByName || detail.reviewedAt) && (
                          <p className="text-xs text-[var(--text-muted)]">
                            Reviewed by{' '}
                            <strong className="text-[var(--text)]">
                              {detail.reviewedByName || 'Admin'}
                            </strong>
                            {detail.reviewedAt
                              ? ` on ${formatSpaceIstDateTime(detail.reviewedAt)}`
                              : ''}
                          </p>
                        )}
                        {detail.reapplyCount > 0 && (
                          <p className="text-xs text-[var(--status-info)] font-medium">
                            Resubmitted {detail.reapplyCount} time(s)
                          </p>
                        )}
                        {detail.rejectionReason && (
                          <div className="p-3 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] space-y-1">
                            <span className="text-[11px] font-semibold uppercase tracking-wider block">
                              Rejection reason
                            </span>
                            <p className="text-xs text-[var(--text)]">{detail.rejectionReason}</p>
                          </div>
                        )}
                      </section>
                    )}

                    {(detail.status === 'disabled' || detail.disabledReason) && (
                      <section className="p-4 rounded-lg bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] space-y-1.5">
                        <h3 className="font-semibold text-[var(--status-warning)] flex items-center gap-1.5">
                          <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          <span>Space Disabled</span>
                        </h3>
                        {detail.disabledReason && (
                          <p className="text-xs text-[var(--text)]">{detail.disabledReason}</p>
                        )}
                        {(detail.disabledByName || detail.disabledAt) && (
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Disabled by {detail.disabledByName || 'Staff'}
                            {detail.disabledAt
                              ? ` on ${formatSpaceIstDateTime(detail.disabledAt)}`
                              : ''}
                          </p>
                        )}
                      </section>
                    )}
                  </div>

                  {/* Column 2: Verification & Reviews Tabs */}
                  <div className="space-y-4 min-w-0">
                    <div
                      role="tablist"
                      aria-label="Space inspection sections"
                      className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[var(--surface-2)] border border-[var(--border)]"
                    >
                      <button
                        ref={verificationTabRef}
                        id={verificationTabId}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'verification'}
                        aria-controls={verificationPanelId}
                        tabIndex={activeTab === 'verification' ? 0 : -1}
                        onClick={() => setUserTab('verification')}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowRight' || e.key === 'End') {
                            e.preventDefault();
                            setUserTab('reviews');
                            reviewsTabRef.current?.focus();
                          } else if (e.key === 'ArrowLeft' || e.key === 'Home') {
                            e.preventDefault();
                            setUserTab(e.key === 'ArrowLeft' ? 'reviews' : 'verification');
                            (e.key === 'ArrowLeft' ? reviewsTabRef : verificationTabRef).current?.focus();
                          }
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                          activeTab === 'verification'
                            ? 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent'
                        }`}
                      >
                        <ShieldCheck
                          className={`w-4 h-4 shrink-0 ${
                            activeTab === 'verification'
                              ? 'text-[var(--accent-text)]'
                              : 'text-[var(--text-subtle)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>Verification</span>
                      </button>

                      <button
                        ref={reviewsTabRef}
                        id={reviewsTabId}
                        type="button"
                        role="tab"
                        aria-selected={activeTab === 'reviews'}
                        aria-controls={reviewsPanelId}
                        tabIndex={activeTab === 'reviews' ? 0 : -1}
                        onClick={() => setUserTab('reviews')}
                        onKeyDown={(e) => {
                          if (e.key === 'ArrowLeft' || e.key === 'Home') {
                            e.preventDefault();
                            setUserTab('verification');
                            verificationTabRef.current?.focus();
                          } else if (e.key === 'ArrowRight' || e.key === 'End') {
                            e.preventDefault();
                            setUserTab(e.key === 'ArrowRight' ? 'verification' : 'reviews');
                            (e.key === 'ArrowRight' ? verificationTabRef : reviewsTabRef).current?.focus();
                          }
                        }}
                        className={`min-h-[44px] px-3 py-2 rounded-md text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                          activeTab === 'reviews'
                            ? 'bg-[var(--surface)] text-[var(--text)] border border-[var(--border-strong)] shadow-xs'
                            : 'text-[var(--text-muted)] hover:text-[var(--text)] border border-transparent'
                        }`}
                      >
                        <Star
                          className={`w-4 h-4 shrink-0 ${
                            activeTab === 'reviews'
                              ? 'text-[var(--accent-text)]'
                              : 'text-[var(--text-subtle)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>
                          {reviewsData?.summary?.reviewCount !== undefined
                            ? `Reviews (${reviewsData.summary.reviewCount})`
                            : 'Reviews'}
                        </span>
                      </button>
                    </div>

                    {activeTab === 'verification' ? (
                      <div
                        id={verificationPanelId}
                        role="tabpanel"
                        aria-labelledby={verificationTabId}
                      >
                        <section className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-4">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                              <ShieldCheck
                                className="w-4 h-4 text-[var(--accent-text)]"
                                aria-hidden="true"
                              />
                              <span>Verification Checklist</span>
                            </h3>
                        <span className="text-[11px] font-semibold text-[var(--accent-text)] bg-[var(--accent-subtle)] px-2 py-0.5 rounded">
                          {progress.verifiedMandatory} of {progress.totalMandatory} mandatory verified
                        </span>
                      </div>

                      <p className="text-[11px] text-[var(--text-muted)] leading-relaxed">
                        {canEdit
                          ? 'Inspect each item and mark Mandatory criteria Verified before approving and publishing live.'
                          : 'Read-only verification record for this parking space.'}
                      </p>

                      {groupedChecklist.length === 0 ? (
                        <p className="text-xs text-[var(--text-subtle)] italic">
                          No verification checklist items configured.
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {groupedChecklist.map(([category, entries]) => (
                            <div key={category} className="space-y-2">
                              <h4 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)] border-b border-[var(--border)] pb-1">
                                {category}
                              </h4>

                              <div className="space-y-2.5">
                                {entries.map((entry) => {
                                  const draftItem = draft[entry.itemId] || {
                                    state: entry.state,
                                    remark: entry.remark || '',
                                  };
                                  const isItemEditable = canEdit && entry.active;
                                  const isNa = draftItem.state === 'na';

                                  return (
                                    <div
                                      key={entry.itemId}
                                      className={`p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-2 ${
                                        !entry.active ? 'opacity-70' : ''
                                      }`}
                                    >
                                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                                        <div className="min-w-0">
                                          <div className="flex items-center gap-1.5 flex-wrap">
                                            <span className="font-semibold text-[var(--text)]">
                                              {entry.label}
                                            </span>
                                            {entry.mandatory ? (
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]">
                                                Mandatory
                                              </span>
                                            ) : (
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)]">
                                                Optional
                                              </span>
                                            )}
                                            {!entry.active && (
                                              <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                                Inactive
                                              </span>
                                            )}
                                          </div>
                                          {entry.description && (
                                            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                              {entry.description}
                                            </p>
                                          )}
                                          {(entry.verifiedByName || entry.verifiedAt) && (
                                            <p className="text-[10px] text-[var(--status-success)] mt-1 font-mono">
                                              Verified by {entry.verifiedByName || 'Staff'}
                                              {entry.verifiedAt
                                                ? ` · ${formatSpaceIstDateTime(entry.verifiedAt)}`
                                                : ''}
                                            </p>
                                          )}
                                        </div>

                                        {/* State Selector */}
                                        <div
                                          role="group"
                                          aria-label={`Verification state for ${entry.label}`}
                                          className="flex items-center gap-1 shrink-0"
                                        >
                                          <button
                                            type="button"
                                            disabled={!isItemEditable}
                                            onClick={() => handleStateChange(entry.itemId, 'pending')}
                                            className={`min-h-[36px] px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                                              draftItem.state === 'pending'
                                                ? 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--border-strong)] font-bold'
                                                : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--text)]'
                                            } ${
                                              isItemEditable ? 'cursor-pointer' : 'cursor-default opacity-80'
                                            }`}
                                          >
                                            Pending
                                          </button>

                                          <button
                                            type="button"
                                            disabled={!isItemEditable}
                                            onClick={() => handleStateChange(entry.itemId, 'verified')}
                                            className={`min-h-[36px] px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors ${
                                              draftItem.state === 'verified'
                                                ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                                                : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--status-success)]'
                                            } ${
                                              isItemEditable ? 'cursor-pointer' : 'cursor-default opacity-80'
                                            }`}
                                          >
                                            Verified
                                          </button>

                                          {!entry.mandatory && (
                                            <button
                                              type="button"
                                              disabled={!isItemEditable}
                                              onClick={() => handleStateChange(entry.itemId, 'na')}
                                              className={`min-h-[36px] px-2.5 py-1 rounded text-[11px] font-medium border transition-colors ${
                                                draftItem.state === 'na'
                                                  ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)] font-bold'
                                                  : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--status-warning)]'
                                              } ${
                                                isItemEditable ? 'cursor-pointer' : 'cursor-default opacity-80'
                                              }`}
                                            >
                                              N/A
                                            </button>
                                          )}
                                        </div>
                                      </div>

                                      {/* Remark input when N/A or remark already exists */}
                                      {(isNa || draftItem.remark) && (
                                        <div className="pt-1 space-y-1">
                                          <label
                                            htmlFor={`remark-${entry.itemId}`}
                                            className="sr-only"
                                          >
                                            Remark for {entry.label}
                                          </label>
                                          <input
                                            id={`remark-${entry.itemId}`}
                                            type="text"
                                            maxLength={CHECKLIST_REMARK_MAX_LENGTH}
                                            readOnly={!isItemEditable}
                                            disabled={!isItemEditable}
                                            value={draftItem.remark}
                                            onChange={(e) =>
                                              handleRemarkChange(entry.itemId, e.target.value)
                                            }
                                            placeholder={
                                              isNa
                                                ? 'Remark is required for N/A (max 300 chars)...'
                                                : 'Remark...'
                                            }
                                            className={`w-full min-h-[38px] px-2.5 bg-[var(--surface-2)] border rounded text-base sm:text-xs text-[var(--text)] ${
                                              isNa && !draftItem.remark.trim()
                                                ? 'border-[var(--status-danger)] placeholder:text-[var(--status-danger)]'
                                                : 'border-[var(--border)]'
                                            }`}
                                          />
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Save Progress CTA when draft is dirty */}
                      {canEdit && changedItems.length > 0 && (
                        <div className="pt-2 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {changedItems.length} unsaved checklist change(s)
                          </span>
                          <button
                            type="button"
                            onClick={handleSaveProgress}
                            disabled={isBusy}
                            className="min-h-[44px] px-4 py-2 rounded-lg bg-[var(--surface)] hover:bg-[var(--surface-2)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                          >
                            {updateVerificationMutation.isPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Save className="w-3.5 h-3.5 text-[var(--accent-text)]" aria-hidden="true" />
                            )}
                            <span>Save progress</span>
                          </button>
                        </div>
                      )}
                        </section>
                      </div>
                    ) : (
                      <div
                        id={reviewsPanelId}
                        role="tabpanel"
                        aria-labelledby={reviewsTabId}
                      >
                        <SpaceReviewsTab
                          spaceId={detail.id}
                          page={reviewsPage}
                          onPageChange={setReviewsPage}
                          data={reviewsData}
                          isLoading={isReviewsLoading}
                          isFetching={isReviewsFetching}
                          error={reviewsError}
                          onRetry={() => refetchReviews()}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sticky Footer */}
          <footer className="p-4 border-t border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0 pb-[max(16px,env(safe-area-inset-bottom))]">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="min-h-[44px] px-4 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] border border-[var(--border)] rounded-lg order-last sm:order-first cursor-pointer disabled:opacity-50"
            >
              Close
            </button>

            {detail && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {canEdit && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRejectReason('');
                        setRejectError(null);
                        setIsRejectDialogOpen(true);
                      }}
                      disabled={isBusy}
                      className="min-h-[44px] px-4 text-xs font-semibold text-[var(--status-danger)] bg-transparent hover:bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-4 h-4" aria-hidden="true" />
                      <span>Reject</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsApproveConfirmOpen(true)}
                      disabled={!canApprove}
                      title={
                        !progress.allMandatoryVerified
                          ? 'Every mandatory active checklist item must be Verified first'
                          : validationErrors.length > 0
                          ? validationErrors[0]
                          : 'Approve & Publish Live'
                      }
                      className="min-h-[44px] px-5 text-xs font-semibold rounded-lg transition-colors shadow-xs flex items-center justify-center gap-1.5 text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {reviewMutation.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <Check className="w-4 h-4" aria-hidden="true" />
                      )}
                      <span>Approve &amp; Publish Live</span>
                    </button>
                  </>
                )}

                {canToggleAvail && detail.status === 'live' && (
                  <button
                    type="button"
                    onClick={() => onRequestAvailability(detail, 'disable')}
                    className="min-h-[44px] px-4 text-xs font-semibold text-[var(--status-danger)] bg-transparent hover:bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg transition-colors cursor-pointer"
                  >
                    Disable
                  </button>
                )}

                {canToggleAvail && detail.status === 'disabled' && (
                  <button
                    type="button"
                    onClick={() => onRequestAvailability(detail, 'enable')}
                    className="min-h-[44px] px-4 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] rounded-lg transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enable</span>
                  </button>
                )}
              </div>
            )}
          </footer>
        </div>
      </div>

      {/* Approve ConfirmDialog */}
      <ConfirmDialog
        isOpen={isApproveConfirmOpen}
        onClose={() => {
          if (!isBusy) setIsApproveConfirmOpen(false);
        }}
        onConfirm={handleConfirmApprove}
        title="Approve & Publish Live"
        consequence="This space will be published and drivers can book it."
        confirmLabel="Approve & Publish Live"
        variant="primary"
        isLoading={isBusy}
      />

      {/* Reject ConfirmDialog with Mandatory Reason */}
      {isRejectDialogOpen && detail && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center p-4 max-sm:p-0 bg-black/60 backdrop-blur-xs"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget && !reviewMutation.isPending) {
              setIsRejectDialogOpen(false);
            }
          }}
        >
          <div
            ref={rejectDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={rejectTitleId}
            className="w-full max-w-md bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] rounded-xl max-sm:rounded-none max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:max-w-none shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]"
          >
            <header className="px-5 py-4 border-b border-[var(--border)] flex items-start justify-between gap-3 shrink-0">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] flex items-center justify-center shrink-0">
                  <Ban className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <h3 id={rejectTitleId} className="text-base font-semibold text-[var(--text)]">
                    Reject parking space?
                  </h3>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                    {detail.title}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsRejectDialogOpen(false)}
                disabled={reviewMutation.isPending}
                aria-label="Close reject dialog"
                className="min-w-[44px] min-h-[44px] -mr-2 -mt-1 flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer disabled:opacity-40"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </header>

            <form
              id="reject-space-form"
              onSubmit={handleConfirmReject}
              className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4"
            >
              {rejectError && (
                <div
                  role="alert"
                  className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-start gap-2"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{rejectError}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor={rejectReasonId}
                    className="block text-xs font-semibold text-[var(--text)]"
                  >
                    Rejection reason <span className="text-[var(--status-danger)]">*</span>
                  </label>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      trimmedRejectLen > SPACE_REASON_MAX_LENGTH
                        ? 'text-[var(--status-danger)] font-semibold'
                        : trimmedRejectLen >= SPACE_REASON_MIN_LENGTH
                        ? 'text-[var(--status-success)]'
                        : 'text-[var(--text-subtle)]'
                    }`}
                  >
                    {trimmedRejectLen}/{SPACE_REASON_MAX_LENGTH}
                  </span>
                </div>
                <textarea
                  id={rejectReasonId}
                  rows={4}
                  required
                  minLength={SPACE_REASON_MIN_LENGTH}
                  maxLength={SPACE_REASON_MAX_LENGTH}
                  disabled={reviewMutation.isPending}
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError(null);
                  }}
                  placeholder="Describe why this submission is being rejected (10–500 characters)..."
                  className="w-full p-2.5 text-base sm:text-xs bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--focus-ring)] rounded-lg focus:outline-none transition-colors disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Message to the host. They will see this and can resubmit.
                </p>
              </div>
            </form>

            <footer className="px-5 py-3.5 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-end gap-3 shrink-0 pb-[max(14px,env(safe-area-inset-bottom))]">
              <button
                type="button"
                onClick={() => setIsRejectDialogOpen(false)}
                disabled={reviewMutation.isPending}
                className="min-h-[44px] px-4 py-2 text-xs font-medium text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="reject-space-form"
                disabled={reviewMutation.isPending || !isRejectReasonValid}
                className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--status-danger)] hover:opacity-90 text-white rounded-lg shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed inline-flex items-center gap-2"
              >
                {reviewMutation.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                )}
                <span>Reject space</span>
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
};
