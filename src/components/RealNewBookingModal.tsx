import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  CalendarPlus,
  X,
  Search,
  Car,
  Bike,
  AlertCircle,
  CheckCircle2,
  Loader2,
  UserCheck,
  Info,
  Building2,
  CreditCard,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import {
  AdminDirectoryUser,
  AdminBookingSpaceOption,
  AdminBookingUserVehicleOption,
  AdminBookingAvailableSlotOption,
  AdminBookingPricePreview,
} from '../types';
import { bookingsService } from '../services/bookingsService';
import { useInfiniteBookingSpaces } from '../hooks/useAdminBookings';
import {
  MIN_DURATION,
  STEP_DURATION,
  DEFAULT_DURATION_MINUTES,
  END_OF_DAY_MINUTES,
  LATEST_VALID_START,
  DEFAULT_TIMEZONE,
} from '../constants/bookingConstants';
import {
  toMinutes,
  addMinutesToTime,
  getAppToday,
  getCurrentTime,
  validatePastTime,
  clampDurationToStart,
  formatTimeForDB,
} from '../lib/bookingHelpers';
import { openRazorpayCheckout } from '../lib/razorpayCheckout';
import {
  extractBookingErrorCode,
  formatCreateBookingErrorMessage,
  maskMobileNumber,
} from '../utils/bookings';
import { formatINR } from '../utils/revenue';

export interface RealNewBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onBookingConfirmed?: (bookingId: string) => void;
}

type PaymentFlowStep = 'idle' | 'creating' | 'opening_payment' | 'confirming';

const STEP_LABELS: { key: Exclude<PaymentFlowStep, 'idle'>; label: string }[] = [
  { key: 'creating', label: 'Creating booking' },
  { key: 'opening_payment', label: 'Opening payment' },
  { key: 'confirming', label: 'Confirming payment' },
];

function computeSmartDefaultStartTime(nowTime: string): string {
  const nowMins = toMinutes(nowTime);
  const nextStep = Math.ceil((nowMins + 1) / STEP_DURATION) * STEP_DURATION;
  const clamped = Math.min(LATEST_VALID_START, Math.max(0, nextStep));
  const hh = String(Math.floor(clamped / 60)).padStart(2, '0');
  const mm = String(clamped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export const RealNewBookingModal: React.FC<RealNewBookingModalProps> = ({
  isOpen,
  onClose,
  onBookingConfirmed,
}) => {
  const queryClient = useQueryClient();

  // A. Driver state (Existing ParkMitra users only)
  const [userSearch, setUserSearch] = useState('');
  const [userResults, setUserResults] = useState<AdminDirectoryUser[]>([]);
  const [isSearchingUsers, setIsSearchingUsers] = useState(false);
  const [userSearchError, setUserSearchError] = useState<string | null>(null);
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<AdminDirectoryUser | null>(null);
  const userSearchContainerRef = useRef<HTMLDivElement>(null);

  // B. Facility state
  const [spaceSearch, setSpaceSearch] = useState('');
  const [debouncedSpaceSearch, setDebouncedSpaceSearch] = useState('');
  const [isSpaceDropdownOpen, setIsSpaceDropdownOpen] = useState(false);
  const [selectedSpace, setSelectedSpace] = useState<AdminBookingSpaceOption | null>(null);
  const spaceSearchContainerRef = useRef<HTMLDivElement>(null);

  // C. Date, start time, duration, full day (in selected space's timezone)
  const spaceTimezone = selectedSpace?.timezone || DEFAULT_TIMEZONE;
  const todayInSpaceTz = useMemo(() => getAppToday(spaceTimezone), [spaceTimezone]);
  const currentTimeInSpaceTz = useMemo(
    () => getCurrentTime(spaceTimezone),
    // Re-evaluate when modal opens or facility/date changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [spaceTimezone, isOpen, selectedSpace?.id]
  );

  const [bookingDate, setBookingDate] = useState<string>(() => getAppToday(DEFAULT_TIMEZONE));
  const [startTime, setStartTime] = useState<string>('09:00');
  const [durationMinutes, setDurationMinutes] = useState<number>(DEFAULT_DURATION_MINUTES);
  const [isFullDay, setIsFullDay] = useState<boolean>(false);

  // D. Vehicle state
  const [vehicles, setVehicles] = useState<AdminBookingUserVehicleOption[]>([]);
  const [isLoadingVehicles, setIsLoadingVehicles] = useState(false);
  const [vehiclesError, setVehiclesError] = useState<string | null>(null);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('');
  const [vehiclesNonce, setVehiclesNonce] = useState(0);

  // E. Slot state
  const [availableSlots, setAvailableSlots] = useState<AdminBookingAvailableSlotOption[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = useState(false);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [slotsNonce, setSlotsNonce] = useState(0);

  // F. Price preview state
  const [pricePreview, setPricePreview] = useState<AdminBookingPricePreview | null>(null);
  const [isLoadingPrice, setIsLoadingPrice] = useState(false);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [priceNonce, setPriceNonce] = useState(0);

  // G. Payment / submit state
  const [flowStep, setFlowStep] = useState<PaymentFlowStep>('idle');
  const [isTestPaymentMode, setIsTestPaymentMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [blockingConfirmNotice, setBlockingConfirmNotice] = useState<string | null>(null);

  const isBusy = flowStep !== 'idle';

  // Reset form when modal opens
  useEffect(() => {
    if (!isOpen) return;
    const today = getAppToday(DEFAULT_TIMEZONE);
    const nowTime = getCurrentTime(DEFAULT_TIMEZONE);
    setUserSearch('');
    setUserResults([]);
    setUserSearchError(null);
    setIsUserDropdownOpen(false);
    setSelectedUser(null);

    setSpaceSearch('');
    setDebouncedSpaceSearch('');
    setIsSpaceDropdownOpen(false);
    setSelectedSpace(null);

    setBookingDate(today);
    setStartTime(computeSmartDefaultStartTime(nowTime));
    setDurationMinutes(DEFAULT_DURATION_MINUTES);
    setIsFullDay(false);

    setVehicles([]);
    setVehiclesError(null);
    setSelectedVehicleId('');

    setAvailableSlots([]);
    setSlotsError(null);
    setSelectedSlotId('');

    setPricePreview(null);
    setPriceError(null);

    setFlowStep('idle');
    setIsTestPaymentMode(false);
    setFormError(null);
    setBlockingConfirmNotice(null);
  }, [isOpen]);

  // Close dropdowns on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (
        userSearchContainerRef.current &&
        !userSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsUserDropdownOpen(false);
      }
      if (
        spaceSearchContainerRef.current &&
        !spaceSearchContainerRef.current.contains(e.target as Node)
      ) {
        setIsSpaceDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Close modal on Escape when not busy
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isBusy, onClose]);

  // A. Debounced Active User Search (min 3 characters, 300ms debounce)
  useEffect(() => {
    if (!isOpen || selectedUser) {
      setUserResults([]);
      setIsSearchingUsers(false);
      setUserSearchError(null);
      return;
    }

    const trimmed = userSearch.trim();
    if (trimmed.length < 3) {
      setUserResults([]);
      setIsSearchingUsers(false);
      setUserSearchError(null);
      return;
    }

    const controller = new AbortController();
    setIsSearchingUsers(true);
    setUserSearchError(null);

    const timer = setTimeout(async () => {
      try {
        const list = await bookingsService.searchBookingUsers(trimmed, controller.signal);
        if (!controller.signal.aborted) {
          setUserResults(list);
          setIsUserDropdownOpen(true);
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setUserResults([]);
          setUserSearchError(err?.response?.data?.message || 'Unable to search users right now.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearchingUsers(false);
        }
      }
    }, 300);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isOpen, userSearch, selectedUser]);

  // B. Debounced Facility Search via useInfiniteQuery (GET /admin/bookings/available-spaces?search=&page=)
  useEffect(() => {
    if (!isOpen || selectedSpace) return;
    const trimmed = spaceSearch.trim();
    if (!trimmed) {
      setDebouncedSpaceSearch('');
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedSpaceSearch(trimmed);
    }, 300);

    return () => clearTimeout(timer);
  }, [isOpen, spaceSearch, selectedSpace]);

  const {
    data: spacesData,
    isLoading: isLoadingSpaces,
    isFetching: isFetchingSpaces,
    isFetchingNextPage: isFetchingMoreSpaces,
    hasNextPage: hasMoreSpaces,
    fetchNextPage: fetchMoreSpaces,
    error: spacesQueryError,
    refetch: refetchSpaces,
  } = useInfiniteBookingSpaces(debouncedSpaceSearch, isOpen && !selectedSpace);

  const spaces = useMemo(
    () => spacesData?.pages.flatMap((p) => p.data || []) || [],
    [spacesData]
  );
  const totalSpaces = spacesData?.pages[0]?.total ?? spaces.length;
  const spacesError = spacesQueryError
    ? ((spacesQueryError as any)?.response?.data?.message ||
        (spacesQueryError as Error).message ||
        'Failed to load parking facilities.')
    : null;

  // When facility changes, sync bookingDate min to space timezone if needed & adjust start time
  const handleSelectSpace = (space: AdminBookingSpaceOption) => {
    const tz = space.timezone || DEFAULT_TIMEZONE;
    const tzToday = getAppToday(tz);
    const tzNow = getCurrentTime(tz);

    setSelectedSpace(space);
    setSpaceSearch('');
    setDebouncedSpaceSearch('');
    setIsSpaceDropdownOpen(false);
    setSelectedSlotId('');
    setFormError(null);

    if (!bookingDate || bookingDate < tzToday) {
      setBookingDate(tzToday);
      setStartTime(computeSmartDefaultStartTime(tzNow));
    } else if (bookingDate === tzToday && validatePastTime(bookingDate, startTime, tz)) {
      setStartTime(computeSmartDefaultStartTime(tzNow));
    }
  };

  // Clamp duration in normal mode when startTime changes
  useEffect(() => {
    if (isFullDay) return;
    const startMins = toMinutes(startTime);
    const clamped = clampDurationToStart(startMins, durationMinutes);
    if (clamped !== durationMinutes) {
      setDurationMinutes(clamped >= MIN_DURATION ? clamped : MIN_DURATION);
    }
  }, [startTime, durationMinutes, isFullDay]);

  // Clear slot selection whenever facility, date, time, duration, full day, or vehicle changes
  useEffect(() => {
    setSelectedSlotId('');
  }, [
    selectedSpace?.id,
    bookingDate,
    startTime,
    durationMinutes,
    isFullDay,
    selectedVehicleId,
  ]);

  // C. Compute effective API start/end times and validation in the space's timezone
  const timeValidation = useMemo(() => {
    if (!bookingDate) {
      return {
        isValid: false,
        isClosedToday: false,
        error: 'Please select a booking date.',
        startTimeDB: '',
        endTimeDB: '',
        displayStart: '',
        displayEnd: '',
      };
    }

    const tz = spaceTimezone;
    const tzToday = getAppToday(tz);
    const tzNow = getCurrentTime(tz);
    const tzNowMinutes = toMinutes(tzNow);
    const isToday = bookingDate === tzToday;

    if (bookingDate < tzToday) {
      return {
        isValid: false,
        isClosedToday: false,
        error: `Cannot select a past date (${tz}).`,
        startTimeDB: '',
        endTimeDB: '',
        displayStart: '',
        displayEnd: '',
      };
    }

    if (isToday && tzNowMinutes > LATEST_VALID_START) {
      return {
        isValid: false,
        isClosedToday: true,
        error: 'Booking is closed for today. Please select a future date.',
        startTimeDB: '',
        endTimeDB: '',
        displayStart: '',
        displayEnd: '',
      };
    }

    if (isFullDay) {
      const effectiveStart = isToday ? tzNow : '00:00';
      const effectiveEnd = '23:59';
      return {
        isValid: true,
        isClosedToday: false,
        error: null,
        startTimeDB: formatTimeForDB(effectiveStart),
        endTimeDB: formatTimeForDB(effectiveEnd),
        displayStart: effectiveStart,
        displayEnd: effectiveEnd,
      };
    }

    if (!startTime) {
      return {
        isValid: false,
        isClosedToday: false,
        error: 'Please select a start time.',
        startTimeDB: '',
        endTimeDB: '',
        displayStart: '',
        displayEnd: '',
      };
    }

    const startMins = toMinutes(startTime);
    if (isToday && validatePastTime(bookingDate, startTime.slice(0, 5), tz)) {
      return {
        isValid: false,
        isClosedToday: false,
        error: `Start time cannot be in the past (${tz}).`,
        startTimeDB: '',
        endTimeDB: '',
        displayStart: startTime.slice(0, 5),
        displayEnd: '',
      };
    }

    if (startMins > LATEST_VALID_START) {
      return {
        isValid: false,
        isClosedToday: false,
        error: 'Start time must be 23:29 or earlier so the booking lasts at least 30 minutes.',
        startTimeDB: '',
        endTimeDB: '',
        displayStart: startTime.slice(0, 5),
        displayEnd: '',
      };
    }

    const clampedDuration = clampDurationToStart(startMins, durationMinutes);
    if (clampedDuration < MIN_DURATION || startMins + clampedDuration > END_OF_DAY_MINUTES) {
      return {
        isValid: false,
        isClosedToday: false,
        error: 'Duration must be at least 30 minutes and end by 23:59.',
        startTimeDB: '',
        endTimeDB: '',
        displayStart: startTime.slice(0, 5),
        displayEnd: '',
      };
    }

    const endHHMM = addMinutesToTime(startTime.slice(0, 5), clampedDuration);
    return {
      isValid: true,
      isClosedToday: false,
      error: null,
      startTimeDB: formatTimeForDB(startTime),
      endTimeDB: formatTimeForDB(endHHMM),
      displayStart: startTime.slice(0, 5),
      displayEnd: endHHMM,
    };
  }, [bookingDate, startTime, durationMinutes, isFullDay, spaceTimezone]);

  // D. Fetch user vehicles (passes spaceId, date, startTime, endTime once facility, date, time are valid)
  useEffect(() => {
    if (!isOpen || !selectedUser) {
      setVehicles([]);
      setVehiclesError(null);
      setSelectedVehicleId('');
      return;
    }

    const controller = new AbortController();
    setIsLoadingVehicles(true);
    setVehiclesError(null);

    const hasWindow = Boolean(selectedSpace && timeValidation.isValid);
    const opts = hasWindow
      ? {
          spaceId: selectedSpace!.id,
          date: bookingDate,
          startTime: timeValidation.startTimeDB,
          endTime: timeValidation.endTimeDB,
        }
      : undefined;

    bookingsService
      .getBookingUserVehicles(selectedUser.id, opts, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setVehicles(list);
      })
      .catch((err: any) => {
        if (controller.signal.aborted) return;
        setVehicles([]);
        setVehiclesError(err?.response?.data?.message || 'Failed to load user vehicles.');
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingVehicles(false);
        }
      });

    return () => controller.abort();
  }, [
    isOpen,
    selectedUser?.id,
    selectedSpace?.id,
    bookingDate,
    timeValidation.isValid,
    timeValidation.startTimeDB,
    timeValidation.endTimeDB,
    vehiclesNonce,
  ]);

  // Compatible vehicles filtered by space's supported vehicleTypes
  const compatibleVehicles = useMemo(() => {
    if (!selectedSpace) return vehicles;
    const allowed = new Set(selectedSpace.vehicleTypes);
    return vehicles.filter((v) => allowed.has(v.vehicleType));
  }, [vehicles, selectedSpace]);

  // Keep selectedVehicleId valid when compatibleVehicles changes
  useEffect(() => {
    if (!selectedVehicleId) return;
    const match = compatibleVehicles.find((v) => v.id === selectedVehicleId);
    if (!match || match.isBooked) {
      setSelectedVehicleId('');
    }
  }, [compatibleVehicles, selectedVehicleId]);

  const selectedVehicle = useMemo(
    () => compatibleVehicles.find((v) => v.id === selectedVehicleId && !v.isBooked) || null,
    [compatibleVehicles, selectedVehicleId]
  );

  const isSectionAToDValid = Boolean(
    selectedUser && selectedSpace && timeValidation.isValid && selectedVehicle
  );

  // E. Fetch available slots when A-D are valid
  useEffect(() => {
    if (!isOpen || !isSectionAToDValid || !selectedSpace || !selectedVehicle) {
      setAvailableSlots([]);
      setSlotsError(null);
      setIsLoadingSlots(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingSlots(true);
    setSlotsError(null);

    const timer = setTimeout(async () => {
      try {
        const list = await bookingsService.getBookingAvailableSlots(
          selectedSpace.id,
          {
            date: bookingDate,
            startTime: timeValidation.startTimeDB,
            endTime: timeValidation.endTimeDB,
            vehicleType: selectedVehicle.vehicleType,
          },
          controller.signal
        );
        if (!controller.signal.aborted) {
          setAvailableSlots(list);
          // Clear stale slot if no longer present
          setSelectedSlotId((prev) => (list.some((s) => s.id === prev) ? prev : ''));
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setAvailableSlots([]);
          setSlotsError(err?.response?.data?.message || 'Failed to load available parking slots.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingSlots(false);
        }
      }
    }, 200);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    isOpen,
    isSectionAToDValid,
    selectedSpace?.id,
    selectedVehicle?.id,
    selectedVehicle?.vehicleType,
    bookingDate,
    timeValidation.startTimeDB,
    timeValidation.endTimeDB,
    slotsNonce,
  ]);

  // F. Price preview (debounced 400ms)
  useEffect(() => {
    if (!isOpen || !selectedSpace || !timeValidation.isValid) {
      setPricePreview(null);
      setPriceError(null);
      setIsLoadingPrice(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingPrice(true);
    setPriceError(null);

    const timer = setTimeout(async () => {
      try {
        const preview = await bookingsService.getBookingPricePreview(
          {
            spaceId: selectedSpace.id,
            date: bookingDate,
            startTime: timeValidation.startTimeDB,
            endTime: timeValidation.endTimeDB,
            isFullDay,
          },
          controller.signal
        );
        if (!controller.signal.aborted) {
          setPricePreview(preview);
        }
      } catch (err: any) {
        if (!controller.signal.aborted) {
          setPricePreview(null);
          setPriceError(err?.response?.data?.message || 'Unable to calculate price preview.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingPrice(false);
        }
      }
    }, 400);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [
    isOpen,
    selectedSpace?.id,
    bookingDate,
    timeValidation.isValid,
    timeValidation.startTimeDB,
    timeValidation.endTimeDB,
    isFullDay,
    priceNonce,
  ]);

  const handleStepDuration = (direction: 'down' | 'up') => {
    if (isFullDay || isBusy) return;
    const startMins = toMinutes(startTime);
    if (direction === 'down') {
      const snappedDown =
        durationMinutes % STEP_DURATION !== 0
          ? Math.floor(durationMinutes / STEP_DURATION) * STEP_DURATION
          : durationMinutes - STEP_DURATION;
      setDurationMinutes(Math.max(MIN_DURATION, snappedDown));
    } else {
      const next = durationMinutes + STEP_DURATION;
      const clamped = clampDurationToStart(startMins, next);
      if (clamped >= MIN_DURATION) {
        setDurationMinutes(clamped);
      }
    }
  };

  const canSubmit = Boolean(
    !isBusy &&
      !blockingConfirmNotice &&
      selectedUser &&
      selectedSpace &&
      timeValidation.isValid &&
      selectedVehicle &&
      selectedSlotId &&
      availableSlots.some((s) => s.id === selectedSlotId) &&
      pricePreview &&
      !isLoadingPrice &&
      !priceError &&
      !isLoadingSlots &&
      !isLoadingVehicles
  );

  // G. Pay & book workflow
  const handlePayAndBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit || !selectedUser || !selectedSpace || !selectedVehicle || !pricePreview) {
      return;
    }

    setFormError(null);
    setBlockingConfirmNotice(null);
    setFlowStep('creating');

    let createdBookingId: string | null = null;

    try {
      // 1. Create booking
      const createRes = await bookingsService.createAdminBooking({
        userId: selectedUser.id,
        spaceId: selectedSpace.id,
        bookingDate,
        startTime: timeValidation.startTimeDB,
        endTime: timeValidation.endTimeDB,
        isFullDay,
        vehicleId: selectedVehicle.id,
        slotId: selectedSlotId,
      });

      createdBookingId = createRes.bookingId;

      // 2. Create Razorpay order
      setFlowStep('opening_payment');
      let orderRes;
      try {
        orderRes = await bookingsService.createRazorpayOrder(createRes.paymentId);
      } catch (orderErr: any) {
        try {
          await bookingsService.markRazorpayPaymentAbandoned(createRes.bookingId);
        } catch {
          // Ignore cleanup errors
        }
        setFlowStep('idle');
        setFormError(
          orderErr?.response?.data?.message ||
            'Failed to initialize payment order. No booking was confirmed.'
        );
        return;
      }

      if (orderRes.keyId && orderRes.keyId.startsWith('rzp_test_')) {
        setIsTestPaymentMode(true);
      } else {
        setIsTestPaymentMode(false);
      }

      // 3. Open Razorpay Checkout (exactly one of onSuccess, onFailure, onDismiss runs)
      try {
        await openRazorpayCheckout({
          order: {
            orderId: orderRes.orderId,
            keyId: orderRes.keyId,
            amountInPaise: orderRes.amountInPaise,
          },
          description: `Parking at ${selectedSpace.title} (${bookingDate})`,
          prefill: {
            name: selectedUser.name,
            email: selectedUser.email,
            contact: selectedUser.mobile,
          },
          onSuccess: async (rzpResponse) => {
            setFlowStep('confirming');
            try {
              const verifyRes = await bookingsService.verifyRazorpayPayment({
                bookingId: createRes.bookingId,
                razorpayOrderId: rzpResponse.razorpay_order_id,
                razorpayPaymentId: rzpResponse.razorpay_payment_id,
                razorpaySignature: rzpResponse.razorpay_signature,
              });

              if (verifyRes.success) {
                setFlowStep('idle');
                await queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
                if (onBookingConfirmed) {
                  onBookingConfirmed(createRes.bookingId);
                } else {
                  onClose();
                }
                return;
              }

              const errCode = verifyRes.errorCode || '';
              if (errCode === 'VEHICLE_CONFLICT' || errCode === 'SLOT_CONFLICT') {
                setFlowStep('idle');
                setFormError('This slot was just booked by someone else. The payment will be refunded.');
                setSelectedSlotId('');
                setSelectedVehicleId('');
                setVehiclesNonce((n) => n + 1);
                setSlotsNonce((n) => n + 1);
                return;
              }

              setFlowStep('idle');
              setFormError(verifyRes.message || 'Payment verification failed.');
            } catch (verifyErr: any) {
              const code = extractBookingErrorCode(verifyErr);
              const status = verifyErr?.response?.status ?? verifyErr?.status;
              setFlowStep('idle');

              if (code === 'VEHICLE_CONFLICT' || code === 'SLOT_CONFLICT' || status === 409) {
                setFormError('This slot was just booked by someone else. The payment will be refunded.');
                setSelectedSlotId('');
                setSelectedVehicleId('');
                setVehiclesNonce((n) => n + 1);
                setSlotsNonce((n) => n + 1);
              } else {
                setBlockingConfirmNotice(
                  `Payment was received but confirmation failed. Do NOT create the booking again. Check the booking list in a minute; reference: ${createRes.bookingId}.`
                );
              }
            }
          },
          onFailure: async () => {
            try {
              await bookingsService.markRazorpayPaymentFailed(createRes.bookingId);
            } catch {
              // Ignore cleanup errors
            }
            setFlowStep('idle');
            setFormError('Payment failed. No booking was created.');
          },
          onDismiss: async () => {
            try {
              await bookingsService.markRazorpayPaymentAbandoned(createRes.bookingId);
            } catch {
              // Ignore cleanup errors
            }
            setFlowStep('idle');
            setFormError('Payment cancelled. No booking was created.');
          },
        });
      } catch (scriptErr: any) {
        // Script failed to load ("The payment window could not be loaded")
        if (createdBookingId) {
          try {
            await bookingsService.markRazorpayPaymentAbandoned(createdBookingId);
          } catch {
            // Ignore cleanup errors
          }
        }
        setFlowStep('idle');
        setFormError(scriptErr?.message || 'The payment window could not be loaded');
      }
    } catch (createErr: any) {
      const code = extractBookingErrorCode(createErr);
      setFlowStep('idle');
      setFormError(formatCreateBookingErrorMessage(createErr));

      if (code === 'SLOT_CONFLICT' || code === 'VEHICLE_CONFLICT') {
        setSelectedSlotId('');
        setSelectedVehicleId('');
        setVehiclesNonce((n) => n + 1);
        setSlotsNonce((n) => n + 1);
      }
    }
  };

  if (!isOpen) return null;

  const maxAllowedDuration = Math.max(0, END_OF_DAY_MINUTES - toMinutes(startTime));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="real-new-booking-title"
        className="bg-[var(--surface)] border border-[var(--border)] rounded-t-2xl sm:rounded-xl shadow-2xl max-w-xl w-full max-h-[96dvh] sm:max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom sm:slide-in-from-bottom-0 sm:fade-in-50 duration-200"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between shrink-0 bg-[var(--surface)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[var(--accent-subtle)] border border-[var(--border)] text-[var(--accent-text)] flex items-center justify-center shrink-0">
              <CalendarPlus className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 id="real-new-booking-title" className="text-sm font-bold text-[var(--text)]">
                  New Booking
                </h3>
                {isTestPaymentMode && (
                  <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--status-warning-bg)] text-[var(--status-warning)] border border-[var(--status-warning-border)]">
                    Test payment mode
                  </span>
                )}
              </div>
              <p className="text-[11px] text-[var(--text-muted)]">
                Reserve parking bays for registered ParkMitra drivers
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text)] rounded-lg hover:bg-[var(--surface-2)] transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Step Indicator while creating/paying/confirming */}
        {isBusy && (
          <div
            role="status"
            aria-live="polite"
            className="px-5 py-3 bg-[var(--surface-2)] border-b border-[var(--border)] shrink-0"
          >
            <div className="flex items-center justify-between gap-2 text-[11px]">
              {STEP_LABELS.map((step, index) => {
                const activeIdx = STEP_LABELS.findIndex((s) => s.key === flowStep);
                const isDone = index < activeIdx;
                const isCurrent = index === activeIdx;
                return (
                  <div
                    key={step.key}
                    className={`flex items-center gap-1.5 min-w-0 ${
                      isCurrent
                        ? 'text-[var(--text)] font-semibold'
                        : isDone
                        ? 'text-[var(--status-success)] font-medium'
                        : 'text-[var(--text-subtle)]'
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    ) : isCurrent ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-text)] shrink-0" aria-hidden="true" />
                    ) : (
                      <span className="w-4 h-4 rounded-full border border-[var(--border-strong)] inline-flex items-center justify-center text-[10px] font-mono shrink-0">
                        {index + 1}
                      </span>
                    )}
                    <span className="truncate">{step.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Blocking Verification Notice (5xx / network error after payment) */}
        {blockingConfirmNotice && (
          <div
            role="alert"
            className="p-3.5 bg-[var(--status-warning-bg)] border-b border-[var(--status-warning-border)] text-[var(--status-warning)] text-xs font-medium flex items-start gap-2.5"
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{blockingConfirmNotice}</span>
          </div>
        )}

        {/* Global Error Banner */}
        {formError && (
          <div
            role="alert"
            className="p-3 bg-[var(--status-danger-bg)] border-b border-[var(--status-danger-border)] text-[var(--status-danger)] text-xs font-medium flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        {/* Form Body */}
        <form onSubmit={handlePayAndBook} className="p-5 space-y-5 overflow-y-auto text-xs flex-1 overscroll-contain">
          {/* A. DRIVER */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
            <div className="flex flex-col gap-1 pb-2 border-b border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                  A
                </span>
                Existing ParkMitra User
              </span>
              <p className="text-[11px] text-[var(--text-muted)]">
                Bookings can currently be created for registered ParkMitra users only.
              </p>
            </div>

            {!selectedUser ? (
              <div className="relative" ref={userSearchContainerRef}>
                <label
                  htmlFor="real-booking-user-search"
                  className="text-xs font-semibold text-[var(--text)] block mb-1"
                >
                  Search User Directory:
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="real-booking-user-search"
                    type="text"
                    value={userSearch}
                    disabled={isBusy}
                    onChange={(e) => {
                      setUserSearch(e.target.value);
                      setIsUserDropdownOpen(true);
                    }}
                    onFocus={() => {
                      if (userSearch.trim().length >= 3) setIsUserDropdownOpen(true);
                    }}
                    placeholder="Search by name, phone, or email (min 3 characters)..."
                    className="w-full h-11 pl-9 pr-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                  />
                  {isSearchingUsers && (
                    <Loader2
                      className="w-4 h-4 text-[var(--accent-text)] animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {userSearch.trim().length < 3 && (
                  <p className="text-[11px] text-[var(--text-subtle)] mt-1.5 flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Type at least 3 characters to search active users.</span>
                  </p>
                )}

                {userSearchError && (
                  <p className="text-[11px] text-[var(--status-danger)] mt-1.5">{userSearchError}</p>
                )}

                {isUserDropdownOpen && userSearch.trim().length >= 3 && !userSearchError && (
                  <div className="absolute left-0 right-0 mt-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl max-h-56 overflow-y-auto z-40 divide-y divide-[var(--border)]">
                    {isSearchingUsers ? (
                      <div className="p-4 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                        <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                        <span>Searching ParkMitra accounts...</span>
                      </div>
                    ) : userResults.length === 0 ? (
                      <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                        No active users found matching &ldquo;{userSearch.trim()}&rdquo;.
                      </div>
                    ) : (
                      userResults.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setSelectedUser(u);
                            setUserSearch('');
                            setIsUserDropdownOpen(false);
                            setSelectedVehicleId('');
                            setSelectedSlotId('');
                            setFormError(null);
                          }}
                          className="w-full p-3 text-left hover:bg-[var(--surface-2)] transition-colors flex items-center justify-between gap-2 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-xs text-[var(--text)] truncate">
                              {u.name}
                            </div>
                            <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span className="font-mono">{maskMobileNumber(u.mobile)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">{u.email}</span>
                            </div>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[var(--accent-subtle)] text-[var(--accent-text)] flex items-center justify-center font-bold text-xs shrink-0">
                    <UserCheck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[var(--text)] truncate">
                      {selectedUser.name}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="font-mono">{maskMobileNumber(selectedUser.mobile)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{selectedUser.email}</span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setSelectedUser(null);
                    setVehicles([]);
                    setSelectedVehicleId('');
                    setSelectedSlotId('');
                  }}
                  className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* B. FACILITY */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                B
              </span>
              Parking Facility
            </span>

            {!selectedSpace ? (
              <div className="relative" ref={spaceSearchContainerRef}>
                <label
                  htmlFor="real-booking-space-search"
                  className="text-xs font-semibold text-[var(--text)] block mb-1"
                >
                  Select Parking Facility:
                </label>
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-[var(--text-subtle)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="real-booking-space-search"
                    type="text"
                    value={spaceSearch}
                    disabled={isBusy}
                    onChange={(e) => {
                      setSpaceSearch(e.target.value);
                      setIsSpaceDropdownOpen(true);
                    }}
                    onFocus={() => setIsSpaceDropdownOpen(true)}
                    placeholder="Search approved parking facilities by name or city..."
                    className="w-full h-11 pl-9 pr-9 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs text-[var(--text)] placeholder:text-[var(--text-subtle)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                  />
                  {(isLoadingSpaces || (isFetchingSpaces && !isFetchingMoreSpaces)) && (
                    <Loader2
                      className="w-4 h-4 text-[var(--accent-text)] animate-spin absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                  )}
                </div>

                {spacesError && (
                  <div className="mt-2 p-2.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] text-[11px] flex items-center justify-between gap-2">
                    <span>{spacesError}</span>
                    <button
                      type="button"
                      onClick={() => refetchSpaces()}
                      className="font-semibold underline cursor-pointer inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3 h-3" aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                )}

                {isSpaceDropdownOpen && !spacesError && (
                  <div className="absolute left-0 right-0 mt-1 bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-xl z-30 overflow-hidden">
                    <div className="max-h-60 overflow-y-auto divide-y divide-[var(--border)]">
                      {isLoadingSpaces ? (
                        <div className="p-4 text-center text-xs text-[var(--text-muted)] flex items-center justify-center gap-2">
                          <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                          <span>Loading parking facilities...</span>
                        </div>
                      ) : spaces.length === 0 ? (
                        <div className="p-4 text-center text-xs text-[var(--text-muted)]">
                          No facilities match your search
                        </div>
                      ) : (
                        <>
                          {spaces.map((sp) => (
                            <button
                              key={sp.id}
                              type="button"
                              onClick={() => handleSelectSpace(sp)}
                              className="w-full p-3 text-left hover:bg-[var(--surface-2)] transition-colors flex items-start justify-between gap-3 cursor-pointer"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold text-xs text-[var(--text)] truncate">
                                  {sp.title}
                                </div>
                                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                                  {sp.city} · {sp.address}
                                </div>
                                <div className="text-[10px] text-[var(--text-subtle)] mt-0.5 flex items-center gap-1.5">
                                  <span>{sp.timezone}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    Supports {sp.vehicleTypes.map((t) => (t === 'car' ? 'Car' : 'Bike')).join(' & ')}
                                  </span>
                                </div>
                              </div>
                              <div className="text-right shrink-0 font-mono">
                                <div className="font-bold text-xs text-[var(--text)]">
                                  {formatINR(sp.pricePerHour)}/hr
                                </div>
                                {sp.pricePerDay !== null && (
                                  <div className="text-[10px] text-[var(--text-subtle)]">
                                    {formatINR(sp.pricePerDay)}/day
                                  </div>
                                )}
                              </div>
                            </button>
                          ))}

                          {hasMoreSpaces && (
                            <div className="p-2 bg-[var(--surface)]">
                              <button
                                type="button"
                                disabled={isFetchingMoreSpaces}
                                onClick={() => fetchMoreSpaces()}
                                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-[var(--surface-2)] hover:bg-[var(--border)] border border-[var(--border)] text-xs font-semibold text-[var(--text)] transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
                              >
                                {isFetchingMoreSpaces ? (
                                  <>
                                    <Loader2 className="w-3.5 h-3.5 animate-spin text-[var(--accent-text)]" aria-hidden="true" />
                                    <span>Loading more...</span>
                                  </>
                                ) : (
                                  <span>Load more</span>
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                    {!isLoadingSpaces && spaces.length > 0 && (
                      <div className="px-3 py-1.5 border-t border-[var(--border)] bg-[var(--surface-2)] text-[11px] text-[var(--text-subtle)] font-medium">
                        Showing {spaces.length} of {totalSpaces} facilities
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="p-3 bg-[var(--surface)] border border-[var(--border-strong)] rounded-lg flex items-center justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[var(--surface-2)] text-[var(--text-muted)] flex items-center justify-center shrink-0 border border-[var(--border)]">
                    <Building2 className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-xs text-[var(--text)] truncate">
                      {selectedSpace.title}
                    </div>
                    <div className="text-[11px] text-[var(--text-muted)] truncate">
                      {selectedSpace.city} · {selectedSpace.address}
                    </div>
                    <div className="text-[10px] text-[var(--text-subtle)] font-mono mt-0.5">
                      {formatINR(selectedSpace.pricePerHour)}/hr
                      {selectedSpace.pricePerDay !== null
                        ? ` · ${formatINR(selectedSpace.pricePerDay)}/day`
                        : ''}{' '}
                      · TZ: {selectedSpace.timezone}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => {
                    setSelectedSpace(null);
                    setSelectedSlotId('');
                    setPricePreview(null);
                  }}
                  className="min-h-[36px] px-2.5 py-1 text-xs font-medium text-[var(--text-muted)] hover:text-[var(--text)] bg-[var(--surface-2)] hover:bg-[var(--border)] rounded-md transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  Change
                </button>
              </div>
            )}
          </div>

          {/* C. DATE, START TIME, DURATION & FULL DAY */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                  C
                </span>
                Date &amp; Time Window ({spaceTimezone})
              </span>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <span className="text-xs font-medium text-[var(--text)]">Full day</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={isFullDay}
                  aria-label="Full day booking"
                  disabled={isBusy}
                  onClick={() => setIsFullDay((prev) => !prev)}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                    isFullDay ? 'bg-[var(--accent)]' : 'bg-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isFullDay ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="real-booking-date"
                  className="text-xs font-semibold text-[var(--text)] block mb-1"
                >
                  Booking Date:
                </label>
                <input
                  id="real-booking-date"
                  type="date"
                  min={todayInSpaceTz}
                  value={bookingDate}
                  disabled={isBusy}
                  onChange={(e) => setBookingDate(e.target.value)}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="real-booking-start-time"
                  className="text-xs font-semibold text-[var(--text)] block mb-1"
                >
                  Start Time:
                </label>
                {isFullDay ? (
                  <div className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono text-[var(--text-muted)] flex items-center">
                    {timeValidation.displayStart || '--:--'}
                  </div>
                ) : (
                  <input
                    id="real-booking-start-time"
                    type="time"
                    value={startTime}
                    disabled={isBusy}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs font-mono text-[var(--text)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                  />
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-[var(--text)]">Duration:</span>
                  <span className="text-[11px] text-[var(--text-subtle)] font-mono">
                    Ends {timeValidation.displayEnd || '--:--'}
                  </span>
                </div>
                {isFullDay ? (
                  <div className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs font-mono font-semibold text-[var(--text)] flex items-center justify-center">
                    {bookingDate > todayInSpaceTz ? 'Full day (00:00–23:59)' : 'Rest of day (until 23:59)'}
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label="Decrease duration"
                      disabled={isBusy || durationMinutes <= MIN_DURATION}
                      onClick={() => handleStepDuration('down')}
                      className="w-10 h-11 rounded-lg bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      -
                    </button>
                    <div className="flex-1 h-11 px-2 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-center font-mono text-xs font-semibold flex items-center justify-center">
                      {Math.floor(durationMinutes / 60) > 0
                        ? `${Math.floor(durationMinutes / 60)}h`
                        : ''}
                      {durationMinutes % 60 > 0 ? ` ${durationMinutes % 60}m` : ''}
                      {durationMinutes === 0 ? '0m' : ''} ({durationMinutes}m)
                    </div>
                    <button
                      type="button"
                      aria-label="Increase duration"
                      disabled={isBusy || durationMinutes >= maxAllowedDuration}
                      onClick={() => handleStepDuration('up')}
                      className="w-10 h-11 rounded-lg bg-[var(--surface)] hover:bg-[var(--border)] border border-[var(--border)] text-sm font-bold flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            </div>

            {timeValidation.error && (
              <div
                role="alert"
                className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-xs text-[var(--status-danger)] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{timeValidation.error}</span>
              </div>
            )}
          </div>

          {/* D. VEHICLE */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                D
              </span>
              Vehicle Details
            </span>

            {!selectedUser ? (
              <p className="text-[11px] text-[var(--text-subtle)] italic">
                Please search and select a driver above to view registered vehicles.
              </p>
            ) : isLoadingVehicles ? (
              <div className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                <span>Loading user vehicles...</span>
              </div>
            ) : vehiclesError ? (
              <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] text-xs flex items-center justify-between gap-2">
                <span>{vehiclesError}</span>
                <button
                  type="button"
                  onClick={() => setVehiclesNonce((n) => n + 1)}
                  className="font-semibold underline cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Retry
                </button>
              </div>
            ) : compatibleVehicles.length === 0 ? (
              <div className="p-3 bg-[var(--status-warning-bg)] border border-[var(--status-warning-border)] text-[var(--status-warning)] rounded-lg text-xs flex items-center gap-2">
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>No compatible vehicles on file for this user</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <label
                  htmlFor="real-booking-vehicle"
                  className="text-xs font-semibold text-[var(--text)] block"
                >
                  Select Registered Vehicle:
                </label>
                <select
                  id="real-booking-vehicle"
                  value={selectedVehicleId}
                  disabled={isBusy}
                  onChange={(e) => setSelectedVehicleId(e.target.value)}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs font-medium text-[var(--text)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                >
                  <option value="">Choose a vehicle...</option>
                  {compatibleVehicles.map((v) => (
                    <option key={v.id} value={v.id} disabled={v.isBooked}>
                      {v.registrationNumber} — {v.brandModel} (
                      {v.vehicleType === 'car' ? 'Car' : 'Bike'})
                      {v.isBooked ? ' (Already booked in this time)' : ''}
                    </option>
                  ))}
                </select>

                {selectedVehicle && (
                  <div className="p-3 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="font-mono text-xs font-bold text-[var(--text)] bg-[var(--surface-2)] px-2 py-0.5 rounded border border-[var(--border-strong)] whitespace-nowrap">
                        {selectedVehicle.registrationNumber}
                      </span>
                      <span className="font-semibold text-xs text-[var(--text)] truncate">
                        {selectedVehicle.brandModel}
                      </span>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-[var(--surface-2)] border border-[var(--border)] text-[var(--text-muted)] shrink-0">
                      {selectedVehicle.vehicleType === 'bike' ? (
                        <Bike className="w-3.5 h-3.5 text-[var(--status-warning)]" aria-hidden="true" />
                      ) : (
                        <Car className="w-3.5 h-3.5 text-[var(--status-info)]" aria-hidden="true" />
                      )}
                      <span>{selectedVehicle.vehicleType === 'bike' ? 'Bike' : 'Car'}</span>
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* E. SLOT */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                  E
                </span>
                Parking Slot Allocation
              </span>

              {isSectionAToDValid && !isLoadingSlots && !slotsError && (
                <span className="text-[11px] font-mono font-medium text-[var(--text-muted)]">
                  {availableSlots.length} available slot{availableSlots.length === 1 ? '' : 's'}
                </span>
              )}
            </div>

            <div>
              <label
                htmlFor="real-booking-slot"
                className="text-xs font-semibold text-[var(--text)] block mb-1.5"
              >
                Available Parking Slot:
              </label>

              {!isSectionAToDValid ? (
                <select
                  id="real-booking-slot"
                  disabled
                  value=""
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-xs text-[var(--text-subtle)] opacity-60 cursor-not-allowed"
                >
                  <option value="">Complete driver, facility, time &amp; vehicle first</option>
                </select>
              ) : isLoadingSlots ? (
                <div className="h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                  <span>Checking available slots...</span>
                </div>
              ) : slotsError ? (
                <div className="p-2.5 rounded-lg bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] text-[var(--status-danger)] text-xs flex items-center justify-between gap-2">
                  <span>{slotsError}</span>
                  <button
                    type="button"
                    onClick={() => setSlotsNonce((n) => n + 1)}
                    className="font-semibold underline cursor-pointer inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    Retry
                  </button>
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>No slots available for this time. Try a different time or facility</span>
                </div>
              ) : (
                <select
                  id="real-booking-slot"
                  value={selectedSlotId}
                  disabled={isBusy}
                  onChange={(e) => setSelectedSlotId(e.target.value)}
                  className="w-full h-11 px-3 bg-[var(--surface)] border border-[var(--border)] rounded-lg text-base sm:text-xs font-mono font-semibold text-[var(--text)] focus:outline-none focus:border-[var(--accent)] disabled:opacity-60"
                >
                  <option value="">Select an available slot...</option>
                  {availableSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      Slot {slot.label} — {slot.vehicleType === 'car' ? 'Car' : 'Bike'}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* F. PRICE PREVIEW */}
          <div className="p-4 rounded-xl bg-[var(--surface-2)] border border-[var(--border)] space-y-3">
            <span className="text-xs font-bold text-[var(--text)] flex items-center gap-1.5 pb-2 border-b border-[var(--border)]">
              <span className="w-5 h-5 rounded-full bg-[var(--surface)] text-[var(--text)] text-[10px] font-mono font-bold flex items-center justify-center border border-[var(--border-strong)]">
                F
              </span>
              Price Breakdown
            </span>

            {!selectedSpace || !timeValidation.isValid ? (
              <p className="text-[11px] text-[var(--text-subtle)]">
                Select a facility and valid time window to preview charges.
              </p>
            ) : isLoadingPrice ? (
              <div className="p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg flex items-center gap-2 text-xs text-[var(--text-muted)]">
                <Loader2 className="w-4 h-4 animate-spin text-[var(--accent)]" aria-hidden="true" />
                <span>Calculating tariff &amp; taxes...</span>
              </div>
            ) : priceError ? (
              <div className="p-3 bg-[var(--status-danger-bg)] border border-[var(--status-danger-border)] rounded-lg text-xs text-[var(--status-danger)] flex items-center justify-between gap-2">
                <span>{priceError}</span>
                <button
                  type="button"
                  onClick={() => setPriceNonce((n) => n + 1)}
                  className="font-semibold underline cursor-pointer inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Retry
                </button>
              </div>
            ) : pricePreview ? (
              <div className="p-3.5 bg-[var(--surface)] border border-[var(--border)] rounded-lg space-y-2">
                <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                  <span>Base tariff ({pricePreview.durationMinutes} min)</span>
                  <span className="font-mono tabular-nums text-[var(--text)] font-medium">
                    {formatINR(pricePreview.basePrice)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                  <span>Platform fee</span>
                  <span className="font-mono tabular-nums text-[var(--text-subtle)]">
                    {formatINR(pricePreview.serviceFee)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-[var(--text-muted)]">
                  <span>GST</span>
                  <span className="font-mono tabular-nums text-[var(--text-subtle)]">
                    {formatINR(pricePreview.gst)}
                  </span>
                </div>
                <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center">
                  <div>
                    <span className="text-xs font-bold text-[var(--text)] block">Total Payable</span>
                    <span className="text-[10px] text-[var(--text-subtle)]">Amount charged via Razorpay</span>
                  </div>
                  <span className="text-base font-bold font-mono text-[var(--text)] tabular-nums">
                    {formatINR(pricePreview.totalPayable)}
                  </span>
                </div>
              </div>
            ) : null}
          </div>

          {/* G. ACTIONS */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="min-h-[44px] px-4 text-xs font-medium text-[var(--text-muted)] hover:bg-[var(--surface-2)] rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {blockingConfirmNotice ? 'Close' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="min-h-[44px] px-6 text-xs font-semibold text-[var(--on-accent)] bg-[var(--accent)] hover:bg-[var(--accent-hover)] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer touch-manipulation shadow-xs flex items-center gap-2"
            >
              {isBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                  <span>
                    {STEP_LABELS.find((s) => s.key === flowStep)?.label || 'Processing'}...
                  </span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Pay &amp; book
                    {pricePreview ? ` (${formatINR(pricePreview.totalPayable)})` : ''}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
