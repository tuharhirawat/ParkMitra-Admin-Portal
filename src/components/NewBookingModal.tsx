import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import {
  CalendarPlus,
  X,
  Search,
  Check,
  Car,
  Bike,
  Zap,
  AlertCircle,
  CheckCircle2,
  Loader2,
  UserCheck,
  UserX,
  Clock,
  Sparkles,
  Info,
} from 'lucide-react';
import { useAdmin } from '../context/AdminContext';
import { usersService } from '../services/usersService';
import { spotsService } from '../services/spotsService';
import {
  User,
  UserVehicle,
  AvailableSlot,
  VehicleCategory,
  CreateBookingRequest,
} from '../types';
import { calculateBookingFinancials, formatINR } from '../utils/revenue';
import { STEP_DURATION, DEFAULT_TIMEZONE } from '../constants/bookingConstants';
import {
  toMinutes,
  addMinutesToTime,
  getAppToday,
  validatePastTime,
  clampDurationToStart,
} from '../lib/bookingHelpers';
import { paymentService, BookingDraft } from '../services/paymentService';
import { isRealApi } from '../config/integration';
import { RealNewBookingModal } from './RealNewBookingModal';

interface NewBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookingConfirmed?: (bookingId: string) => void;
}

export const NewBookingModal: React.FC<NewBookingModalProps> = ({
  isOpen,
  onClose,
  onBookingConfirmed,
}) => {
  if (isRealApi('bookings')) {
    return (
      <RealNewBookingModal
        isOpen={isOpen}
        onClose={onClose}
        onBookingConfirmed={onBookingConfirmed}
      />
    );
  }
  return <MockNewBookingModal isOpen={isOpen} onClose={onClose} />;
};

const INDIAN_PLATE_REGEX = /^[A-Z]{2}[-\s]?[0-9]{1,2}[-\s]?[A-Z]{1,3}[-\s]?[0-9]{4}$/i;
const INDIAN_PHONE_REGEX = /^(\+91[\-\s]?)?[6-9]\d{9}$/;

const bookingFormSchema = z
  .object({
    driverType: z.enum(['existing', 'new']),
    // Existing user
    existingUserId: z.string().optional(),
    // Driver fields
    driverName: z.string().min(2, 'Driver name must be at least 2 characters'),
    driverMobile: z.string().regex(INDIAN_PHONE_REGEX, 'Enter a valid 10-digit Indian mobile number (+91 optional)'),
    // Vehicle fields
    vehicleId: z.string().optional(),
    vehiclePlate: z.string().regex(INDIAN_PLATE_REGEX, 'Enter a valid Indian plate format (e.g. KA 01 AB 1234)'),
    vehicleName: z.string().min(2, 'Vehicle name is required (e.g. Tata Nexon EV)'),
    vehicleCategory: z.enum(['2_wheeler', '4_wheeler', 'ev_charging']),
    // Facility & Time Window
    facilityId: z.string().min(1, 'Please select a parking facility'),
    bookingDate: z.string().min(1, 'Date is required'),
    startTime: z.string().min(1, 'Start time is required'),
    durationMinutes: z.number().min(30, 'Duration must be at least 30 minutes').max(1440, 'Max duration is 24 hours'),
    // Parking Slot
    slotId: z.string().min(1, 'Please select an available parking slot'),
  })
  .superRefine((data, ctx) => {
    if (data.driverType === 'existing') {
      if (!data.existingUserId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['existingUserId'],
          message: 'Please search and select a registered ParkMitra user',
        });
      }
    }
  });

type BookingFormValues = z.infer<typeof bookingFormSchema>;

const MockNewBookingModal: React.FC<NewBookingModalProps> = ({ isOpen, onClose }) => {
  const { spots, createBooking, pricingSettings } = useAdmin();

  const liveSpots = useMemo(() => spots.filter((s) => s.isLive), [spots]);
  const defaultSpotId = useMemo(() => liveSpots[0]?.id || spots[0]?.id || '', [liveSpots, spots]);

  // Form setup
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<BookingFormValues>({
    resolver: zodResolver(bookingFormSchema),
    defaultValues: {
      driverType: 'existing',
      existingUserId: '',
      driverName: '',
      driverMobile: '',
      vehicleId: '',
      vehiclePlate: '',
      vehicleName: '',
      vehicleCategory: '4_wheeler',
      facilityId: defaultSpotId,
      bookingDate: getAppToday(DEFAULT_TIMEZONE),
      startTime: '09:00',
      durationMinutes: 180,
      slotId: '',
    },
  });

  const watchDriverType = watch('driverType');
  const watchExistingUserId = watch('existingUserId');
  const watchDriverName = watch('driverName');
  const watchDriverMobile = watch('driverMobile');
  const watchVehiclePlate = watch('vehiclePlate');
  const watchVehicleCategory = watch('vehicleCategory');
  const watchFacilityId = watch('facilityId');
  const watchBookingDate = watch('bookingDate');
  const watchStartTime = watch('startTime');
  const watchDurationMinutes = watch('durationMinutes');
  const watchSlotId = watch('slotId');

  // Selected Spot details & Timezone
  const selectedSpot = useMemo(
    () => spots.find((s) => s.id === watchFacilityId) || spots[0],
    [spots, watchFacilityId]
  );
  const facilityTimezone = selectedSpot?.timezone || DEFAULT_TIMEZONE;
  const todayStr = useMemo(() => getAppToday(facilityTimezone), [facilityTimezone]);

  // Check if requested time is in the past
  const isTimeInPast = useMemo(() => {
    if (!watchBookingDate || !watchStartTime) return false;
    return validatePastTime(watchBookingDate, watchStartTime.slice(0, 5), facilityTimezone);
  }, [watchBookingDate, watchStartTime, facilityTimezone]);

  // Clamp duration to prevent overflow past midnight
  useEffect(() => {
    if (watchStartTime && watchDurationMinutes) {
      const clamped = clampDurationToStart(toMinutes(watchStartTime), watchDurationMinutes);
      if (clamped !== watchDurationMinutes && clamped >= STEP_DURATION) {
        setValue('durationMinutes', clamped);
      }
    }
  }, [watchStartTime, watchDurationMinutes, setValue]);

  // Search combobox state
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  // User's vehicles state
  const [userVehicles, setUserVehicles] = useState<UserVehicle[]>([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(false);
  const [hasNoVehiclesOnFile, setHasNoVehiclesOnFile] = useState(false);

  // Available slots state
  const [availableSlots, setAvailableSlots] = useState<AvailableSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  // Reset modal state on open/close
  useEffect(() => {
    if (isOpen) {
      reset({
        driverType: 'existing',
        existingUserId: '',
        driverName: '',
        driverMobile: '',
        vehicleId: '',
        vehiclePlate: '',
        vehicleName: '',
        vehicleCategory: '4_wheeler',
        facilityId: defaultSpotId,
        bookingDate: todayStr,
        startTime: '09:00',
        durationMinutes: 180,
        slotId: '',
      });
      setSearchQuery('');
      setSearchResults([]);
      setSelectedUser(null);
      setUserVehicles([]);
      setHasNoVehiclesOnFile(false);
      setAvailableSlots([]);
      setFormError(null);
      setToastMessage(null);
    }
  }, [isOpen, reset, defaultSpotId, todayStr]);

  // Debounced user search
  useEffect(() => {
    if (watchDriverType !== 'existing' || selectedUser) {
      setSearchResults([]);
      return;
    }

    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setIsSearchingUsers(false);
      return;
    }

    setIsSearchingUsers(true);
    const timer = setTimeout(async () => {
      try {
        const results = await usersService.searchUsers(trimmed, 8);
        setSearchResults(results);
        setIsSearchOpen(true);
      } catch (err) {
        setSearchResults([]);
      } finally {
        setIsSearchingUsers(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, watchDriverType, selectedUser]);

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handle selecting an existing user
  const handleSelectUser = async (user: User) => {
    setSelectedUser(user);
    setValue('existingUserId', user.id);
    setValue('driverName', user.name);
    setValue('driverMobile', user.mobile);
    setSearchQuery('');
    setIsSearchOpen(false);
    setFormError(null);

    // Fetch user's registered vehicles
    setIsLoadingVehicles(true);
    try {
      const vehicles = await usersService.getUserVehicles(user.id);
      setUserVehicles(vehicles);
      if (vehicles.length > 0) {
        setHasNoVehiclesOnFile(false);
        const primary = vehicles[0];
        setValue('vehicleId', primary.id);
        setValue('vehiclePlate', primary.plate);
        setValue('vehicleName', primary.name);
        setValue('vehicleCategory', primary.category);
      } else {
        setHasNoVehiclesOnFile(true);
        setValue('vehicleId', '');
        setValue('vehiclePlate', '');
        setValue('vehicleName', '');
        setValue('vehicleCategory', '4_wheeler');
      }
    } catch {
      setHasNoVehiclesOnFile(true);
    } finally {
      setIsLoadingVehicles(false);
    }
  };

  // Clear selected user
  const handleClearUser = () => {
    setSelectedUser(null);
    setValue('existingUserId', '');
    setValue('driverName', '');
    setValue('driverMobile', '');
    setValue('vehicleId', '');
    setValue('vehiclePlate', '');
    setValue('vehicleName', '');
    setUserVehicles([]);
    setHasNoVehiclesOnFile(false);
    setAvailableSlots([]);
    setValue('slotId', '');
  };

  // Check if Section A, B, and C are ready before querying slots
  const isPrerequisitesComplete = useMemo(() => {
    // 1. Driver info check
    if (watchDriverType === 'existing') {
      if (!watchExistingUserId || !watchDriverName) return false;
    } else {
      if (!watchDriverName || watchDriverName.length < 2) return false;
      if (!watchDriverMobile || !INDIAN_PHONE_REGEX.test(watchDriverMobile)) return false;
    }

    // 2. Vehicle info check
    if (!watchVehiclePlate || !watchVehicleCategory) return false;

    // 3. Facility and time window check
    if (!watchFacilityId || !watchBookingDate || !watchStartTime || !watchDurationMinutes) {
      return false;
    }

    if (isTimeInPast) {
      return false;
    }

    return true;
  }, [
    watchDriverType,
    watchExistingUserId,
    watchDriverName,
    watchDriverMobile,
    watchVehiclePlate,
    watchVehicleCategory,
    watchFacilityId,
    watchBookingDate,
    watchStartTime,
    watchDurationMinutes,
    isTimeInPast,
  ]);

  // Fetch available slots dynamically when inputs change
  useEffect(() => {
    if (!isPrerequisitesComplete) {
      setAvailableSlots([]);
      setValue('slotId', '');
      return;
    }

    let isMounted = true;
    setIsLoadingSlots(true);
    setSlotsError(null);

    const timer = setTimeout(async () => {
      try {
        const startISO = new Date(`${watchBookingDate}T${watchStartTime.slice(0, 5)}:00`).toISOString();
        const endISO = new Date(
          new Date(startISO).getTime() + watchDurationMinutes * 60 * 1000
        ).toISOString();

        const slots = await spotsService.getAvailableSlots(watchFacilityId, {
          start: startISO,
          end: endISO,
          vehicleCategory: watchVehicleCategory,
        });

        if (!isMounted) return;

        setAvailableSlots(slots);

        // Auto-select first available slot if previous selection is no longer valid
        if (slots.length > 0) {
          const currentSlotValid = slots.some((s) => s.slotId === watchSlotId);
          if (!currentSlotValid) {
            setValue('slotId', slots[0].slotId);
          }
        } else {
          setValue('slotId', '');
        }
      } catch (err: any) {
        if (!isMounted) return;
        setSlotsError(err?.message || 'Failed to check slot availability');
        setAvailableSlots([]);
        setValue('slotId', '');
      } finally {
        if (isMounted) setIsLoadingSlots(false);
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [
    isPrerequisitesComplete,
    watchFacilityId,
    watchBookingDate,
    watchStartTime,
    watchDurationMinutes,
    watchVehicleCategory,
  ]);

  const financials = useMemo(() => {
    if (!selectedSpot) return { baseAmount: 0, platformFee: 0, taxAmount: 0, hostEarnings: 0, totalAmount: 0 };
    const durationHours = Math.max(0.5, (watchDurationMinutes || 60) / 60);
    return calculateBookingFinancials(
      durationHours,
      selectedSpot.hourlyRate,
      selectedSpot.commissionPercent || pricingSettings.defaultCommissionPercent,
      pricingSettings.gstPercent
    );
  }, [selectedSpot, watchDurationMinutes, pricingSettings]);

  // Form submission handler
  const onSubmit = async (values: BookingFormValues) => {
    setFormError(null);
    if (isTimeInPast) {
      setFormError('Cannot schedule a booking in the past.');
      return;
    }

    try {
      const startISO = new Date(`${values.bookingDate}T${values.startTime.slice(0, 5)}:00`).toISOString();
      const endISO = new Date(
        new Date(startISO).getTime() + values.durationMinutes * 60 * 1000
      ).toISOString();

      const endMins = toMinutes(values.startTime) + values.durationMinutes;
      const endHH = Math.floor(Math.min(endMins, 1439) / 60).toString().padStart(2, '0');
      const endMM = (Math.min(endMins, 1439) % 60).toString().padStart(2, '0');
      const endTimeFormatted = endMins >= 1440 ? '23:59' : `${endHH}:${endMM}`;

      const selectedSlot = availableSlots.find((s) => s.slotId === values.slotId);

      // Draft for demo payment verification
      const draft: BookingDraft = {
        facilityTitle: selectedSpot.title,
        slotCode: selectedSlot ? `Slot ${selectedSlot.code}` : values.slotId,
        driverName: values.driverName.trim(),
        driverMobile: values.driverMobile.trim(),
        vehiclePlate: values.vehiclePlate.toUpperCase().trim(),
        vehicleName: values.vehicleName.trim(),
        timeWindow: `${values.bookingDate} · ${values.startTime} to ${endTimeFormatted}`,
        baseAmount: financials.baseAmount,
        platformFee: financials.platformFee,
        taxAmount: financials.taxAmount,
        totalAmount: financials.totalAmount,
      };

      // Collect payment through paymentService
      const payment = await paymentService.collectPayment(financials.totalAmount, draft);
      if (!payment.paid) {
        // Admin cancelled payment: modal closed, draft kept, nothing created
        return;
      }

      // Mark payment saving state
      paymentService.setSaving(true);

      const bookingReq: CreateBookingRequest = {
        driver: {
          userId: values.driverType === 'existing' ? values.existingUserId : undefined,
          name: values.driverName.trim(),
          mobile: values.driverMobile.trim(),
        },
        vehicle: {
          vehicleId: values.vehicleId || undefined,
          plate: values.vehiclePlate.toUpperCase().trim(),
          name: values.vehicleName.trim(),
          category: values.vehicleCategory,
        },
        spaceId: values.facilityId,
        slotId: values.slotId,
        start: startISO,
        end: endISO,
        paymentMethod: 'demo',
        paymentReference: payment.reference || `DEMO-${Date.now()}`,
      };

      const created = await createBooking(bookingReq);
      paymentService.closeSession();

      setToastMessage(`Booking #${created.id} confirmed! Slot ${created.slotNumber} reserved.`);
      setTimeout(() => {
        onClose();
      }, 1000);
    } catch (err: any) {
      paymentService.setSaving(false);
      setFormError(err?.message || 'Failed to create booking. Please check slot availability and try again.');
    }
  };

  const maskPhone = (phone: string) => {
    const clean = phone.replace(/\s+/g, '');
    if (clean.length >= 10) {
      return `${clean.slice(0, 5)} ••••${clean.slice(-2)}`;
    }
    return phone;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-t-2xl sm:rounded-xl shadow-2xl max-w-xl w-full max-h-[96dvh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-subtle)] border border-[var(--border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <CalendarPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[var(--text)]">New Booking</h3>
              <p className="text-[11px] text-[var(--text-muted)]">
                Reserve parking bays for registered ParkMitra drivers or new customers
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg hover:bg-[var(--surface-2)] transition-colors cursor-pointer"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Toast Banner */}
        {toastMessage && (
          <div className="p-3 bg-[var(--status-success-bg)] border-b border-[var(--status-success-border)] text-[var(--status-success)] text-xs font-semibold flex items-center gap-2 animate-in fade-in-50 duration-150">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toastMessage}</span>
          </div>
        )}

        {/* Global Error Banner */}
        {formError && (
          <div className="p-3 bg-[var(--status-danger-bg)] border-b border-[var(--status-danger-border)] text-[var(--status-danger)] text-xs font-medium flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handleSubmit(onSubmit)} className="p-5 space-y-5 overflow-y-auto text-xs flex-1">
          {/* =========================================================================
              A. DRIVER SECTION (Top of the Form)
             ========================================================================= */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                  A
                </span>
                Driver & Customer Information
              </span>

              {/* Driver Type Toggle */}
              <div className="inline-flex items-center p-0.5 rounded-lg bg-[var(--surface)] border border-[var(--border)] self-start sm:self-auto">
                <button
                  type="button"
                  onClick={() => {
                    setValue('driverType', 'existing');
                    setFormError(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    watchDriverType === 'existing'
                      ? 'bg-[var(--surface-2)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border-strong)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Existing ParkMitra User
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setValue('driverType', 'new');
                    handleClearUser();
                    setFormError(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    watchDriverType === 'new'
                      ? 'bg-[var(--surface-2)] text-[var(--text)] font-semibold shadow-xs border border-[var(--border-strong)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                  }`}
                >
                  Not an existing user
                </button>
              </div>
            </div>

            {/* A1. Existing ParkMitra User Combobox */}
            {watchDriverType === 'existing' ? (
              <div className="space-y-3">
                {!selectedUser ? (
                  <div className="relative" ref={searchContainerRef}>
                    <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                      Search User Directory:
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setIsSearchOpen(true);
                        }}
                        onFocus={() => {
                          if (searchQuery.trim().length >= 3) setIsSearchOpen(true);
                        }}
                        placeholder="Search by name, phone, email, ID, or vehicle number..."
                        className="w-full h-11 pl-9 pr-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)]"
                      />
                      {isSearchingUsers && (
                        <Loader2 className="w-4 h-4 text-[var(--accent-text)] animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      )}
                    </div>

                    {/* Minimum 3 chars hint */}
                    {searchQuery.trim().length < 3 && (
                      <p className="text-[11px] text-[var(--text-subtle)] mt-1.5 flex items-center gap-1">
                        <Info className="w-3.5 h-3.5 shrink-0" />
                        Type at least 3 characters to search users.
                      </p>
                    )}

                    {/* Combobox Search Results Dropdown */}
                    {isSearchOpen && searchQuery.trim().length >= 3 && (
                      <div className="absolute left-0 right-0 mt-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-[var(--border)] animate-in fade-in-50 duration-150">
                        {isSearchingUsers ? (
                          <div className="p-4 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                            <span>Searching ParkMitra accounts...</span>
                          </div>
                        ) : searchResults.length === 0 ? (
                          <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                            No registered users found matching "{searchQuery}".
                          </div>
                        ) : (
                          searchResults.map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => handleSelectUser(u)}
                              className="w-full p-3 text-left hover:bg-[var(--surface-2)] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-[var(--text)] truncate">
                                  {u.name}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5">
                                  <span>{u.city}</span>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono">{maskPhone(u.mobile)}</span>
                                </div>
                              </div>
                              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-subtle)] uppercase shrink-0">
                                {u.id}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    )}

                    {errors.existingUserId && (
                      <p className="text-[11px] text-[var(--status-danger)] mt-1">
                        {errors.existingUserId.message}
                      </p>
                    )}
                  </div>
                ) : (
                  /* Auto-filled selected user card with Clear action */
                  <div className="p-3 bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-xs shrink-0">
                        <UserCheck className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-xs text-[var(--text)] truncate">{selectedUser.name}</span>
                          <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-[var(--surface-2)] text-[var(--text-subtle)]">
                            {selectedUser.id}
                          </span>
                        </div>
                        <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2 mt-0.5">
                          <span className="font-mono">{selectedUser.mobile}</span>
                          <span aria-hidden="true">·</span>
                          <span>{selectedUser.city}</span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearUser}
                      className="px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] rounded-md transition-colors cursor-pointer shrink-0"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>
            ) : (
              /* A2. Manual New Customer Fields */
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                    Driver Full Name:
                  </label>
                  <input
                    type="text"
                    {...register('driverName')}
                    placeholder="e.g. Rahul Sharma"
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {errors.driverName && (
                    <p className="text-[11px] text-[var(--status-danger)] mt-1">
                      {errors.driverName.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                    Mobile Number (+91):
                  </label>
                  <input
                    type="tel"
                    inputMode="tel"
                    {...register('driverMobile')}
                    placeholder="+91 98765 43210"
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {errors.driverMobile && (
                    <p className="text-[11px] text-[var(--status-danger)] mt-1">
                      {errors.driverMobile.message}
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* =========================================================================
              B. VEHICLE SECTION
             ========================================================================= */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                B
              </span>
              Vehicle Details
            </span>

            {/* B1. Existing User with registered vehicles */}
            {watchDriverType === 'existing' && selectedUser && !hasNoVehiclesOnFile && (
              <div className="space-y-3">
                {isLoadingVehicles ? (
                  <div className="p-3 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                    <span>Loading registered vehicles...</span>
                  </div>
                ) : (
                  <div>
                    <label className="text-xs font-semibold text-[var(--text)] block mb-1.5">
                      Select Registered Vehicle:
                    </label>
                    <select
                      value={watch('vehicleId') || ''}
                      onChange={(e) => {
                        const vId = e.target.value;
                        const v = userVehicles.find((item) => item.id === vId);
                        if (v) {
                          setValue('vehicleId', v.id);
                          setValue('vehiclePlate', v.plate);
                          setValue('vehicleName', v.name);
                          setValue('vehicleCategory', v.category);
                        }
                      }}
                      className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      {userVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.plate} — {v.name} ({v.category === '4_wheeler' ? '4-Wheeler Car' : v.category === '2_wheeler' ? '2-Wheeler' : 'EV Charging Bay'})
                        </option>
                      ))}
                    </select>

                    {/* Auto-populated read-only preview of selected vehicle */}
                    <div className="mt-2.5 p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between text-xs">
                      <div>
                        <span className="text-[10px] text-[var(--text-subtle)] uppercase tracking-wide block">Vehicle Name:</span>
                        <span className="font-semibold text-[var(--text)]">{watchVehiclePlate} · {watch('vehicleName')}</span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-2)] border border-[var(--border-strong)] text-[var(--text)] capitalize">
                        {watchVehicleCategory.replace('_', ' ')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* B2. Existing User has NO vehicles on file Notice */}
            {watchDriverType === 'existing' && selectedUser && hasNoVehiclesOnFile && (
              <div className="space-y-3">
                <div className="p-3 bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)] rounded-lg text-xs flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0" />
                  <span>No registered vehicles found on file for this user. Enter vehicle details manually for this booking:</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                      Registration Plate:
                    </label>
                    <input
                      type="text"
                      {...register('vehiclePlate')}
                      placeholder="KA 01 AB 1234"
                      className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono uppercase text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {errors.vehiclePlate && (
                      <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.vehiclePlate.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                      Vehicle Name:
                    </label>
                    <input
                      type="text"
                      {...register('vehicleName')}
                      placeholder="e.g. Tata Nexon EV"
                      className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    />
                    {errors.vehicleName && (
                      <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.vehicleName.message}</p>
                    )}
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                      Vehicle Category:
                    </label>
                    <select
                      {...register('vehicleCategory')}
                      className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="4_wheeler">4-Wheeler Car</option>
                      <option value="2_wheeler">2-Wheeler Motorcycle</option>
                      <option value="ev_charging">EV Charging Bay</option>
                    </select>
                  </div>
                </div>
              </div>
            )}

            {/* B3. Not an existing user: Manual vehicle entry fields */}
            {watchDriverType === 'new' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                    Registration Plate:
                  </label>
                  <input
                    type="text"
                    {...register('vehiclePlate')}
                    placeholder="e.g. KA 01 AB 1234"
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono uppercase text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {errors.vehiclePlate && (
                    <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.vehiclePlate.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                    Vehicle Name:
                  </label>
                  <input
                    type="text"
                    {...register('vehicleName')}
                    placeholder="e.g. Maruti Swift"
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  />
                  {errors.vehicleName && (
                    <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.vehicleName.message}</p>
                  )}
                </div>
                <div>
                  <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                    Vehicle Category:
                  </label>
                  <select
                    {...register('vehicleCategory')}
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                  >
                    <option value="4_wheeler">4-Wheeler Car</option>
                    <option value="2_wheeler">2-Wheeler Motorcycle</option>
                    <option value="ev_charging">EV Charging Bay</option>
                  </select>
                </div>
              </div>
            )}

            {/* Incomplete prompt for existing user */}
            {watchDriverType === 'existing' && !selectedUser && (
              <p className="text-[11px] text-[var(--text-subtle)] italic">
                Please search and select a driver above to view and choose registered vehicles.
              </p>
            )}
          </div>

          {/* =========================================================================
              C. PARKING FACILITY, DATE, START TIME, DURATION (HOURS)
             ========================================================================= */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                C
              </span>
              Facility & Time Window
            </span>

            {/* Facility Dropdown */}
            <div>
              <label className="text-xs font-semibold text-[var(--text)] block mb-1.5">
                Parking Facility:
              </label>
              <select
                {...register('facilityId')}
                className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
              >
                {spots.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.city} - {s.area}) · {formatINR(s.hourlyRate)}/hr
                  </option>
                ))}
              </select>
              {errors.facilityId && (
                <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.facilityId.message}</p>
              )}
            </div>

            {/* Date, Start Time, and Duration */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                  Booking Date:
                </label>
                <input
                  type="date"
                  min={todayStr}
                  {...register('bookingDate')}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                />
                {errors.bookingDate && (
                  <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.bookingDate.message}</p>
                )}
              </div>
              <div>
                <label className="text-xs font-semibold text-[var(--text)] block mb-1">
                  Start Time (IST):
                </label>
                <input
                  type="time"
                  step="1800"
                  {...register('startTime')}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                />
                {errors.startTime && (
                  <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.startTime.message}</p>
                )}
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-[var(--text)]">
                    Duration:
                  </label>
                  <span className="text-[11px] text-[var(--text-subtle)] font-mono">
                    Ends {watchStartTime ? (toMinutes(watchStartTime) + watchDurationMinutes >= 1440 ? '23:59' : addMinutesToTime(watchStartTime, watchDurationMinutes)) : '--:--'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setValue('durationMinutes', Math.max(STEP_DURATION, watchDurationMinutes - STEP_DURATION))}
                    disabled={watchDurationMinutes <= STEP_DURATION}
                    className="w-10 h-11 rounded-lg bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    -
                  </button>
                  <div className="flex-1 h-11 px-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-center font-mono text-xs font-semibold flex items-center justify-center">
                    {Math.floor(watchDurationMinutes / 60) > 0 ? `${Math.floor(watchDurationMinutes / 60)}h` : ''}
                    {watchDurationMinutes % 60 > 0 ? ` ${watchDurationMinutes % 60}m` : ''}
                    {watchDurationMinutes % 60 === 0 && Math.floor(watchDurationMinutes / 60) === 0 ? '0m' : ''} ({watchDurationMinutes}m)
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const next = watchDurationMinutes + STEP_DURATION;
                      const clamped = clampDurationToStart(toMinutes(watchStartTime), next);
                      setValue('durationMinutes', clamped);
                    }}
                    disabled={toMinutes(watchStartTime) + watchDurationMinutes >= 1440}
                    className="w-10 h-11 rounded-lg bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            {isTimeInPast && (
              <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-xs text-rose-500 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Cannot schedule a booking in the past. Please choose a future time for {selectedSpot.city} ({facilityTimezone}).</span>
              </div>
            )}
          </div>

          {/* =========================================================================
              D. PARKING SLOT (Available Slots Only)
             ========================================================================= */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                  D
                </span>
                Parking Slot Allocation
              </span>

              {/* Slot availability indicator */}
              {isPrerequisitesComplete && !isLoadingSlots && (
                <span className="text-[11px] font-mono font-medium text-[var(--text-muted)]">
                  {availableSlots.length} available bay{availableSlots.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            <div>
              <label className="text-xs font-semibold text-[var(--text)] block mb-1.5">
                Available Parking Bay:
              </label>

              {!isPrerequisitesComplete ? (
                <div className="p-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-[11px] text-[var(--text-subtle)] flex items-center gap-2">
                  <Info className="w-4 h-4 shrink-0 text-[var(--text-muted)]" />
                  <span>Complete Driver, Vehicle, and Time Window details above to view real-time available bays.</span>
                </div>
              ) : isLoadingSlots ? (
                <div className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" />
                  <span>Checking real-time slot occupancy across facilities...</span>
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>No slots available for this time. Try a different time or facility.</span>
                </div>
              ) : (
                <select
                  value={watchSlotId || ''}
                  onChange={(e) => setValue('slotId', e.target.value)}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono font-semibold text-[var(--text)] focus:outline-none focus:border-[var(--accent)]"
                >
                  {availableSlots.map((slot) => (
                    <option key={slot.slotId} value={slot.slotId}>
                      Bay Slot {slot.code} — {slot.category === '4_wheeler' ? '4-Wheeler' : slot.category === '2_wheeler' ? '2-Wheeler' : 'EV Dedicated Charger'} (Available)
                    </option>
                  ))}
                </select>
              )}

              {errors.slotId && (
                <p className="text-[11px] text-[var(--status-danger)] mt-1">{errors.slotId.message}</p>
              )}
            </div>
          </div>

          {/* =========================================================================
              E. TARIFF & ESTIMATED CHARGES
             ========================================================================= */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                E
              </span>
              Tariff & Estimated Charges
            </span>

            {/* Financial Breakdown Preview */}
            <div className="p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg space-y-2">
              <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                <span>
                  Base Tariff ({(watchDurationMinutes / 60).toFixed(1)} hrs @ {formatINR(selectedSpot.hourlyRate)}/hr)
                </span>
                <span className="font-mono tabular-nums text-[var(--text)] font-medium">
                  {formatINR(financials.baseAmount)}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                <span>Platform Commission ({selectedSpot.commissionPercent || 15}%)</span>
                <span className="font-mono tabular-nums text-[var(--text-subtle)]">
                  {formatINR(financials.platformFee)}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                <span>GST ({pricingSettings.gstPercent || 18}%) on Convenience</span>
                <span className="font-mono tabular-nums text-[var(--text-subtle)]">
                  {formatINR(financials.taxAmount)}
                </span>
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center">
                <div>
                  <span className="text-xs font-bold text-[var(--text)] block">Calculated Total</span>
                  <span className="text-[10px] text-[var(--text-subtle)]">Inclusive of GST</span>
                </div>
                <span className="text-base font-bold font-mono text-[var(--text)] tabular-nums">
                  {formatINR(financials.totalAmount)}
                </span>
              </div>
            </div>
          </div>

          {/* Modal Action Buttons */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] px-4 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !watchSlotId || availableSlots.length === 0 || isTimeInPast}
              className="min-h-[44px] px-6 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer touch-manipulation shadow-xs flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Processing...</span>
                </>
              ) : (
                <span>Create booking</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
