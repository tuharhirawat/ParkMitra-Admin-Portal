import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  X,
  Search,
  Check,
  Building2,
  MapPin,
  Car,
  Bike,
  Zap,
  IndianRupee,
  Upload,
  Trash2,
  AlertCircle,
  Loader2,
  Info,
  UserCheck,
  ShieldAlert,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { User, ParkingSpot, CreateSpotRequest } from '../types';
import { locationsService } from '../services/locationsService';
import { usersService } from '../services/usersService';
import { processAndDownscaleImage } from '../services/bannersService';
import { AMENITIES, ALLOWED_AMENITY_VALUES } from '../constants/amenities';
import {
  formatSlotsPreview,
  deriveVehicleTypes,
  maskMobileNumber,
  isValidIndiaCoordinates,
  SpotCapacity,
} from '../utils/spots';
import { ConfirmDialog } from './ConfirmDialog';

interface AddParkingSpotModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (newSpot: ParkingSpot) => void;
}

const addSpotSchema = z
  .object({
    hostUserId: z.string().min(1, 'Host user selection is required'),
    title: z
      .string()
      .min(5, 'Title must be at least 5 characters')
      .max(80, 'Title cannot exceed 80 characters'),
    description: z
      .string()
      .max(500, 'Description cannot exceed 500 characters')
      .optional()
      .or(z.literal('')),
    address: z
      .string()
      .min(5, 'Address is required (at least 5 characters)')
      .max(200, 'Address is too long'),
    stateCode: z.string().min(1, 'Please select a state'),
    cityId: z.string().min(1, 'Please select a city'),
    latitude: z
      .number({ invalid_type_error: 'Latitude is required' })
      .min(6, 'Latitude must be between 6° N and 38° N')
      .max(38, 'Latitude must be between 6° N and 38° N'),
    longitude: z
      .number({ invalid_type_error: 'Longitude is required' })
      .min(68, 'Longitude must be between 68° E and 98° E')
      .max(98, 'Longitude must be between 68° E and 98° E'),
    fourWheelerBays: z
      .number({ invalid_type_error: 'Must be a number' })
      .int('Must be a whole number')
      .min(0, 'Cannot be negative')
      .max(500, 'Cannot exceed 500 bays'),
    twoWheelerBays: z
      .number({ invalid_type_error: 'Must be a number' })
      .int('Must be a whole number')
      .min(0, 'Cannot be negative')
      .max(500, 'Cannot exceed 500 bays'),
    evBays: z
      .number({ invalid_type_error: 'Must be a number' })
      .int('Must be a whole number')
      .min(0, 'Cannot be negative')
      .max(500, 'Cannot exceed 500 bays'),
    hourlyRate: z
      .number({ invalid_type_error: 'Hourly rate is required' })
      .int('Rate must be whole rupees')
      .min(1, 'Hourly rate must be at least ₹1'),
    dailyRate: z
      .number({ invalid_type_error: 'Must be a number' })
      .int('Rate must be whole rupees')
      .min(1, 'Daily rate must be at least ₹1')
      .optional()
      .or(z.literal(NaN)),
    features: z
      .array(z.enum(ALLOWED_AMENITY_VALUES))
      .refine((items) => new Set(items).size === items.length, {
        message: 'Duplicate amenities are not permitted',
      }),
    imageUrls: z
      .array(z.string())
      .min(1, 'At least 1 photo is required')
      .max(6, 'A maximum of 6 photos is permitted'),
  })
  .superRefine((data, ctx) => {
    const totalBays = data.fourWheelerBays + data.twoWheelerBays + data.evBays;
    if (totalBays < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fourWheelerBays'],
        message: 'Total parking bays across all categories must be at least 1',
      });
    }
    if (totalBays > 500) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['fourWheelerBays'],
        message: 'Total parking capacity cannot exceed 500 bays',
      });
    }
    if (typeof data.dailyRate === 'number' && !isNaN(data.dailyRate)) {
      if (data.dailyRate < data.hourlyRate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dailyRate'],
          message: 'Daily rate must be at least equal to the hourly rate',
        });
      }
    }
  });

type AddSpotFormValues = z.infer<typeof addSpotSchema>;

interface PhotoItem {
  id: string;
  dataUrl: string;
  fileName: string;
}

export const AddParkingSpotModal: React.FC<AddParkingSpotModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { createSpot } = useAdmin();

  // Location lists
  const [allStates, setAllStates] = useState<{ code: string; name: string }[]>([]);
  const [availableCities, setAvailableCities] = useState<{ id: string; name: string }[]>([]);
  const [stateSearch, setStateSearch] = useState('');
  const [citySearch, setCitySearch] = useState('');
  const [isStateDropdownOpen, setIsStateDropdownOpen] = useState(false);
  const [isCityDropdownOpen, setIsCityDropdownOpen] = useState(false);
  const stateRef = useRef<HTMLDivElement>(null);
  const cityRef = useRef<HTMLDivElement>(null);

  // User search combobox
  const [userQuery, setUserQuery] = useState('');
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [userResults, setUserResults] = useState<User[]>([]);
  const [isUserSearchOpen, setIsUserSearchOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const userSearchRef = useRef<HTMLDivElement>(null);

  // Photos state
  const [photos, setPhotos] = useState<PhotoItem[]>([]);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [isProcessingPhotos, setIsProcessingPhotos] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Confirmation dialogs
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [showCreateConfirm, setShowCreateConfirm] = useState(false);
  const [pendingValues, setPendingValues] = useState<AddSpotFormValues | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // Form hook
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isDirty, isSubmitting },
  } = useForm<AddSpotFormValues>({
    resolver: zodResolver(addSpotSchema),
    defaultValues: {
      hostUserId: '',
      title: '',
      description: '',
      address: '',
      stateCode: '',
      cityId: '',
      latitude: 12.9352,
      longitude: 77.6245,
      fourWheelerBays: 16,
      twoWheelerBays: 25,
      evBays: 4,
      hourlyRate: 50,
      dailyRate: 350,
      features: ['CCTV', 'Covered'],
      imageUrls: [],
    },
  });

  const watchStateCode = watch('stateCode');
  const watchCityId = watch('cityId');
  const watchFourWheeler = watch('fourWheelerBays') || 0;
  const watchTwoWheeler = watch('twoWheelerBays') || 0;
  const watchEv = watch('evBays') || 0;
  const watchFeatures = watch('features') || [];
  const watchTitle = watch('title') || '';

  // Load states on mount
  useEffect(() => {
    locationsService.getStates().then((states) => {
      setAllStates(states.map((s) => ({ code: s.code, name: s.name })));
    });
  }, []);

  // Reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      reset({
        hostUserId: '',
        title: '',
        description: '',
        address: '',
        stateCode: 'KA',
        cityId: 'blr',
        latitude: 12.9352,
        longitude: 77.6245,
        fourWheelerBays: 16,
        twoWheelerBays: 25,
        evBays: 4,
        hourlyRate: 50,
        dailyRate: 350,
        features: ['CCTV', 'Covered'],
        imageUrls: [],
      });
      setSelectedUser(null);
      setUserQuery('');
      setUserResults([]);
      setPhotos([]);
      setPhotoError(null);
      setSubmitError(null);
      setShowDiscardConfirm(false);
      setShowCreateConfirm(false);
      setPendingValues(null);

      // Load initial cities for KA
      locationsService.getCities('KA').then((cities) => {
        setAvailableCities(cities);
      });
    }
  }, [isOpen, reset]);

  // Load cities on state change
  useEffect(() => {
    if (watchStateCode) {
      locationsService.getCities(watchStateCode).then((cities) => {
        setAvailableCities(cities);
        const match = cities.find((c) => c.id === watchCityId);
        if (!match && cities.length > 0) {
          setValue('cityId', cities[0].id, { shouldValidate: true, shouldDirty: true });
        }
      });
    } else {
      setAvailableCities([]);
      setValue('cityId', '', { shouldValidate: true, shouldDirty: true });
    }
  }, [watchStateCode, setValue, watchCityId]);

  // Debounced user search
  useEffect(() => {
    if (selectedUser) return;
    const trimmed = userQuery.trim();
    if (trimmed.length < 3) {
      setUserResults([]);
      setIsSearchingUsers(false);
      return;
    }

    setIsSearchingUsers(true);
    const timer = setTimeout(async () => {
      try {
        const matches = await usersService.searchUsers(trimmed, 8);
        setUserResults(matches);
        setIsUserSearchOpen(true);
      } catch {
        setUserResults([]);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [userQuery, selectedUser]);

  // Click outside listener for dropdowns
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (userSearchRef.current && !userSearchRef.current.contains(e.target as Node)) {
        setIsUserSearchOpen(false);
      }
      if (stateRef.current && !stateRef.current.contains(e.target as Node)) {
        setIsStateDropdownOpen(false);
      }
      if (cityRef.current && !cityRef.current.contains(e.target as Node)) {
        setIsCityDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Update form imageUrls whenever photos change
  useEffect(() => {
    setValue(
      'imageUrls',
      photos.map((p) => p.dataUrl),
      { shouldValidate: true, shouldDirty: true }
    );
  }, [photos, setValue]);

  // Handle user selection
  const handleSelectUser = (user: User) => {
    if (user.status === 'blocked') return;
    setSelectedUser(user);
    setValue('hostUserId', user.id, { shouldValidate: true, shouldDirty: true });
    setUserQuery('');
    setIsUserSearchOpen(false);
  };

  const handleClearUser = () => {
    setSelectedUser(null);
    setValue('hostUserId', '', { shouldValidate: true, shouldDirty: true });
    setUserQuery('');
    setUserResults([]);
  };

  // Amenity chip toggle
  const toggleFeature = (val: string) => {
    const current = watchFeatures;
    if (current.includes(val)) {
      setValue(
        'features',
        current.filter((f) => f !== val),
        { shouldValidate: true, shouldDirty: true }
      );
    } else {
      setValue('features', [...current, val], { shouldValidate: true, shouldDirty: true });
    }
  };

  // Photo upload processing
  const handlePhotoUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setPhotoError(null);

    const validFiles: File[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(f.type)) {
        setPhotoError('Only JPG, PNG, or WebP images are allowed.');
        return;
      }
      if (f.size > 2 * 1024 * 1024) {
        setPhotoError(`"${f.name}" exceeds the 2 MB maximum size limit.`);
        return;
      }
      validFiles.push(f);
    }

    if (photos.length + validFiles.length > 6) {
      setPhotoError('You can upload a maximum of 6 photos.');
      return;
    }

    setIsProcessingPhotos(true);
    try {
      const newItems: PhotoItem[] = [];
      for (const f of validFiles) {
        const dataUrl = await processAndDownscaleImage(f, 1200);
        newItems.push({
          id: `PHOTO-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl,
          fileName: f.name,
        });
      }
      setPhotos((prev) => [...prev, ...newItems]);
    } catch {
      setPhotoError('Failed to process image file. Please try another image.');
    } finally {
      setIsProcessingPhotos(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = (id: string) => {
    setPhotos((prev) => prev.filter((p) => p.id !== id));
    setPhotoError(null);
  };

  // Safe Close with dirty check
  const handleAttemptClose = () => {
    if (isDirty) {
      setShowDiscardConfirm(true);
    } else {
      onClose();
    }
  };

  // Form submit valid
  const onFormValid = (data: AddSpotFormValues) => {
    setSubmitError(null);
    setPendingValues(data);
    setShowCreateConfirm(true);
  };

  // Execute Creation on confirm
  const handleExecuteCreate = async () => {
    if (!pendingValues || !selectedUser) return;
    setSubmitError(null);

    try {
      const capacity: SpotCapacity = {
        fourWheeler: pendingValues.fourWheelerBays,
        twoWheeler: pendingValues.twoWheelerBays,
        evCharging: pendingValues.evBays,
      };

      const vehicleTypes = deriveVehicleTypes(capacity);

      const payload: CreateSpotRequest = {
        hostUserId: selectedUser.id,
        title: pendingValues.title.trim(),
        description: pendingValues.description?.trim(),
        address: pendingValues.address.trim(),
        cityId: pendingValues.cityId,
        latitude: pendingValues.latitude,
        longitude: pendingValues.longitude,
        vehicleTypes,
        capacity: {
          car: pendingValues.fourWheelerBays,
          bike: pendingValues.twoWheelerBays,
          ev: pendingValues.evBays,
        },
        pricePerHour: pendingValues.hourlyRate,
        pricePerDay:
          typeof pendingValues.dailyRate === 'number' && !isNaN(pendingValues.dailyRate)
            ? pendingValues.dailyRate
            : undefined,
        features: pendingValues.features,
        imageUrls: pendingValues.imageUrls,
      };

      const created = await createSpot(payload);
      setShowCreateConfirm(false);
      onSuccess(created);
      onClose();
    } catch (err: any) {
      setSubmitError(err?.message || 'Failed to create parking space.');
      setShowCreateConfirm(false);
    }
  };

  // Slot Preview Line
  const slotPreviewText = useMemo(() => {
    return formatSlotsPreview({
      fourWheeler: watchFourWheeler,
      twoWheeler: watchTwoWheeler,
      evCharging: watchEv,
    });
  }, [watchFourWheeler, watchTwoWheeler, watchEv]);

  // Filtered dropdown lists
  const filteredStates = useMemo(() => {
    const q = stateSearch.toLowerCase().trim();
    if (!q) return allStates;
    return allStates.filter((s) => s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q));
  }, [allStates, stateSearch]);

  const filteredCities = useMemo(() => {
    const q = citySearch.toLowerCase().trim();
    if (!q) return availableCities;
    return availableCities.filter((c) => c.name.toLowerCase().includes(q));
  }, [availableCities, citySearch]);

  const selectedStateObj = allStates.find((s) => s.code === watchStateCode);
  const selectedCityObj = availableCities.find((c) => c.id === watchCityId);

  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-xs transition-opacity"
        role="presentation"
        onClick={(e) => {
          if (e.target === e.currentTarget && !isSubmitting) {
            handleAttemptClose();
          }
        }}
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-spot-title"
          className="w-full h-full sm:h-auto sm:max-h-[92vh] sm:max-w-3xl bg-[var(--surface)] border-0 sm:border border-[var(--border)] rounded-none sm:rounded-2xl shadow-2xl flex flex-col overflow-hidden text-[var(--text)] transition-all animate-in fade-in zoom-in-95 duration-150"
        >
          {/* Sticky Header */}
          <header className="sticky top-0 z-20 px-5 sm:px-6 py-4 bg-[var(--surface)] border-b border-[var(--border)] flex items-center justify-between shrink-0">
            <div>
              <h2 id="add-spot-title" className="text-base sm:text-lg font-bold text-[var(--text)]">
                Add Parking Space
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Register a new parking facility on behalf of an existing ParkMitra user
              </p>
            </div>
            <button
              type="button"
              onClick={handleAttemptClose}
              disabled={isSubmitting}
              className="w-9 h-9 rounded-lg hover:bg-[var(--surface-2)] text-[var(--text-subtle)] hover:text-[var(--text)] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
              aria-label="Close dialog"
            >
              <X className="w-5 h-5" />
            </button>
          </header>

          {/* Form Body */}
          <form
            id="add-spot-form"
            onSubmit={handleSubmit(onFormValid)}
            className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-7 text-xs"
          >
            {submitError && (
              <div className="p-3 rounded-lg bg-[var(--status-danger-bg)] text-[var(--status-danger)] border border-[var(--status-danger-border)] text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="flex-1">{submitError}</span>
              </div>
            )}

            {/* SECTION A: Host Selection (Required) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider">
                  <UserCheck className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>A. Property Host (Existing User) *</span>
                </label>
                {selectedUser && (
                  <span className="text-[11px] text-[var(--text-subtle)] font-mono">
                    ID: {selectedUser.id}
                  </span>
                )}
              </div>

              {!selectedUser ? (
                <div ref={userSearchRef} className="relative">
                  <div className="relative">
                    <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      type="text"
                      value={userQuery}
                      onChange={(e) => setUserQuery(e.target.value)}
                      placeholder="Type at least 3 characters to search host by name, mobile, email, or ID..."
                      className="w-full h-11 pl-10 pr-10 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                    />
                    {isSearchingUsers && (
                      <Loader2 className="w-4 h-4 absolute right-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)] animate-spin" />
                    )}
                  </div>

                  {userQuery.trim().length > 0 && userQuery.trim().length < 3 && (
                    <p className="text-[11px] text-[var(--text-subtle)] mt-1.5">
                      Type {3 - userQuery.trim().length} more character(s) to search...
                    </p>
                  )}

                  {/* Combobox Dropdown Results */}
                  {isUserSearchOpen && userQuery.trim().length >= 3 && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-56 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xl divide-y divide-[var(--border)]">
                      {userResults.length === 0 ? (
                        <div className="p-3 text-center text-[var(--text-muted)]">
                          No registered users found matching "{userQuery}"
                        </div>
                      ) : (
                        userResults.map((u) => {
                          const isBlocked = u.status === 'blocked';
                          return (
                            <button
                              key={u.id}
                              type="button"
                              disabled={isBlocked}
                              onClick={() => handleSelectUser(u)}
                              className={`w-full p-3 text-left flex items-center justify-between gap-3 transition-colors ${
                                isBlocked
                                  ? 'opacity-40 cursor-not-allowed bg-[var(--surface-2)]'
                                  : 'hover:bg-[var(--surface-2)] cursor-pointer'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-xs text-[var(--text)] truncate">
                                    {u.name}
                                  </span>
                                  {isBlocked && (
                                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-500/10 text-rose-500 font-semibold border border-rose-500/20">
                                      Blocked
                                    </span>
                                  )}
                                  <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                                    ({u.id})
                                  </span>
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] mt-0.5">
                                  {u.city} · {maskMobileNumber(u.mobile)} · {u.email}
                                </div>
                              </div>
                              <span className="text-[10px] font-semibold text-[var(--accent-text)] uppercase tracking-wider shrink-0">
                                Select
                              </span>
                            </button>
                          );
                        })
                      )}
                    </div>
                  )}

                  {errors.hostUserId && (
                    <p className="text-[11px] text-[var(--status-danger)] mt-1 font-medium">
                      {errors.hostUserId.message}
                    </p>
                  )}
                </div>
              ) : (
                /* Selected Host Read-Only Summary Card */
                <div className="p-3.5 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[var(--accent-subtle)] border border-[var(--border)] text-[var(--accent)] font-bold flex items-center justify-center text-sm shrink-0">
                      {selectedUser.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[var(--text)]">
                          {selectedUser.name}
                        </span>
                        {selectedUser.role === 'host' || selectedUser.role === 'both' ? (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--status-success-bg)] text-[var(--status-success)] border border-[var(--status-success-border)]">
                            Already a host
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--accent-subtle)] text-[var(--accent)] border border-[var(--border)]">
                            Will become a host
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)] mt-0.5 font-mono">
                        {maskMobileNumber(selectedUser.mobile)} · {selectedUser.email} · {selectedUser.city}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleClearUser}
                    className="self-end sm:self-center px-3 py-1.5 rounded-lg border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface)] text-xs font-medium cursor-pointer transition-colors"
                  >
                    Change Host
                  </button>
                </div>
              )}
            </section>

            {/* SECTION B: Space Details */}
            <section className="space-y-3">
              <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider">
                <Building2 className="w-4 h-4 text-[var(--accent-text)]" />
                <span>B. Space Details *</span>
              </label>

              <div className="space-y-1.5">
                <div className="flex justify-between items-center">
                  <label htmlFor="spot-title-input" className="font-semibold text-[var(--text)]">
                    Listing Title *
                  </label>
                  <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                    {watchTitle.length}/80
                  </span>
                </div>
                <input
                  id="spot-title-input"
                  type="text"
                  {...register('title')}
                  placeholder="e.g. Nexus Koramangala Basement Parking Bay 4"
                  className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {errors.title && (
                  <p className="text-[11px] text-[var(--status-danger)] font-medium">
                    {errors.title.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="spot-desc-input" className="font-semibold text-[var(--text)]">
                  Description <span className="font-normal text-[var(--text-subtle)]">(Optional, max 500 chars)</span>
                </label>
                <textarea
                  id="spot-desc-input"
                  rows={2}
                  {...register('description')}
                  placeholder="Provide access directions, landmark details, ceiling height limits, or gate entry notes..."
                  className="w-full p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)] resize-none"
                />
                {errors.description && (
                  <p className="text-[11px] text-[var(--status-danger)] font-medium">
                    {errors.description.message}
                  </p>
                )}
              </div>
            </section>

            {/* SECTION C: Location */}
            <section className="space-y-3">
              <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider">
                <MapPin className="w-4 h-4 text-[var(--accent-text)]" />
                <span>C. Location & Geographical Coordinates *</span>
              </label>

              <div className="space-y-1.5">
                <label htmlFor="spot-address-input" className="font-semibold text-[var(--text)]">
                  Street Address * <span className="font-normal text-[var(--text-subtle)]">(One line, e.g. Plot 134, Rushikonda)</span>
                </label>
                <input
                  id="spot-address-input"
                  type="text"
                  {...register('address')}
                  placeholder="e.g. Plot 42, 7th Block, Koramangala Industrial Layout"
                  className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                />
                {errors.address && (
                  <p className="text-[11px] text-[var(--status-danger)] font-medium">
                    {errors.address.message}
                  </p>
                )}
              </div>

              {/* State & City Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* State Combobox */}
                <div ref={stateRef} className="space-y-1.5 relative">
                  <label className="font-semibold text-[var(--text)]">State / UT *</label>
                  <button
                    type="button"
                    onClick={() => setIsStateDropdownOpen((prev) => !prev)}
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-left text-[var(--text)] flex items-center justify-between focus:outline-none cursor-pointer"
                  >
                    <span>{selectedStateObj ? selectedStateObj.name : 'Select State...'}</span>
                    <span className="text-[10px] text-[var(--text-subtle)]">▼</span>
                  </button>

                  {isStateDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-52 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xl p-2 space-y-1">
                      <input
                        type="text"
                        value={stateSearch}
                        onChange={(e) => setStateSearch(e.target.value)}
                        placeholder="Search state..."
                        className="w-full h-8 px-2 rounded bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] mb-1 focus:outline-none"
                      />
                      {filteredStates.map((s) => (
                        <div
                          key={s.code}
                          onClick={() => {
                            setValue('stateCode', s.code, { shouldValidate: true, shouldDirty: true });
                            setIsStateDropdownOpen(false);
                            setStateSearch('');
                          }}
                          className={`p-2 rounded text-xs cursor-pointer flex items-center justify-between ${
                            watchStateCode === s.code
                              ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold'
                              : 'hover:bg-[var(--surface-2)] text-[var(--text)]'
                          }`}
                        >
                          <span>{s.name}</span>
                          <span className="text-[10px] font-mono text-[var(--text-subtle)]">
                            {s.code}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {errors.stateCode && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.stateCode.message}
                    </p>
                  )}
                </div>

                {/* City Combobox */}
                <div ref={cityRef} className="space-y-1.5 relative">
                  <label className="font-semibold text-[var(--text)]">City *</label>
                  <button
                    type="button"
                    disabled={!watchStateCode || availableCities.length === 0}
                    onClick={() => setIsCityDropdownOpen((prev) => !prev)}
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-left text-[var(--text)] flex items-center justify-between focus:outline-none cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <span>
                      {!watchStateCode
                        ? 'Pick a state first'
                        : selectedCityObj
                        ? selectedCityObj.name
                        : 'Select City...'}
                    </span>
                    <span className="text-[10px] text-[var(--text-subtle)]">▼</span>
                  </button>

                  {isCityDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-1 z-30 max-h-52 overflow-y-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] shadow-xl p-2 space-y-1">
                      <input
                        type="text"
                        value={citySearch}
                        onChange={(e) => setCitySearch(e.target.value)}
                        placeholder="Search city..."
                        className="w-full h-8 px-2 rounded bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] mb-1 focus:outline-none"
                      />
                      {filteredCities.map((c) => (
                        <div
                          key={c.id}
                          onClick={() => {
                            setValue('cityId', c.id, { shouldValidate: true, shouldDirty: true });
                            setIsCityDropdownOpen(false);
                            setCitySearch('');
                          }}
                          className={`p-2 rounded text-xs cursor-pointer flex items-center justify-between ${
                            watchCityId === c.id
                              ? 'bg-[var(--accent-subtle)] text-[var(--accent)] font-semibold'
                              : 'hover:bg-[var(--surface-2)] text-[var(--text)]'
                          }`}
                        >
                          <span>{c.name}</span>
                          <span className="text-[10px] font-mono text-[var(--text-subtle)]">
                            {c.id}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  {errors.cityId && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.cityId.message}
                    </p>
                  )}
                </div>
              </div>

              {/* Coordinates: Lat & Long */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="spot-lat-input" className="font-semibold text-[var(--text)]">
                    Latitude (Lat) *
                  </label>
                  <input
                    id="spot-lat-input"
                    type="number"
                    step="0.0001"
                    {...register('latitude', { valueAsNumber: true })}
                    placeholder="e.g. 12.9352"
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                  {errors.latitude && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.latitude.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="spot-lng-input" className="font-semibold text-[var(--text)]">
                    Longitude (Lng) *
                  </label>
                  <input
                    id="spot-lng-input"
                    type="number"
                    step="0.0001"
                    {...register('longitude', { valueAsNumber: true })}
                    placeholder="e.g. 77.6245"
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                  {errors.longitude && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.longitude.message}
                    </p>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-[var(--text-subtle)]">
                Mainland India bounds: Latitude 6.0° to 38.0° N, Longitude 68.0° to 98.0° E. Timezone is locked to Asia/Kolkata.
              </p>
            </section>

            {/* SECTION D: Capacity and Pricing */}
            <section className="space-y-3">
              <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider">
                <Car className="w-4 h-4 text-[var(--accent-text)]" />
                <span>D. Bay Capacity & Tariff Schedule *</span>
              </label>

              {/* Bay Counts Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="bays-4w" className="font-semibold text-[var(--text)] flex items-center gap-1">
                    <Car className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                    <span>4-Wheeler Car Bays</span>
                  </label>
                  <input
                    id="bays-4w"
                    type="number"
                    min="0"
                    max="500"
                    {...register('fourWheelerBays', { valueAsNumber: true })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bays-2w" className="font-semibold text-[var(--text)] flex items-center gap-1">
                    <Bike className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                    <span>2-Wheeler Bike Bays</span>
                  </label>
                  <input
                    id="bays-2w"
                    type="number"
                    min="0"
                    max="500"
                    {...register('twoWheelerBays', { valueAsNumber: true })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="bays-ev" className="font-semibold text-[var(--text)] flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-[var(--text-subtle)]" />
                    <span>EV Charging Bays</span>
                  </label>
                  <input
                    id="bays-ev"
                    type="number"
                    min="0"
                    max="500"
                    {...register('evBays', { valueAsNumber: true })}
                    className="w-full h-11 px-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--focus-ring)]"
                  />
                </div>
              </div>

              {errors.fourWheelerBays && (
                <p className="text-[11px] text-[var(--status-danger)] font-medium">
                  {errors.fourWheelerBays.message}
                </p>
              )}

              {/* Slot Generation Preview Line */}
              <div className="p-3 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] flex items-start gap-2">
                <Info className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="font-semibold text-[var(--text)] block text-[11px]">
                    Automatic Slot Code Generator Preview:
                  </span>
                  <p className="font-mono text-[11px] text-[var(--text-muted)] mt-0.5 leading-relaxed">
                    {slotPreviewText}
                  </p>
                </div>
              </div>

              {/* Tariffs: Hourly & Daily */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="space-y-1.5">
                  <label htmlFor="spot-hourly-rate" className="font-semibold text-[var(--text)]">
                    Hourly Tariff (₹) *
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="spot-hourly-rate"
                      type="number"
                      min="1"
                      {...register('hourlyRate', { valueAsNumber: true })}
                      placeholder="50"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--focus-ring)]"
                    />
                  </div>
                  {errors.hourlyRate && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.hourlyRate.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="spot-daily-rate" className="font-semibold text-[var(--text)]">
                    Daily Tariff (₹) <span className="font-normal text-[var(--text-subtle)]">(Optional)</span>
                  </label>
                  <div className="relative">
                    <IndianRupee className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--text-subtle)]" />
                    <input
                      id="spot-daily-rate"
                      type="number"
                      min="1"
                      {...register('dailyRate', { valueAsNumber: true })}
                      placeholder="350"
                      className="w-full h-11 pl-10 pr-3.5 rounded-lg bg-[var(--surface-2)] border border-[var(--border)] text-xs text-[var(--text)] font-mono focus:outline-none focus:border-[var(--focus-ring)]"
                    />
                  </div>
                  {errors.dailyRate && (
                    <p className="text-[11px] text-[var(--status-danger)] font-medium">
                      {errors.dailyRate.message}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* SECTION E: Amenities (Features) */}
            <fieldset className="space-y-3 border-0 p-0 m-0">
              <legend className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider mb-1">
                <span>E. Amenities & Security Features</span>
              </legend>

              <div className="flex flex-wrap gap-2">
                {AMENITIES.map((amenity) => {
                  const Icon = amenity.icon;
                  const isChecked = watchFeatures.includes(amenity.value);

                  return (
                    <label
                      key={amenity.value}
                      aria-checked={isChecked}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer transition-colors focus-within:ring-2 focus-within:ring-[var(--focus-ring)] ${
                        isChecked
                          ? 'bg-[var(--accent-subtle)] text-[var(--accent)] border-[var(--accent)] font-semibold shadow-2xs'
                          : 'bg-[var(--surface-2)] text-[var(--text)] border-[var(--border)] hover:bg-[var(--surface)]'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleFeature(amenity.value)}
                        className="sr-only"
                      />
                      {isChecked ? (
                        <Check className="w-4 h-4 text-[var(--accent)]" aria-hidden="true" />
                      ) : (
                        <Icon className="w-4 h-4 text-[var(--text-subtle)]" aria-hidden="true" />
                      )}
                      <span>{amenity.label}</span>
                    </label>
                  );
                })}
              </div>

              <p className="text-[11px] text-[var(--text-subtle)]">
                Shown to drivers on the listing. Amenities are verified during spot verification.
              </p>
            </fieldset>

            {/* SECTION F: Photos */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 uppercase tracking-wider">
                  <Upload className="w-4 h-4 text-[var(--accent-text)]" />
                  <span>F. Facility Photographs * (1 to 6 images)</span>
                </label>
                <span className="text-[11px] text-[var(--text-subtle)] font-mono">
                  {photos.length}/6 photos
                </span>
              </div>

              {/* Upload Dropzone */}
              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  handlePhotoUpload(e.dataTransfer.files);
                }}
                className="p-6 rounded-xl border-2 border-dashed border-[var(--border)] bg-[var(--surface-2)] hover:border-[var(--accent)] text-center transition-colors cursor-pointer"
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => handlePhotoUpload(e.target.files)}
                />
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-10 h-10 rounded-full bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center text-[var(--accent)]">
                    <Upload className="w-5 h-5" />
                  </div>
                  <span className="font-semibold text-xs text-[var(--text)]">
                    Drag and drop photos here, or browse files
                  </span>
                  <span className="text-[11px] text-[var(--text-subtle)]">
                    JPG, PNG, or WebP up to 2 MB each. First photo will be assigned as cover.
                  </span>
                </div>
              </div>

              {photoError && (
                <p className="text-[11px] text-[var(--status-danger)] font-medium">
                  {photoError}
                </p>
              )}
              {errors.imageUrls && (
                <p className="text-[11px] text-[var(--status-danger)] font-medium">
                  {errors.imageUrls.message}
                </p>
              )}

              {/* Uploaded Thumbnails Grid */}
              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5 pt-1">
                  {photos.map((item, idx) => (
                    <div
                      key={item.id}
                      className="relative rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--surface-2)] aspect-4/3 group"
                    >
                      <img
                        src={item.dataUrl}
                        alt={`Parking space photo ${idx + 1} of ${watchTitle || 'facility'}`}
                        className="w-full h-full object-cover"
                      />
                      {idx === 0 && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-black/70 text-white uppercase tracking-wider backdrop-blur-2xs">
                          Cover
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemovePhoto(item.id);
                        }}
                        className="absolute top-1 right-1 w-6 h-6 rounded-full bg-rose-600/90 hover:bg-rose-600 text-white flex items-center justify-center transition-opacity cursor-pointer shadow-xs"
                        aria-label={`Remove photo ${idx + 1}`}
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </form>

          {/* Sticky Footer */}
          <footer className="sticky bottom-0 z-20 px-5 sm:px-6 py-3.5 bg-[var(--surface)] border-t border-[var(--border)] flex items-center justify-end gap-3 shrink-0">
            <button
              type="button"
              onClick={handleAttemptClose}
              disabled={isSubmitting}
              className="px-4 py-2 min-h-[44px] rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] text-[var(--text)] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="add-spot-form"
              disabled={isSubmitting || isProcessingPhotos}
              className="px-5 py-2 min-h-[44px] rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] font-semibold text-xs flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving Space...</span>
                </>
              ) : (
                <span>Create parking space</span>
              )}
            </button>
          </footer>
        </div>
      </div>

      {/* Discard Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDiscardConfirm}
        onClose={() => setShowDiscardConfirm(false)}
        onConfirm={() => {
          setShowDiscardConfirm(false);
          onClose();
        }}
        title="Discard Unsaved Changes?"
        description="You have unsaved form progress. Closing this dialog will discard your changes."
        confirmLabel="Discard & Close"
        cancelText="Keep Editing"
        variant="danger"
      />

      {/* Creation Primary Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showCreateConfirm}
        onClose={() => setShowCreateConfirm(false)}
        onConfirm={handleExecuteCreate}
        title="Create this parking space?"
        description={`Create this parking space for ${selectedUser?.name || 'the host'}? It will appear in Spot Verification as Pending Review and goes live only after the verification checklist is approved.`}
        confirmLabel="Confirm & Create Space"
        cancelText="Back to Form"
        variant="primary"
      />
    </>
  );
};
