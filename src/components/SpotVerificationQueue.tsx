import React, { useState, useEffect, useMemo } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  MapPin,
  Camera,
  Check,
  ChevronRight,
  ChevronLeft,
  X,
  Ban,
  HelpCircle,
  Search,
  Settings,
  ArrowUp,
  ArrowDown,
  Plus,
  Edit2,
  Percent,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { ParkingSpot, VerificationChecklistItem, VerificationItemState } from '../types';
import { getVerificationStatusBadge } from '../utils/verification';
import { formatINR } from '../utils/revenue';
import { spotsService } from '../services';
import { SafeImage } from './common/SafeImage';
import { EmptyState } from './common/EmptyState';
import { ConfirmDialog } from './ConfirmDialog';
import { AMENITIES } from '../constants/amenities';

export const SpotVerificationQueue: React.FC = () => {
  const {
    spots,
    selectedSpotForReview,
    setSelectedSpotForReview,
    verifySpot,
    updateSpotCommission,
    updateSpotVerificationRecords,
    pricingSettings,
    currentUser,
  } = useAdmin();

  const [activeTab, setActiveTab] = useState<'pending' | 'needs_clarification' | 'approved' | 'rejected'>('pending');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [clarificationMessage, setClarificationMessage] = useState<string>('');
  const [activePhotoIndex, setActivePhotoIndex] = useState<number>(0);
  const [validationError, setValidationError] = useState<string | null>(null);

  // Global Checklist Management State
  const [checklistItems, setChecklistItems] = useState<VerificationChecklistItem[]>([]);
  const [isChecklistModalOpen, setIsChecklistModalOpen] = useState<boolean>(false);
  const [newLabel, setNewLabel] = useState<string>('');
  const [newDesc, setNewDesc] = useState<string>('');
  const [newCategory, setNewCategory] = useState<string>('Site inspection');
  const [newMandatory, setNewMandatory] = useState<boolean>(true);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState<string>('');
  const [editDesc, setEditDesc] = useState<string>('');
  const [editMandatory, setEditMandatory] = useState<boolean>(true);

  // Spot Review Modal Local State
  const [localRecords, setLocalRecords] = useState<
    Record<string, { state: VerificationItemState; remark?: string; verifiedBy?: string; verifiedAt?: string }>
  >({});
  const [commissionInput, setCommissionInput] = useState<string>('15');

  // Debounce search input
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim().toLowerCase());
    }, 300);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  // Load global checklist
  const loadChecklist = async () => {
    try {
      const items = await spotsService.getChecklist();
      setChecklistItems(items);
    } catch {
      // fallback
    }
  };

  useEffect(() => {
    loadChecklist();
  }, []);

  // Filter spots by search query first (across all tabs)
  const searchMatchedSpots = useMemo(() => {
    if (!debouncedSearch) return spots;
    return spots.filter((s) => {
      const name = (s.title || '').toLowerCase();
      const id = (s.id || '').toLowerCase();
      const locality = (s.area || '').toLowerCase();
      const city = (s.city || '').toLowerCase();
      const host = (s.hostName || '').toLowerCase();
      return (
        name.includes(debouncedSearch) ||
        id.includes(debouncedSearch) ||
        locality.includes(debouncedSearch) ||
        city.includes(debouncedSearch) ||
        host.includes(debouncedSearch)
      );
    });
  }, [spots, debouncedSearch]);

  // Derived live counts based on search query
  const tabCounts = useMemo(() => {
    return {
      pending: searchMatchedSpots.filter(
        (s) => s.verificationStatus === 'pending' || s.verificationStatus === 'under_review'
      ).length,
      needs_clarification: searchMatchedSpots.filter(
        (s) => s.verificationStatus === 'needs_clarification'
      ).length,
      approved: searchMatchedSpots.filter((s) => s.verificationStatus === 'approved').length,
      rejected: searchMatchedSpots.filter((s) => s.verificationStatus === 'rejected').length,
    };
  }, [searchMatchedSpots]);

  // Spots filtered by active tab
  const displayedSpots = useMemo(() => {
    return searchMatchedSpots.filter((s) => {
      if (activeTab === 'pending') {
        return s.verificationStatus === 'pending' || s.verificationStatus === 'under_review';
      }
      return s.verificationStatus === activeTab;
    });
  }, [searchMatchedSpots, activeTab]);

  const canManageChecklist =
    currentUser?.role === 'superadmin' || currentUser?.role === 'operations' || currentUser?.role === 'admin';

  // Initialize review modal
  const handleOpenInspector = (spot: ParkingSpot) => {
    setSelectedSpotForReview(spot);
    setAdminNotes(spot.verificationNotes || '');
    setClarificationMessage(spot.clarificationMessage || '');
    setActivePhotoIndex(0);
    setValidationError(null);

    // Initialize commission
    const defaultComm = pricingSettings?.defaultCommissionPercent ?? 15;
    setCommissionInput(
      typeof spot.commissionPercent === 'number' ? spot.commissionPercent.toString() : defaultComm.toString()
    );

    // Initialize checklist records
    const initialRecs: Record<
      string,
      { state: VerificationItemState; remark?: string; verifiedBy?: string; verifiedAt?: string }
    > = {};

    checklistItems.forEach((item) => {
      const existing = spot.verificationRecords?.[item.id];
      if (existing) {
        initialRecs[item.id] = {
          state: existing.state,
          remark: existing.remark || '',
          verifiedBy: existing.verifiedBy,
          verifiedAt: existing.verifiedAt,
        };
      } else {
        initialRecs[item.id] = {
          state: 'pending',
          remark: '',
        };
      }
    });

    setLocalRecords(initialRecs);
  };

  const handleRecordChange = (
    itemId: string,
    state: VerificationItemState,
    remark?: string
  ) => {
    setLocalRecords((prev) => {
      const current = prev[itemId] || { state: 'pending', remark: '' };
      return {
        ...prev,
        [itemId]: {
          ...current,
          state,
          remark: remark !== undefined ? remark : current.remark,
          verifiedBy: state === 'verified' ? (currentUser?.fullName || currentUser?.name || 'Admin') : current.verifiedBy,
          verifiedAt: state === 'verified' ? new Date().toISOString() : current.verifiedAt,
        },
      };
    });
  };

  // Active items for current review
  const activeChecklistItems = useMemo(() => {
    return checklistItems.filter((item) => item.active);
  }, [checklistItems]);

  const verifiedCount = useMemo(() => {
    return activeChecklistItems.filter((item) => localRecords[item.id]?.state === 'verified').length;
  }, [activeChecklistItems, localRecords]);

  // Validation: Every active mandatory item must be Verified
  const mandatoryItemsMissing = useMemo(() => {
    return activeChecklistItems
      .filter((item) => item.mandatory && localRecords[item.id]?.state !== 'verified')
      .map((item) => item.label);
  }, [activeChecklistItems, localRecords]);

  // Validation: Every N/A item must have a remark
  const naWithoutRemark = useMemo(() => {
    return activeChecklistItems
      .filter(
        (item) =>
          localRecords[item.id]?.state === 'na' &&
          (!localRecords[item.id]?.remark || localRecords[item.id]?.remark!.trim() === '')
      )
      .map((item) => item.label);
  }, [activeChecklistItems, localRecords]);

  const canApprove = mandatoryItemsMissing.length === 0 && naWithoutRemark.length === 0;

  const handleSaveCommission = async () => {
    if (!selectedSpotForReview) return;
    const val = parseFloat(commissionInput);
    if (isNaN(val) || val < 0 || val > 100) {
      setValidationError('Commission must be a valid number between 0% and 100%.');
      return;
    }
    const rounded = Math.round(val * 100) / 100;
    await updateSpotCommission(selectedSpotForReview.id, rounded);
  };

  const handleApprove = async () => {
    if (!selectedSpotForReview) return;
    if (!canApprove) {
      if (mandatoryItemsMissing.length > 0) {
        setValidationError(`All mandatory items must be Verified: ${mandatoryItemsMissing.join(', ')}.`);
      } else if (naWithoutRemark.length > 0) {
        setValidationError(`A remark is required for N/A items: ${naWithoutRemark.join(', ')}.`);
      }
      return;
    }

    // Save commission
    const commVal = parseFloat(commissionInput);
    if (!isNaN(commVal) && commVal >= 0 && commVal <= 100) {
      await updateSpotCommission(selectedSpotForReview.id, Math.round(commVal * 100) / 100);
    }

    // Save verification records
    const recordsPayload = Object.entries(localRecords).map(([itemId, rec]) => ({
      itemId,
      state: rec.state,
      remark: rec.remark,
    }));
    await updateSpotVerificationRecords(selectedSpotForReview.id, recordsPayload);

    // Call verifySpot with 'approved' which creates immutable snapshot
    await verifySpot(selectedSpotForReview.id, 'approved', adminNotes);
    setSelectedSpotForReview(null);
  };

  const handleRequestClarification = async () => {
    if (!selectedSpotForReview) return;
    if (!clarificationMessage.trim()) {
      setValidationError('Please specify clarification or document requirements for the host.');
      return;
    }

    const recordsPayload = Object.entries(localRecords).map(([itemId, rec]) => ({
      itemId,
      state: rec.state,
      remark: rec.remark,
    }));
    await updateSpotVerificationRecords(selectedSpotForReview.id, recordsPayload);

    await verifySpot(
      selectedSpotForReview.id,
      'needs_clarification',
      adminNotes,
      clarificationMessage
    );
    setSelectedSpotForReview(null);
  };

  const handleReject = async () => {
    if (!selectedSpotForReview) return;
    if (!adminNotes.trim()) {
      setValidationError('Please document the reason for rejection in auditor notes.');
      return;
    }

    const recordsPayload = Object.entries(localRecords).map(([itemId, rec]) => ({
      itemId,
      state: rec.state,
      remark: rec.remark,
    }));
    await updateSpotVerificationRecords(selectedSpotForReview.id, recordsPayload);

    await verifySpot(selectedSpotForReview.id, 'rejected', adminNotes);
    setSelectedSpotForReview(null);
  };

  // Checklist panel actions
  const handleAddChecklistItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim()) return;
    await spotsService.addChecklistItem(
      {
        label: newLabel.trim(),
        description: newDesc.trim() || undefined,
        category: newCategory.trim() || 'Site inspection',
        mandatory: newMandatory,
      },
      currentUser?.fullName || currentUser?.name || 'Admin'
    );
    setNewLabel('');
    setNewDesc('');
    setNewMandatory(true);
    await loadChecklist();
  };

  const handleStartEdit = (item: VerificationChecklistItem) => {
    setEditingItemId(item.id);
    setEditLabel(item.label);
    setEditDesc(item.description || '');
    setEditMandatory(item.mandatory);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editLabel.trim()) return;
    await spotsService.updateChecklistItem(
      id,
      {
        label: editLabel.trim(),
        description: editDesc.trim() || undefined,
        mandatory: editMandatory,
      },
      currentUser?.fullName || currentUser?.name || 'Admin'
    );
    setEditingItemId(null);
    await loadChecklist();
  };

  const handleToggleActive = async (item: VerificationChecklistItem) => {
    await spotsService.updateChecklistItem(
      item.id,
      { active: !item.active },
      currentUser?.fullName || currentUser?.name || 'Admin'
    );
    await loadChecklist();
  };

  const handleReorder = async (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= checklistItems.length) return;
    const copy = [...checklistItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(targetIndex, 0, moved);
    setChecklistItems(copy);
    await spotsService.reorderChecklist(
      copy.map((c) => c.id),
      currentUser?.fullName || currentUser?.name || 'Admin'
    );
    await loadChecklist();
  };

  // Group active checklist items by category
  const groupedActiveItems = useMemo(() => {
    const groups: Record<string, VerificationChecklistItem[]> = {};
    activeChecklistItems.forEach((item) => {
      const cat = item.category || 'General';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(item);
    });
    return groups;
  }, [activeChecklistItems]);

  return (
    <div className="space-y-4">
      {/* Header Info */}
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-colors">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)] flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-[var(--text-subtle)]" />
            <span>Spot Verification</span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
            Audit property deeds, inspect site access and security cameras, and review fair tariffs before publishing spots live.
          </p>
        </div>

        {/* Verification metrics & Action buttons */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-info-bg)] border border-[var(--status-info-border)] text-[var(--status-info)] font-medium">
            <span className="font-bold tabular-nums">
              {spots.filter((s) => s.verificationStatus === 'pending' || s.verificationStatus === 'under_review').length}
            </span>{' '}
            Pending Review
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-[var(--status-success-bg)] border border-[var(--status-success-border)] text-[var(--status-success)] font-medium">
            <span className="font-bold tabular-nums">
              {spots.filter((s) => s.verificationStatus === 'approved').length}
            </span>{' '}
            Verified Live
          </div>

          {canManageChecklist && (
            <button
              onClick={() => setIsChecklistModalOpen(true)}
              className="min-h-[44px] px-3.5 py-1.5 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface)] border border-[var(--border-strong)] text-[var(--text)] font-semibold transition-colors flex items-center gap-1.5 cursor-pointer touch-manipulation shadow-xs"
            >
              <Settings className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Manage checklist</span>
            </button>
          )}
        </div>
      </div>

      {/* Search Bar Above Tabs */}
      <div className="relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 absolute left-3.5 text-[var(--text-subtle)] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search spaces by name, ID, locality, city, or host name..."
            aria-label="Search parking spots"
            className="w-full min-h-[42px] pl-10 pr-24 py-2 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] transition-colors"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2 px-2.5 py-1 text-[11px] font-medium text-[var(--text-muted)] hover:text-[var(--text)] rounded bg-[var(--surface-2)] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Segmented Queue Filter Tabs */}
      <div className="flex items-center gap-1.5 p-1 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg overflow-x-auto no-scrollbar snap-x">
        {[
          { id: 'pending' as const, label: 'Pending Review', count: tabCounts.pending },
          { id: 'needs_clarification' as const, label: 'Clarification Needed', count: tabCounts.needs_clarification },
          { id: 'approved' as const, label: 'Approved & Live', count: tabCounts.approved },
          { id: 'rejected' as const, label: 'Rejected', count: tabCounts.rejected },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap snap-start cursor-pointer touch-manipulation ${
                isActive
                  ? 'bg-[var(--surface)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border-strong)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${
                  isActive ? 'bg-[var(--surface-2)] text-[var(--text)]' : 'text-[var(--text-subtle)]'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Queue Grid: Responsive cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {displayedSpots.length === 0 ? (
          <div className="col-span-full">
            <EmptyState
              icon={CheckCircle2}
              title={`No Spaces in ${activeTab.replace('_', ' ')} Queue`}
              description="No parking space submissions currently require action in this tab."
              isFiltered={Boolean(debouncedSearch)}
              onClearFilters={() => setSearchQuery('')}
            />
          </div>
        ) : (
          displayedSpots.map((spot) => {
            const badge = getVerificationStatusBadge(spot.verificationStatus);
            return (
              <div
                key={spot.id}
                className="bg-[var(--surface)] border border-[var(--border)] hover:border-[var(--border-strong)] rounded-xl overflow-hidden shadow-xs flex flex-col transition-colors"
              >
                {/* Photo & Badge */}
                <div className="relative h-44 bg-[var(--surface-2)]">
                  <SafeImage
                    src={spot.photos[0]}
                    alt={`Listing photo for ${spot.title} located in ${spot.city}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  <div className="absolute top-2.5 right-2.5">
                    <span className={`px-2.5 py-0.5 rounded text-[11px] font-semibold shadow-xs ${badge.className}`}>
                      {badge.label}
                    </span>
                  </div>
                  <div className="absolute bottom-2.5 left-2.5 bg-black/75 backdrop-blur-xs text-white text-[10px] px-2 py-0.5 rounded flex items-center gap-1 font-mono">
                    <Camera className="w-3 h-3" />
                    <span>{spot.photos.length} photos</span>
                  </div>
                </div>

                {/* Content */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--text-subtle)]">
                      <span className="font-mono">ID: {spot.id}</span>
                      <span>{spot.city}</span>
                    </div>
                    <h3 className="text-sm font-bold text-[var(--text)] mt-1 line-clamp-1">
                      {spot.title}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] line-clamp-1 mt-0.5">
                      {spot.address}
                    </p>
                  </div>

                  {/* Host info pill */}
                  <div className="p-2.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[10px] text-[var(--text-subtle)] block">Property Host</span>
                      <span className="font-medium text-[var(--text)]">{spot.hostName}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-[var(--text-subtle)] block">Commission</span>
                      <span className="font-mono font-bold text-[var(--accent-text)]">
                        {spot.commissionPercent ?? 15}%
                      </span>
                    </div>
                  </div>

                  {/* Capacities */}
                  <div className="flex items-center justify-between text-xs pt-1 border-t border-[var(--border)]">
                    <span className="text-[var(--text-muted)]">Capacity</span>
                    <span className="font-mono text-[var(--text)] font-medium">
                      {spot.capacity.fourWheeler} 4W · {spot.capacity.twoWheeler} 2W · {spot.capacity.evCharging} EV
                    </span>
                  </div>

                  {/* Actions */}
                  <button
                    onClick={() => handleOpenInspector(spot)}
                    className="w-full min-h-[40px] px-3 py-2 text-xs font-semibold rounded-lg bg-[var(--surface-2)] hover:bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] hover:border-[var(--border-strong)] transition-colors flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                  >
                    <span>Inspect & Audit Space</span>
                    <ChevronRight className="w-4 h-4 text-[var(--text-subtle)]" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Global Checklist Management Modal / Panel (Super Admin & Operations Only) */}
      {isChecklistModalOpen && canManageChecklist && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-2xl bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
            {/* Header */}
            <div className="p-4 border-b border-[var(--border)] flex items-center justify-between">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[var(--text)] flex items-center gap-2">
                  <Settings className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>Global Verification Checklist</span>
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Configure verification criteria applied to all parking space reviews. Deactivated items are preserved in historical records.
                </p>
              </div>
              <button
                onClick={() => setIsChecklistModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content: Add Form + Items List */}
            <div className="p-4 overflow-y-auto space-y-5 text-xs">
              {/* Add New Item */}
              <form onSubmit={handleAddChecklistItem} className="p-3.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-lg space-y-3">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--text)]">
                  <Plus className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>Add Checklist Requirement</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                      Label *
                    </label>
                    <input
                      type="text"
                      required
                      value={newLabel}
                      onChange={(e) => setNewLabel(e.target.value)}
                      placeholder="e.g. CCTV recording archival verification"
                      className="w-full min-h-[38px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded text-xs text-[var(--text)] focus:border-[var(--accent)]"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                      Category
                    </label>
                    <select
                      value={newCategory}
                      onChange={(e) => setNewCategory(e.target.value)}
                      className="w-full min-h-[38px] px-2.5 bg-[var(--surface)] border border-[var(--border)] rounded text-xs text-[var(--text)] focus:border-[var(--accent)]"
                    >
                      <option value="Site inspection">Site inspection</option>
                      <option value="Documents">Documents</option>
                      <option value="Safety & Fire">Safety & Fire</option>
                      <option value="Tariff compliance">Tariff compliance</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1">
                    Guidance / Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={newDesc}
                    onChange={(e) => setNewDesc(e.target.value)}
                    placeholder="e.g. Check DVR preserves at least 14 days of surveillance"
                    className="w-full min-h-[38px] px-3 bg-[var(--surface)] border border-[var(--border)] rounded text-xs text-[var(--text)] focus:border-[var(--accent)]"
                  />
                </div>

                <div className="flex items-center justify-between pt-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newMandatory}
                      onChange={(e) => setNewMandatory(e.target.checked)}
                      className="w-4 h-4 rounded accent-[var(--accent)] cursor-pointer"
                    />
                    <span className="text-xs text-[var(--text)] font-medium">
                      Mandatory (Required for approval)
                    </span>
                  </label>

                  <button
                    type="submit"
                    className="min-h-[36px] px-3.5 py-1.5 rounded bg-[var(--accent)] text-[var(--on-accent)] font-semibold text-xs hover:bg-[var(--accent-hover)] transition-colors cursor-pointer"
                  >
                    Add Item
                  </button>
                </div>
              </form>

              {/* Existing Items Table / List with Up/Down & Toggle */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[11px] text-[var(--text-subtle)] font-medium px-1">
                  <span>Current Checklist Items ({checklistItems.length})</span>
                  <span>Use arrows to reorder</span>
                </div>

                <div className="space-y-2">
                  {checklistItems.map((item, idx) => {
                    const isEditing = editingItemId === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`p-3 rounded-lg border transition-colors ${
                          item.active
                            ? 'bg-[var(--surface)] border-[var(--border)]'
                            : 'bg-[var(--surface-2)]/50 border-[var(--border)] opacity-60'
                        }`}
                      >
                        {isEditing ? (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              value={editLabel}
                              onChange={(e) => setEditLabel(e.target.value)}
                              className="w-full min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded text-xs text-[var(--text)]"
                            />
                            <input
                              type="text"
                              value={editDesc}
                              onChange={(e) => setEditDesc(e.target.value)}
                              placeholder="Description / guidance"
                              className="w-full min-h-[36px] px-2.5 bg-[var(--surface-2)] border border-[var(--border)] rounded text-xs text-[var(--text)]"
                            />
                            <div className="flex items-center justify-between pt-1">
                              <label className="flex items-center gap-2 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={editMandatory}
                                  onChange={(e) => setEditMandatory(e.target.checked)}
                                  className="w-4 h-4 rounded accent-[var(--accent)]"
                                />
                                <span className="text-xs text-[var(--text)] font-medium">Mandatory</span>
                              </label>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setEditingItemId(null)}
                                  className="px-2.5 py-1 text-xs text-[var(--text-muted)] hover:text-[var(--text)] rounded bg-[var(--surface-2)] cursor-pointer"
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleSaveEdit(item.id)}
                                  className="px-3 py-1 text-xs font-semibold rounded bg-[var(--accent)] text-[var(--on-accent)] cursor-pointer"
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2">
                              {/* Reorder Buttons */}
                              <div className="flex flex-col gap-0.5">
                                <button
                                  onClick={() => handleReorder(idx, 'up')}
                                  disabled={idx === 0}
                                  aria-label={`Move ${item.label} up`}
                                  className="w-5 h-5 rounded hover:bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text)] disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowUp className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() => handleReorder(idx, 'down')}
                                  disabled={idx === checklistItems.length - 1}
                                  aria-label={`Move ${item.label} down`}
                                  className="w-5 h-5 rounded hover:bg-[var(--surface-2)] flex items-center justify-center text-[var(--text-subtle)] hover:text-[var(--text)] disabled:opacity-20 cursor-pointer disabled:cursor-not-allowed"
                                >
                                  <ArrowDown className="w-3 h-3" />
                                </button>
                              </div>

                              <div>
                                <div className="flex items-center gap-1.5">
                                  <span className="font-semibold text-[var(--text)]">{item.label}</span>
                                  {item.mandatory && (
                                    <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]">
                                      Mandatory
                                    </span>
                                  )}
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-medium bg-[var(--surface-2)] text-[var(--text-muted)] border border-[var(--border)]">
                                    {item.category}
                                  </span>
                                </div>
                                {item.description && (
                                  <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                    {item.description}
                                  </p>
                                )}
                              </div>
                            </div>

                            {/* Actions: Edit & Deactivate/Reactivate */}
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                onClick={() => handleStartEdit(item)}
                                className="w-7 h-7 rounded hover:bg-[var(--surface-2)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center cursor-pointer"
                                aria-label="Edit item"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleToggleActive(item)}
                                className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer ${
                                  item.active
                                    ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)] border-[var(--status-danger-border)] hover:opacity-90'
                                    : 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)] hover:opacity-90'
                                }`}
                              >
                                {item.active ? 'Deactivate' : 'Reactivate'}
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="p-3.5 border-t border-[var(--border)] bg-[var(--surface-2)] flex justify-end">
              <button
                onClick={() => setIsChecklistModalOpen(false)}
                className="min-h-[38px] px-4 rounded-lg bg-[var(--surface)] border border-[var(--border-strong)] text-xs font-semibold text-[var(--text)] hover:bg-[var(--surface-2)] cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Spot Inspection & Review Modal */}
      {selectedSpotForReview && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
          <div className="w-full max-w-5xl bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-[var(--border)] flex items-center justify-between shrink-0">
              <div className="min-w-0 pr-4">
                <div className="flex items-center gap-2 text-xs text-[var(--text-subtle)] font-mono">
                  <span>ID: {selectedSpotForReview.id}</span>
                  <span>·</span>
                  <span>Submitted {new Date(selectedSpotForReview.submittedAt).toLocaleDateString()}</span>
                  <span>·</span>
                  <span className="font-sans font-semibold text-[var(--accent-text)]">
                    Progress: {verifiedCount} of {activeChecklistItems.length} verified
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-[var(--text)] truncate mt-0.5">
                  {selectedSpotForReview.title}
                </h3>
              </div>

              <button
                onClick={() => setSelectedSpotForReview(null)}
                className="w-9 h-9 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center transition-colors cursor-pointer touch-manipulation shrink-0"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-6 text-xs flex-1">
              {validationError && (
                <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-[var(--status-danger)] flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="font-semibold">Action Required</p>
                    <p className="mt-0.5">{validationError}</p>
                  </div>
                  <button
                    onClick={() => setValidationError(null)}
                    className="text-[var(--status-danger)] hover:opacity-80 p-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Photo Evidence Gallery */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[var(--accent-text)]" />
                    <span>Site Photographic Evidence</span>
                  </h4>
                  <span className="text-[11px] text-[var(--text-subtle)] hidden sm:inline">
                    Examine clearance, markings, cameras & ceiling
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
                  {/* Main Active Photo */}
                  <div className="md:col-span-2 h-56 sm:h-64 bg-[var(--surface-2)] rounded-lg overflow-hidden border border-[var(--border)] relative">
                    <img
                      src={selectedSpotForReview.photos[activePhotoIndex] || selectedSpotForReview.photos[0]}
                      alt="Spot primary evidence"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    {selectedSpotForReview.photos.length > 1 && (
                      <div className="absolute inset-x-2 top-1/2 -translate-y-1/2 flex justify-between pointer-events-none md:hidden">
                        <button
                          onClick={() =>
                            setActivePhotoIndex((prev) =>
                              prev > 0 ? prev - 1 : selectedSpotForReview.photos.length - 1
                            )
                          }
                          className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                          aria-label="Previous photo"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() =>
                            setActivePhotoIndex((prev) =>
                              prev < selectedSpotForReview.photos.length - 1 ? prev + 1 : 0
                            )
                          }
                          className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 text-white flex items-center justify-center cursor-pointer"
                          aria-label="Next photo"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Thumbnail Selector */}
                  <div className="flex md:flex-col gap-2 overflow-x-auto pb-1 md:pb-0">
                    {selectedSpotForReview.photos.map((photo, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActivePhotoIndex(idx)}
                        className={`w-24 sm:w-28 md:w-full h-20 sm:h-24 md:h-28 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                          activePhotoIndex === idx
                            ? 'border-[var(--accent)] ring-2 ring-[var(--accent-subtle)]'
                            : 'border-[var(--border)] opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={photo}
                          alt={`Thumbnail ${idx + 1}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Two Column Grid: Details & Tariffs vs Global Checklist */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
                {/* Column 1: Spot Specs & Host Profile */}
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
                    <h4 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[var(--accent-text)]" />
                      <span>Location & Property Details</span>
                    </h4>
                    <p className="text-xs text-[var(--text)]">
                      {selectedSpotForReview.address}, {selectedSpotForReview.area}, {selectedSpotForReview.city} - {selectedSpotForReview.pincode}
                    </p>
                    <div className="font-mono text-[11px] text-[var(--text-muted)]">
                      GPS: {selectedSpotForReview.coordinates.lat.toFixed(4)}° N, {selectedSpotForReview.coordinates.lng.toFixed(4)}° E
                    </div>

                    <div className="pt-2 border-t border-[var(--border)] grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">4-Wheeler Car</span>
                        <span className="font-mono font-semibold text-[var(--text)]">
                          {selectedSpotForReview.capacity.fourWheeler} bays
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">2-Wheeler Bike</span>
                        <span className="font-mono font-semibold text-[var(--text)]">
                          {selectedSpotForReview.capacity.twoWheeler} bays
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">EV Fast Bay</span>
                        <span className="font-mono font-semibold text-[var(--text)]">
                          {selectedSpotForReview.capacity.evCharging} bays
                        </span>
                      </div>
                    </div>

                    {/* Amenities & Security Features */}
                    <div className="pt-2 border-t border-[var(--border)]">
                      <span className="text-[10px] text-[var(--text-subtle)] font-medium block mb-1.5">
                        Amenities & Security Features
                      </span>
                      {selectedSpotForReview.features && selectedSpotForReview.features.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {selectedSpotForReview.features.map((featureName) => {
                            const amenity = AMENITIES.find((a) => a.value === featureName);
                            const Icon = amenity?.icon;
                            return (
                              <span
                                key={featureName}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-[var(--surface)] text-[var(--text)] border border-[var(--border)]"
                              >
                                {Icon && <Icon className="w-3.5 h-3.5 text-[var(--accent-text)]" />}
                                <span>{featureName}</span>
                              </span>
                            );
                          })}
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--text-subtle)] italic">
                          No amenities listed
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Proposed Tariffs & Numeric Commission Input */}
                  <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
                    <h4 className="font-semibold text-[var(--text)]">
                      Tariffs & Commission
                    </h4>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">Hourly</span>
                        <span className="font-mono font-bold text-[var(--text)]">
                          {formatINR(selectedSpotForReview.hourlyRate)}/h
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">Daily Cap</span>
                        <span className="font-mono font-bold text-[var(--text)]">
                          {formatINR(selectedSpotForReview.dailyRate)}/d
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] block">Monthly Pass</span>
                        <span className="font-mono font-bold text-[var(--text)]">
                          {formatINR(selectedSpotForReview.monthlyPassRate)}/m
                        </span>
                      </div>
                    </div>

                    {/* Numeric Commission Input: 0-100, up to 2 decimal places */}
                    <div className="pt-2 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <span className="font-medium text-[var(--text)] flex items-center gap-1">
                          <Percent className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          <span>Per-space Platform Commission</span>
                        </span>
                        <p className="text-[10px] text-[var(--text-subtle)]">
                          Numeric percentage (0–100, up to 2 decimals)
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="relative">
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.01"
                            value={commissionInput}
                            onChange={(e) => setCommissionInput(e.target.value)}
                            onBlur={handleSaveCommission}
                            aria-label="Per-space commission rate"
                            className="w-24 min-h-[38px] px-2.5 pr-6 bg-[var(--surface)] border border-[var(--border)] rounded text-xs font-mono font-semibold text-[var(--text)] focus:border-[var(--accent)]"
                          />
                          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] font-mono text-xs">
                            %
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Auditor Notes & Clarification Message Inputs */}
                  <div className="space-y-3">
                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text)] block mb-1">
                        Internal Auditor Notes (Audit Trail):
                      </label>
                      <textarea
                        rows={2}
                        value={adminNotes}
                        onChange={(e) => setAdminNotes(e.target.value)}
                        placeholder="e.g. Physical site visit completed by Field Officer Rajesh. Gate width confirmed."
                        className="w-full p-2.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs text-[var(--text)] focus:border-[var(--accent)]"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-[var(--text)] block mb-1">
                        Message to Host (if requesting changes / clarification):
                      </label>
                      <input
                        type="text"
                        value={clarificationMessage}
                        onChange={(e) => setClarificationMessage(e.target.value)}
                        placeholder="e.g. Please clarify overnight visitor vehicle entry permissions."
                        className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs text-[var(--text)] focus:border-[var(--accent)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Column 2: Global Verification Checklist Grouped by Category */}
                <div className="space-y-4">
                  <div className="p-4 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] space-y-4">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold text-[var(--text)] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4 text-[var(--accent-text)]" />
                        <span>Verification Checklist & Manual Review</span>
                      </h4>
                      <span className="text-[11px] font-semibold text-[var(--accent-text)] bg-[var(--accent-subtle)] px-2 py-0.5 rounded">
                        {verifiedCount} / {activeChecklistItems.length} verified
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Admins review safety items and manual documents. Every mandatory item must be marked <strong>Verified</strong> to approve and publish.
                    </p>

                    {/* Grouped Checklist */}
                    <div className="space-y-4">
                      {Object.entries(groupedActiveItems).map(([category, items]) => (
                        <div key={category} className="space-y-2">
                          <h5 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-subtle)] border-b border-[var(--border)] pb-1">
                            {category}
                          </h5>

                          <div className="space-y-2.5">
                            {items.map((item) => {
                              const record = localRecords[item.id] || { state: 'pending', remark: '' };
                              const isNa = record.state === 'na';
                              return (
                                <div
                                  key={item.id}
                                  className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] space-y-2"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <div className="flex items-center gap-1.5 flex-wrap">
                                        <span className="font-semibold text-[var(--text)]">{item.label}</span>
                                        {item.mandatory ? (
                                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)]">
                                            Mandatory
                                          </span>
                                        ) : (
                                          <span className="px-1.5 py-0.2 rounded text-[10px] font-medium text-[var(--text-subtle)]">
                                            Optional
                                          </span>
                                        )}
                                      </div>
                                      {item.description && (
                                        <p className="text-[10px] text-[var(--text-muted)] mt-0.5">
                                          {item.description}
                                        </p>
                                      )}
                                      {record.state === 'verified' && record.verifiedBy && (
                                        <p className="text-[10px] text-[var(--status-success)] mt-1 font-mono">
                                          ✓ Verified by {record.verifiedBy}
                                        </p>
                                      )}
                                    </div>

                                    {/* State Selector: Pending / Verified / N/A */}
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => handleRecordChange(item.id, 'pending')}
                                        className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                                          record.state === 'pending'
                                            ? 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--border-strong)] font-bold'
                                            : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--text)]'
                                        }`}
                                      >
                                        Pending
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleRecordChange(item.id, 'verified')}
                                        className={`px-2.5 py-1 rounded text-[11px] font-semibold border transition-colors cursor-pointer ${
                                          record.state === 'verified'
                                            ? 'bg-[var(--status-success-bg)] text-[var(--status-success)] border-[var(--status-success-border)]'
                                            : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--status-success)]'
                                        }`}
                                      >
                                        Verified
                                      </button>

                                      {!item.mandatory && (
                                        <button
                                          type="button"
                                          onClick={() => handleRecordChange(item.id, 'na')}
                                          className={`px-2.5 py-1 rounded text-[11px] font-medium border transition-colors cursor-pointer ${
                                            record.state === 'na'
                                              ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)] border-[var(--status-warning-border)] font-bold'
                                              : 'bg-transparent text-[var(--text-subtle)] border-transparent hover:text-[var(--status-warning)]'
                                          }`}
                                        >
                                          N/A
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Remark Input (Required if N/A, optional otherwise) */}
                                  {(isNa || record.remark) && (
                                    <div className="pt-1">
                                      <input
                                        type="text"
                                        value={record.remark || ''}
                                        onChange={(e) => handleRecordChange(item.id, record.state, e.target.value)}
                                        placeholder={isNa ? 'Remark is required for N/A...' : 'Optional auditor remark...'}
                                        className={`w-full min-h-[32px] px-2.5 bg-[var(--surface-2)] border rounded text-[11px] text-[var(--text)] ${
                                          isNa && (!record.remark || !record.remark.trim())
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
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Actions Footer */}
            <div className="p-4 border-t border-[var(--border)] bg-[var(--surface)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
              <button
                onClick={() => setSelectedSpotForReview(null)}
                className="min-h-[44px] px-4 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] rounded-lg order-last sm:order-first cursor-pointer"
              >
                Close Without Saving
              </button>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                {/* Destructive Reject Button */}
                <button
                  onClick={handleReject}
                  className="min-h-[44px] px-3.5 text-xs font-semibold text-[var(--status-danger)] bg-transparent hover:bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg transition-colors flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <Ban className="w-4 h-4" />
                  <span>Reject Spot</span>
                </button>

                <button
                  onClick={handleRequestClarification}
                  className="min-h-[44px] px-3.5 text-xs font-semibold text-[var(--status-warning)] bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] hover:opacity-90 rounded-lg transition-opacity flex items-center justify-center gap-1.5 cursor-pointer touch-manipulation"
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Request Clarification</span>
                </button>

                {/* Positive Final Action: Solid Accent Button */}
                <button
                  onClick={handleApprove}
                  disabled={!canApprove}
                  title={
                    !canApprove
                      ? `All mandatory items must be Verified: ${mandatoryItemsMissing.join(', ')}`
                      : 'Approve & Publish Live'
                  }
                  className={`min-h-[44px] px-5 text-xs font-semibold rounded-lg transition-colors shadow-xs touch-manipulation flex items-center justify-center gap-1.5 ${
                    canApprove
                      ? 'text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] cursor-pointer'
                      : 'opacity-50 bg-[var(--surface-2)] text-[var(--text-subtle)] border border-[var(--border)] cursor-not-allowed'
                  }`}
                >
                  <Check className="w-4 h-4" />
                  <span>Approve & Publish Live</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
