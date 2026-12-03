import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import {
  X,
  AlertCircle,
  AlertTriangle,
  ImageOff,
  Loader2,
  UploadCloud,
  Sparkles,
  Megaphone,
  Copy,
} from 'lucide-react';
import {
  AdminBanner,
  AdminBannerForm,
  AdminBannerType,
  AdminBannerUpsertRequest,
} from '../types';
import {
  BANNER_ALT_MAX_LENGTH,
  BANNER_ORDER_MAX,
  BANNER_ORDER_MIN,
  BANNER_RECOMMENDED_HINT,
  BANNER_TITLE_MAX_LENGTH,
  BANNER_UPLOAD_ENABLED,
  bannerToFormValues,
  buildBannerUpsertRequest,
  formatBannerErrorMessage,
  formatBannerTypeLabel,
  validateAdminBannerForm,
  validateBannerUploadFile,
} from '../utils/banners';
import { bannersService } from '../services/bannersService';
import { BannerStatusBadge } from './BannerStatusBadge';
import { ConfirmDialog } from './ConfirmDialog';

export type BannerFormMode = 'create' | 'edit' | 'view' | 'duplicate';

export interface BannerFormDialogProps {
  isOpen: boolean;
  mode: BannerFormMode;
  banner: AdminBanner | null;
  isSaving: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (payload: AdminBannerUpsertRequest, bannerId?: string) => Promise<void>;
  onSwitchToDuplicate?: (banner: AdminBanner) => void;
}

const DEFAULT_FORM_VALUES: AdminBannerForm = {
  bannerType: 'offer',
  title: '',
  imageUrl: '',
  altText: '',
  linkUrl: '',
  displayOrder: 0,
  startDate: '',
  endDate: '',
  isActive: true,
};

const BANNER_TYPE_OPTIONS: {
  value: AdminBannerType;
  label: string;
  description: string;
  icon: typeof Sparkles;
}[] = [
  {
    value: 'offer',
    label: 'Offer',
    description: 'Promotional hero card with image',
    icon: Sparkles,
  },
  {
    value: 'announcement',
    label: 'Announcement',
    description: 'Feature or policy highlight card',
    icon: Megaphone,
  },
  {
    value: 'maintenance',
    label: 'Maintenance notice',
    description: 'Compact glass alert strip (text only)',
    icon: AlertTriangle,
  },
];

export const BannerFormDialog: React.FC<BannerFormDialogProps> = ({
  isOpen,
  mode,
  banner,
  isSaving,
  serverError,
  onClose,
  onSubmit,
  onSwitchToDuplicate,
}) => {
  const titleId = useId();
  const typeGroupId = useId();
  const bannerTitleInputId = useId();
  const imageUrlInputId = useId();
  const altTextInputId = useId();
  const linkUrlInputId = useId();
  const orderInputId = useId();
  const startInputId = useId();
  const endInputId = useId();
  const activeSwitchId = useId();

  const dialogRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  const isReadOnly = mode === 'view';

  const initialSnapshot = useMemo<AdminBannerForm>(() => {
    if (!banner || mode === 'create') {
      return DEFAULT_FORM_VALUES;
    }
    return bannerToFormValues(banner, mode);
  }, [banner, mode]);

  const [form, setForm] = useState<AdminBannerForm>(initialSnapshot);
  const [orderText, setOrderText] = useState<string>(String(initialSnapshot.displayOrder));
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [brokenPreviewUrl, setBrokenPreviewUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDiscardConfirmOpen, setIsDiscardConfirmOpen] = useState(false);

  // Sync form when dialog opens or switches banner/mode
  useEffect(() => {
    if (!isOpen) return;
    setForm(initialSnapshot);
    setOrderText(String(initialSnapshot.displayOrder));
    setTouched({});
    setSubmitAttempted(false);
    setBrokenPreviewUrl(null);
    setUploadError(null);
    setIsDiscardConfirmOpen(false);
  }, [isOpen, initialSnapshot]);

  // Keep visible switch synced if open banner's status/isActive changed externally
  useEffect(() => {
    if (!isOpen || !banner || (mode !== 'edit' && mode !== 'view')) return;
    setForm((prev) => {
      if (prev.isActive === banner.isActive) return prev;
      return { ...prev, isActive: banner.isActive };
    });
  }, [isOpen, banner?.id, banner?.isActive, mode]);

  const isDirty = useMemo(() => {
    if (isReadOnly) return false;
    return JSON.stringify(form) !== JSON.stringify(initialSnapshot);
  }, [form, initialSnapshot, isReadOnly]);

  const validationErrors = useMemo(() => {
    if (isReadOnly) return {};
    return validateAdminBannerForm(form);
  }, [form, isReadOnly]);

  const isFormValid = Object.keys(validationErrors).length === 0;

  // Body scroll lock & initial focus
  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const timer = setTimeout(() => {
      if (firstInputRef.current && !firstInputRef.current.disabled) {
        firstInputRef.current.focus();
      } else {
        dialogRef.current?.focus();
      }
    }, 30);

    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prevOverflow;
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen]);

  const requestClose = () => {
    if (isSaving || isUploading) return;
    if (isDirty) {
      setIsDiscardConfirmOpen(true);
      return;
    }
    onClose();
  };

  // Focus trap & Escape key
  useEffect(() => {
    if (!isOpen || isDiscardConfirmOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        requestClose();
        return;
      }

      if (e.key === 'Tab') {
        const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (!focusable || focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === first || !dialogRef.current?.contains(document.activeElement)) {
            e.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  });

  if (!isOpen) return null;

  const markTouched = (field: string) => {
    setTouched((prev) => (prev[field] ? prev : { ...prev, [field]: true }));
  };

  const showFieldError = (field: keyof typeof validationErrors): string | undefined => {
    const err = validationErrors[field];
    if (!err) return undefined;
    // Link validation shows inline as soon as typed; others show once touched or after submit attempt
    if (field === 'linkUrl' && form.linkUrl.trim().length > 0) return err;
    if (touched[field] || submitAttempted) return err;
    return undefined;
  };

  const handleOrderChange = (val: string) => {
    setOrderText(val);
    markTouched('displayOrder');
    if (val.trim() === '') {
      setForm((prev) => ({ ...prev, displayOrder: Number.NaN }));
      return;
    }
    const parsed = Number(val);
    setForm((prev) => ({ ...prev, displayOrder: parsed }));
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !BANNER_UPLOAD_ENABLED) return;

    const clientError = validateBannerUploadFile(file);
    if (clientError) {
      setUploadError(clientError);
      return;
    }

    setUploadError(null);
    setIsUploading(true);
    try {
      const res = await bannersService.uploadAdminBannerImage(file);
      setForm((prev) => ({ ...prev, imageUrl: res.url }));
      setBrokenPreviewUrl(null);
      markTouched('imageUrl');
    } catch (err) {
      setUploadError(formatBannerErrorMessage(err, 'upload'));
    } finally {
      setIsUploading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly) return;
    setSubmitAttempted(true);

    if (!isFormValid || isSaving || isUploading) {
      return;
    }

    const payload = buildBannerUpsertRequest(form);
    await onSubmit(payload, mode === 'edit' ? banner?.id : undefined);
  };

  const dialogHeading =
    mode === 'edit'
      ? 'Edit banner'
      : mode === 'view'
      ? 'Banner details'
      : mode === 'duplicate'
      ? 'Duplicate banner'
      : 'Add banner';

  const submitButtonLabel = mode === 'edit' ? 'Save changes' : 'Create banner';
  const showImageFields = form.bannerType !== 'maintenance';
  const trimmedImageUrl = form.imageUrl.trim();
  const isImagePreviewAvailable =
    Boolean(trimmedImageUrl) &&
    !validationErrors.imageUrl &&
    brokenPreviewUrl !== trimmedImageUrl;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center sm:p-4 max-sm:p-0"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget) {
            requestClose();
          }
        }}
      >
        <div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-2xl bg-[var(--surface)] text-[var(--text)] border border-[var(--border)] sm:rounded-xl sm:max-h-[90vh] max-sm:fixed max-sm:inset-0 max-sm:h-[100dvh] max-sm:max-h-[100dvh] max-sm:rounded-none max-sm:border-0 shadow-2xl flex flex-col overflow-hidden focus:outline-none animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Sticky Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-[var(--border)] bg-[var(--surface)] flex items-center justify-between gap-3 shrink-0">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 id={titleId} className="text-base font-bold text-[var(--text)]">
                  {dialogHeading}
                </h2>
                {banner && (mode === 'edit' || mode === 'view') && (
                  <BannerStatusBadge status={banner.status} />
                )}
              </div>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                {isReadOnly
                  ? 'Expired banners are read-only. Use Duplicate to create a new scheduled banner.'
                  : 'All start and end times are entered and displayed in IST.'}
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              disabled={isSaving || isUploading}
              aria-label="Close banner dialog"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          {/* Scrollable Body */}
          <form
            id="admin-banner-form"
            onSubmit={handleFormSubmit}
            noValidate
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-5 overscroll-contain"
          >
            {serverError && (
              <div
                role="alert"
                className="p-3 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] text-xs flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{serverError}</span>
              </div>
            )}

            {/* Banner Type */}
            <fieldset className="space-y-2" disabled={isReadOnly || isSaving}>
              <legend id={typeGroupId} className="text-xs font-semibold text-[var(--text)]">
                Type <span className="text-[var(--status-danger)]">*</span>
              </legend>
              <div
                role="radiogroup"
                aria-labelledby={typeGroupId}
                className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
              >
                {BANNER_TYPE_OPTIONS.map((opt) => {
                  const Icon = opt.icon;
                  const checked = form.bannerType === opt.value;
                  return (
                    <label
                      key={opt.value}
                      className={`min-h-[44px] p-3 rounded-lg border transition-colors flex items-start gap-2.5 cursor-pointer ${
                        checked
                          ? 'bg-[var(--accent-subtle)] border-[var(--accent)] text-[var(--text)]'
                          : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)] hover:bg-[var(--surface-2)]'
                      } ${isReadOnly || isSaving ? 'opacity-70 cursor-not-allowed' : ''}`}
                    >
                      <input
                        type="radio"
                        name="bannerType"
                        value={opt.value}
                        checked={checked}
                        disabled={isReadOnly || isSaving}
                        onChange={() => {
                          setForm((prev) => ({ ...prev, bannerType: opt.value }));
                        }}
                        className="sr-only"
                      />
                      <Icon
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          checked ? 'text-[var(--accent-text)]' : 'text-[var(--text-subtle)]'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="min-w-0">
                        <span className="block text-xs font-semibold text-[var(--text)]">
                          {opt.label}
                        </span>
                        <span className="block text-[11px] text-[var(--text-muted)] mt-0.5 leading-snug">
                          {opt.description}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>

            {/* Title */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor={bannerTitleInputId}
                  className="text-xs font-semibold text-[var(--text)]"
                >
                  Title <span className="text-[var(--status-danger)]">*</span>
                </label>
                <span className="text-[11px] font-mono text-[var(--text-subtle)] tabular-nums">
                  {form.title.length}/{BANNER_TITLE_MAX_LENGTH}
                </span>
              </div>
              <input
                ref={firstInputRef}
                id={bannerTitleInputId}
                type="text"
                maxLength={BANNER_TITLE_MAX_LENGTH}
                disabled={isReadOnly || isSaving}
                value={form.title}
                onChange={(e) => {
                  setForm((prev) => ({ ...prev, title: e.target.value }));
                }}
                onBlur={() => markTouched('title')}
                placeholder={
                  form.bannerType === 'maintenance'
                    ? 'e.g. Scheduled payment gateway maintenance between 02:00 and 03:00 IST'
                    : 'e.g. Flat 20% off weekend EV parking passes'
                }
                aria-invalid={Boolean(showFieldError('title'))}
                className="w-full min-h-[44px] px-3 py-2 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors disabled:opacity-60"
              />
              {form.bannerType === 'maintenance' && (
                <p className="text-[11px] text-[var(--text-muted)]">
                  For a maintenance notice, this is the message customers read.
                </p>
              )}
              {showFieldError('title') && (
                <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                  {showFieldError('title')}
                </p>
              )}
            </div>

            {/* Image & Alt text (Offer and Announcement only) */}
            {showImageFields && (
              <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-4">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={imageUrlInputId}
                      className="text-xs font-semibold text-[var(--text)]"
                    >
                      Image URL <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <span className="text-[11px] text-[var(--text-subtle)]">
                      {BANNER_RECOMMENDED_HINT}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      id={imageUrlInputId}
                      type="url"
                      disabled={isReadOnly || isSaving || isUploading}
                      value={form.imageUrl}
                      onChange={(e) => {
                        setForm((prev) => ({ ...prev, imageUrl: e.target.value }));
                        setBrokenPreviewUrl(null);
                      }}
                      onBlur={() => markTouched('imageUrl')}
                      placeholder="https://cdn.parkmitra.co.in/banners/festive-offer.jpg"
                      aria-invalid={Boolean(showFieldError('imageUrl'))}
                      className="flex-1 min-h-[44px] px-3 py-2 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs font-mono text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors disabled:opacity-60"
                    />

                    {BANNER_UPLOAD_ENABLED && !isReadOnly && (
                      <>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={handleUploadFile}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isSaving || isUploading}
                          className="min-h-[44px] px-3.5 bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] rounded-lg text-xs font-semibold text-[var(--text)] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                        >
                          {isUploading ? (
                            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                          ) : (
                            <UploadCloud className="w-4 h-4" aria-hidden="true" />
                          )}
                          <span>{isUploading ? 'Uploading…' : 'Upload image'}</span>
                        </button>
                      </>
                    )}
                  </div>

                  {uploadError && (
                    <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                      {uploadError}
                    </p>
                  )}
                  {showFieldError('imageUrl') && (
                    <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                      {showFieldError('imageUrl')}
                    </p>
                  )}
                </div>

                {/* Image Preview with broken fallback */}
                <div className="space-y-1.5">
                  <span className="block text-[11px] font-medium text-[var(--text-muted)]">
                    Image preview (16:9)
                  </span>
                  <div className="aspect-video w-full max-w-md rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--surface)] flex items-center justify-center">
                    {isImagePreviewAvailable ? (
                      <img
                        src={trimmedImageUrl}
                        alt={form.altText.trim() || form.title.trim() || 'Banner image preview'}
                        referrerPolicy="no-referrer"
                        onError={() => setBrokenPreviewUrl(trimmedImageUrl)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1.5 text-[var(--text-subtle)] p-4 text-center">
                        <ImageOff className="w-6 h-6 opacity-50" aria-hidden="true" />
                        <span className="text-xs font-medium">
                          {brokenPreviewUrl === trimmedImageUrl && trimmedImageUrl
                            ? 'Image could not be loaded from this URL'
                            : 'Enter an https:// image URL to preview'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                {/* Alt Text */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor={altTextInputId}
                      className="text-xs font-semibold text-[var(--text)]"
                    >
                      Alt text <span className="text-[var(--status-danger)]">*</span>
                    </label>
                    <span className="text-[11px] font-mono text-[var(--text-subtle)] tabular-nums">
                      {form.altText.length}/{BANNER_ALT_MAX_LENGTH}
                    </span>
                  </div>
                  <input
                    id={altTextInputId}
                    type="text"
                    maxLength={BANNER_ALT_MAX_LENGTH}
                    disabled={isReadOnly || isSaving}
                    value={form.altText}
                    onChange={(e) => {
                      setForm((prev) => ({ ...prev, altText: e.target.value }));
                    }}
                    onBlur={() => markTouched('altText')}
                    placeholder="e.g. Electric car charging at a covered ParkMitra bay with 20% off pass text"
                    aria-invalid={Boolean(showFieldError('altText'))}
                    className="w-full min-h-[44px] px-3 py-2 bg-[var(--surface)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors disabled:opacity-60"
                  />
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Describe the image for screen readers
                  </p>
                  {showFieldError('altText') && (
                    <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                      {showFieldError('altText')}
                    </p>
                  )}
                </div>
              </div>
            )}

            {/* Link & Display Order */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label
                  htmlFor={linkUrlInputId}
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Link (optional)
                </label>
                <input
                  id={linkUrlInputId}
                  type="text"
                  disabled={isReadOnly || isSaving}
                  value={form.linkUrl}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, linkUrl: e.target.value }));
                  }}
                  onBlur={() => markTouched('linkUrl')}
                  placeholder="/search or https://parkmitra.co.in/offers"
                  aria-invalid={Boolean(showFieldError('linkUrl'))}
                  className="w-full min-h-[44px] px-3 py-2 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs font-mono text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none transition-colors disabled:opacity-60"
                />
                {showFieldError('linkUrl') && (
                  <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                    {showFieldError('linkUrl')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={orderInputId}
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Display order
                </label>
                <input
                  id={orderInputId}
                  type="number"
                  min={BANNER_ORDER_MIN}
                  max={BANNER_ORDER_MAX}
                  step={1}
                  disabled={isReadOnly || isSaving}
                  value={orderText}
                  onChange={(e) => handleOrderChange(e.target.value)}
                  onBlur={() => markTouched('displayOrder')}
                  aria-invalid={Boolean(showFieldError('displayOrder'))}
                  className="w-full min-h-[44px] px-3 py-2 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs font-mono tabular-nums text-[var(--text)] focus:outline-none transition-colors disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-muted)]">Lower numbers appear first</p>
                {showFieldError('displayOrder') && (
                  <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                    {showFieldError('displayOrder')}
                  </p>
                )}
              </div>
            </div>

            {/* Starts & Ends (IST) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor={startInputId}
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Starts (IST, optional)
                </label>
                <input
                  id={startInputId}
                  type="datetime-local"
                  disabled={isReadOnly || isSaving}
                  value={form.startDate}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, startDate: e.target.value }));
                  }}
                  onBlur={() => markTouched('startDate')}
                  aria-invalid={Boolean(showFieldError('startDate'))}
                  className="w-full min-h-[44px] px-3 py-2 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs font-mono text-[var(--text)] focus:outline-none transition-colors disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Leave empty to start right away (IST).
                </p>
                {showFieldError('startDate') && (
                  <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                    {showFieldError('startDate')}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={endInputId}
                  className="block text-xs font-semibold text-[var(--text)]"
                >
                  Ends (IST) <span className="text-[var(--status-danger)]">*</span>
                </label>
                <input
                  id={endInputId}
                  type="datetime-local"
                  required
                  disabled={isReadOnly || isSaving}
                  value={form.endDate}
                  onChange={(e) => {
                    setForm((prev) => ({ ...prev, endDate: e.target.value }));
                  }}
                  onBlur={() => markTouched('endDate')}
                  aria-invalid={Boolean(showFieldError('endDate'))}
                  className="w-full min-h-[44px] px-3 py-2 bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] rounded-lg text-base sm:text-xs font-mono text-[var(--text)] focus:outline-none transition-colors disabled:opacity-60"
                />
                <p className="text-[11px] text-[var(--text-muted)]">
                  Must be after Starts and in the future (IST).
                </p>
                {showFieldError('endDate') && (
                  <p className="text-[11px] text-[var(--status-danger)]" role="alert">
                    {showFieldError('endDate')}
                  </p>
                )}
              </div>
            </div>

            {/* Visible Switch */}
            <div className="p-3.5 bg-[var(--surface-2)] border border-[var(--border)] rounded-xl flex items-center justify-between gap-3">
              <div>
                <label
                  htmlFor={activeSwitchId}
                  className="text-xs font-semibold text-[var(--text)] block cursor-pointer"
                >
                  Visible
                </label>
                <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
                  Show to customers during the schedule
                </p>
              </div>
              <label className="inline-flex items-center min-h-[44px] min-w-[44px] justify-end cursor-pointer shrink-0">
                <input
                  id={activeSwitchId}
                  type="checkbox"
                  disabled={isReadOnly || isSaving}
                  checked={form.isActive}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, isActive: e.target.checked }))
                  }
                  className="sr-only peer"
                />
                <div className="relative w-11 h-6 bg-[var(--border-strong)] rounded-full peer peer-focus:ring-2 peer-focus:ring-[var(--focus-ring)] peer-checked:bg-[var(--accent)] after:content-[''] after:absolute after:top-0.5 after:right-[22px] peer-checked:after:right-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:shadow-xs after:transition-all" />
              </label>
            </div>

            {/* Live Compact Preview (plain text only) */}
            <div className="space-y-2 pt-1">
              <span className="block text-xs font-semibold text-[var(--text)]">Preview</span>
              {form.bannerType === 'maintenance' ? (
                <div className="p-3.5 rounded-xl bg-[var(--status-warning-bg)]/80 backdrop-blur-md border border-[var(--status-warning-border)] flex items-start gap-2.5 text-xs">
                  <AlertTriangle
                    className="w-4 h-4 text-[var(--status-warning)] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--status-warning)]">
                      {formatBannerTypeLabel(form.bannerType)}
                    </span>
                    <p className="text-xs font-medium text-[var(--text)] mt-0.5 break-words">
                      {form.title.trim() || 'Your maintenance notice message will appear here.'}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="aspect-video w-full max-w-md relative rounded-xl overflow-hidden border border-[var(--border)] bg-[var(--sidebar-bg)]">
                  {isImagePreviewAvailable ? (
                    <img
                      src={trimmedImageUrl}
                      alt={form.altText.trim() || form.title.trim() || 'Banner preview'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--sidebar-text-subtle)] text-xs">
                      <span>16:9 Banner Card</span>
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent flex flex-col justify-end p-4">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-white/80">
                      {formatBannerTypeLabel(form.bannerType)}
                    </span>
                    <p className="text-sm font-bold text-white mt-0.5 line-clamp-2 break-words">
                      {form.title.trim() || 'Banner title preview'}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </form>

          {/* Sticky Footer */}
          <div
            className="px-4 sm:px-6 pt-3 pb-4 border-t border-[var(--border)] bg-[var(--surface)] flex items-center justify-end gap-3 shrink-0"
            style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
          >
            {isReadOnly ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer"
                >
                  Close
                </button>
                {banner && onSwitchToDuplicate && (
                  <button
                    type="button"
                    onClick={() => onSwitchToDuplicate(banner)}
                    className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-1.5"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Duplicate</span>
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={requestClose}
                  disabled={isSaving || isUploading}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] border border-[var(--border)] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="admin-banner-form"
                  disabled={!isFormValid || isSaving || isUploading}
                  className="min-h-[44px] px-4 py-2 text-xs font-semibold bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] rounded-lg shadow-xs transition-colors cursor-pointer inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{submitButtonLabel}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        isOpen={isDiscardConfirmOpen}
        onClose={() => setIsDiscardConfirmOpen(false)}
        onConfirm={() => {
          setIsDiscardConfirmOpen(false);
          onClose();
        }}
        title="Discard unsaved changes?"
        consequence="Your unsaved edits to this banner will be lost."
        confirmText="Discard changes"
        cancelText="Keep editing"
        variant="danger"
      />
    </>
  );
};
