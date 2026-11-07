import React, { useState, useEffect, useRef } from 'react';
import {
  Image as ImageIcon,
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
  HelpCircle,
} from 'lucide-react';
import { BannerItem, BannerStatus, CreateBannerRequest, UpdateBannerRequest } from '../types';
import { bannersService, computeBannerStatus, processAndDownscaleImage } from '../services/bannersService';
import {
  BANNER_RECOMMENDED_DIMENSIONS,
  BANNER_MAX_SIZE_BYTES,
  BANNER_ALLOWED_MIME_TYPES,
} from '../constants/bookingConstants';
import { ConfirmDialog } from './ConfirmDialog';
import { useAdmin } from '../context/AdminContext';

export const BannersManager: React.FC = () => {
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

  // Filter live banners for customer mobile app preview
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
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-4 right-4 z-50 flex items-center gap-2 bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] px-4 py-3 rounded-lg shadow-xl animate-in slide-in-from-top-2 duration-200 text-sm">
          <CheckCircle2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--text)]">Promotional Banners</h1>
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

      {/* Customer App Live Preview Carousel (Active & Scheduled Only) */}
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
                  {/* Left: Thumbnail & Details */}
                  <div className="flex items-center gap-3.5 min-w-0">
                    {/* Display order & reorder buttons */}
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

                    {/* Thumbnail preview */}
                    <div className="w-24 h-12 rounded-md overflow-hidden bg-[var(--bg)] border border-[var(--border)] shrink-0">
                      <img
                        src={banner.imageUrl}
                        alt={banner.altText}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    {/* Metadata */}
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[var(--text)] truncate max-w-xs sm:max-w-md">
                          {banner.title}
                        </span>
                        {getStatusBadge(status)}
                      </div>
                      <div className="flex items-center gap-3 text-xs text-[var(--text-muted)] flex-wrap">
                        <span>Alt: "{banner.altText}"</span>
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

                  {/* Right: Actions */}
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
              {/* Title */}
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

              {/* Image Upload Area with Drag-and-drop & recommended size hint */}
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
                        <img
                          src={formImageUrl}
                          alt="Preview"
                          className="w-full h-full object-cover"
                        />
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

              {/* Alt Text (Required) */}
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

              {/* Click-through Link (Optional) */}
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

              {/* Schedule Dates */}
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

              {/* Active Toggle */}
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

              {/* Form buttons */}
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

      {/* Delete Confirmation Dialog */}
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

      {/* Toggle Visibility Confirmation Dialog */}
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
