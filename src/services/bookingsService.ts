import {
  Booking,
  BookingsQuery,
  PaginatedResponse,
  BookingStatus,
  CreateBookingRequest,
  ParkingSpot,
  PreviewRescheduleRequest,
  PreviewRescheduleResponse,
  ConfirmRescheduleRequest,
  RescheduleBookingResultDto,
  CancelBookingResponse,
  AdminBookingListItem,
  AdminBookingDetail,
  AdminBookingsQuery,
  AdminBookingsListResponse,
  AdminBookingsFilterOptionsResponse,
  AdminBookingStatus,
  AdminBookingCounts,
  AdminDirectoryUser,
  AdminUsersListResponse,
  AdminBookingSpaceOption,
  AdminBookingAvailableSpacesResponse,
  AdminBookingUserVehicleOption,
  AdminBookingAvailableSlotOption,
  AdminBookingPricePreview,
  AdminCreateBookingRequest,
  AdminCreateBookingResponse,
  AdminCreateRazorpayOrderResponse,
  AdminVerifyRazorpayPaymentRequest,
  AdminVerifyRazorpayPaymentResponse,
  AdminCancelBookingResponse,
} from '../types';
import { INITIAL_BOOKINGS, INITIAL_SPOTS } from '../data/mockData';
import { calculateBookingFinancials, getRefundForCancellation } from '../utils/revenue';
import { DEFAULT_TIMEZONE, MIN_DURATION, STEP_DURATION } from '../constants/bookingConstants';
import { validatePastTime } from '../lib/bookingHelpers';
import apiClient from './apiClient';
import { isRealApi } from '../config/integration';
import { buildAdminBookingsParams } from '../utils/bookings';

const delay = (ms = 150) => new Promise((r) => setTimeout(r, ms));
const DEFAULT_PAGE_SIZE = 20;

const BOOKINGS_KEY = 'parkmitra_admin_bookings';

/**
 * Computes booking status automatically from start/end times relative to now.
 * The customer backend derives this from date, time window, and the space's timezone.
 */
export function computeBookingStatus(
  booking: Booking,
  _spaceTimezone: string = DEFAULT_TIMEZONE
): BookingStatus {
  if (booking.status === 'cancelled') {
    return 'cancelled';
  }
  const now = Date.now();
  const start = new Date(booking.startTime).getTime();
  const end = new Date(booking.endTime).getTime();

  if (now < start) {
    return 'confirmed'; // Upcoming
  }
  if (now >= start && now < end) {
    return 'active'; // Parked Now
  }
  return 'completed';
}

function getStoredBookings(): Booking[] {
  try {
    const raw = localStorage.getItem(BOOKINGS_KEY);
    if (raw) {
      const parsed: Booking[] = JSON.parse(raw);
      // Clean up any legacy overstay fields and compute status
      return parsed.map((b) => {
        const computed = computeBookingStatus(b);
        return {
          ...b,
          status: computed,
        };
      });
    }
  } catch {}
  return INITIAL_BOOKINGS.map((b) => ({
    ...b,
    status: computeBookingStatus(b),
  }));
}

function saveBookings(bookings: Booking[]): void {
  try {
    localStorage.setItem(BOOKINGS_KEY, JSON.stringify(bookings));
  } catch (err) {
    console.error('Failed to save bookings to localStorage:', err);
  }
}

function getStoredSpots(): ParkingSpot[] {
  try {
    const raw = localStorage.getItem('parkmitra_admin_spots');
    if (raw) return JSON.parse(raw);
  } catch {}
  return INITIAL_SPOTS;
}

function mapMockBookingToAdminItem(b: Booking, spots: ParkingSpot[]): AdminBookingListItem {
  const computed = computeBookingStatus(b);
  const status: AdminBookingStatus = computed === 'confirmed' ? 'upcoming' : computed;
  const spot = spots.find((s) => s.id === b.spotId);
  const bookingDate = b.startTime.slice(0, 10);
  const startTime = b.startTime.includes('T') ? b.startTime.split('T')[1].slice(0, 8) : b.startTime;
  const endTime = b.endTime.includes('T') ? b.endTime.split('T')[1].slice(0, 8) : b.endTime;
  const startMs = new Date(b.startTime).getTime();
  const endMs = new Date(b.endTime).getTime();
  const durationMinutes =
    !isNaN(startMs) && !isNaN(endMs) && endMs > startMs
      ? Math.round((endMs - startMs) / 60000)
      : null;

  return {
    id: b.id,
    bookingReference: b.id,
    driverName: b.customerName,
    driverMobile: b.customerPhone || null,
    vehicleNumber: b.vehicleNumber || null,
    vehicleType: b.vehicleType === '2_wheeler' ? 'bike' : 'car',
    spaceId: b.spotId,
    spaceTitle: b.spotTitle,
    city: b.spotCity,
    ownerName: spot?.hostName || 'ParkMitra Host',
    slotLabel: b.slotNumber || null,
    bookingDate,
    startTime,
    endTime,
    durationMinutes,
    totalAmount: b.totalAmount,
    status,
    createdAt: b.createdAt,
  };
}

export const bookingsService = {
  /**
   * GET /admin/bookings
   * Paginated, filtered, and sorted admin bookings list.
   */
  async getAdminBookings(
    query: AdminBookingsQuery = {},
    signal?: AbortSignal
  ): Promise<AdminBookingsListResponse> {
    if (isRealApi('bookings')) {
      const params = buildAdminBookingsParams(query);
      const res = await apiClient.get<AdminBookingsListResponse>('/admin/bookings', {
        params,
        signal,
      });
      return res.data;
    }

    await delay();
    const spots = getStoredSpots();
    const mapped = getStoredBookings().map((b) => mapMockBookingToAdminItem(b, spots));

    // Apply all filters EXCEPT status tab so counts ignore status tab
    const preStatusFiltered = mapped.filter((b) => {
      if (query.search && query.search.trim()) {
        const q = query.search.trim().toLowerCase();
        const matches =
          (b.bookingReference || b.id).toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q) ||
          b.driverName.toLowerCase().includes(q) ||
          (b.driverMobile || '').toLowerCase().includes(q) ||
          (b.vehicleNumber || '').toLowerCase().includes(q) ||
          b.ownerName.toLowerCase().includes(q) ||
          b.spaceTitle.toLowerCase().includes(q);
        if (!matches) return false;
      }

      if (query.city && query.city.trim() && query.city.toLowerCase() !== 'all') {
        if (b.city.toLowerCase() !== query.city.trim().toLowerCase()) return false;
      }

      if (query.vehicleType && query.vehicleType !== 'all') {
        if (b.vehicleType !== query.vehicleType) return false;
      }

      if (query.dateFrom && b.bookingDate < query.dateFrom) {
        return false;
      }

      if (query.dateTo && b.bookingDate > query.dateTo) {
        return false;
      }

      return true;
    });

    const counts: AdminBookingCounts = {
      all: preStatusFiltered.length,
      upcoming: preStatusFiltered.filter((b) => b.status === 'upcoming').length,
      active: preStatusFiltered.filter((b) => b.status === 'active').length,
      completed: preStatusFiltered.filter((b) => b.status === 'completed').length,
      cancelled: preStatusFiltered.filter((b) => b.status === 'cancelled').length,
    };

    const filtered =
      query.status && query.status !== 'all'
        ? preStatusFiltered.filter((b) => b.status === query.status)
        : preStatusFiltered;

    const sortBy = query.sortBy || 'startTime';
    const sortOrder = query.sortOrder || 'desc';
    const dir = sortOrder === 'asc' ? 1 : -1;

    const sorted = [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'createdAt':
          return dir * a.createdAt.localeCompare(b.createdAt);
        case 'driver':
          return dir * a.driverName.localeCompare(b.driverName);
        case 'vehicle':
          return dir * (a.vehicleNumber || '').localeCompare(b.vehicleNumber || '');
        case 'space':
          return dir * a.spaceTitle.localeCompare(b.spaceTitle);
        case 'owner':
          return dir * a.ownerName.localeCompare(b.ownerName);
        case 'city':
          return dir * a.city.localeCompare(b.city);
        case 'slot':
          return dir * (a.slotLabel || '').localeCompare(b.slotLabel || '');
        case 'amount':
          return dir * (a.totalAmount - b.totalAmount);
        case 'status':
          return dir * a.status.localeCompare(b.status);
        case 'startTime':
        default: {
          const keyA = `${a.bookingDate}T${a.startTime}`;
          const keyB = `${b.bookingDate}T${b.startTime}`;
          return dir * keyA.localeCompare(keyB);
        }
      }
    });

    const total = sorted.length;
    const limit = DEFAULT_PAGE_SIZE;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const page = query.page && query.page > 0 ? query.page : 1;
    const start = (page - 1) * limit;
    const data = sorted.slice(start, start + limit);

    return {
      data,
      page,
      limit,
      total,
      totalPages,
      counts,
    };
  },

  /**
   * GET /admin/bookings/{id}
   */
  async getAdminBookingById(id: string, signal?: AbortSignal): Promise<AdminBookingDetail> {
    if (isRealApi('bookings')) {
      const res = await apiClient.get<AdminBookingDetail>(`/admin/bookings/${id}`, { signal });
      return res.data;
    }

    await delay();
    const spots = getStoredSpots();
    const raw = getStoredBookings().find((item) => item.id === id);
    if (!raw) {
      const err: any = new Error('Booking not found.');
      err.status = 404;
      err.response = {
        status: 404,
        data: { success: false, error: 'BOOKING_NOT_FOUND', message: 'Booking not found.' },
      };
      throw err;
    }

    const base = mapMockBookingToAdminItem(raw, spots);
    const spot = spots.find((s) => s.id === raw.spotId);

    return {
      ...base,
      driverEmail: raw.customerEmail || null,
      spaceAddress: spot ? `${spot.address}, ${spot.area}, ${spot.city}` : `${raw.spotArea}, ${raw.spotCity}`,
      ownerMobile: spot?.hostPhone || null,
      ownerEmail: spot?.hostEmail || null,
      cancellationReason: raw.cancellationReason || null,
      payments: [
        {
          id: raw.paymentReference || `PAY-${raw.id}`,
          type: 'booking',
          status: raw.paymentStatus,
          basePrice: raw.baseAmount,
          hostCommission: raw.platformFee,
          platformFee: raw.platformFee,
          gst: raw.taxAmount,
          hostPayout: raw.hostEarnings,
          totalPayable: raw.totalAmount,
          refundAmount: typeof raw.refundAmount === 'number' ? raw.refundAmount : null,
          createdAt: raw.createdAt,
          verifiedAt: raw.paymentStatus === 'paid' ? raw.createdAt : null,
        },
      ],
    };
  },

  /**
   * GET /admin/bookings/booking-cities
   */
  async getBookingFilterOptions(signal?: AbortSignal): Promise<AdminBookingsFilterOptionsResponse> {
    if (isRealApi('bookings')) {
      const res = await apiClient.get<AdminBookingsFilterOptionsResponse>(
        '/admin/bookings/booking-cities',
        { signal }
      );
      return res.data;
    }

    await delay(50);
    const citiesSet = new Set<string>(['Bengaluru', 'Mumbai', 'Delhi NCR', 'Pune', 'Hyderabad']);
    for (const s of getStoredSpots()) {
      if (s.city) citiesSet.add(s.city);
    }
    for (const b of getStoredBookings()) {
      if (b.spotCity) citiesSet.add(b.spotCity);
    }
    return {
      cities: Array.from(citiesSet).sort((a, b) => a.localeCompare(b)),
    };
  },

  /**
   * GET /admin/users?search=&statuses=active&sortBy=name&sortOrder=asc
   * Searches active ParkMitra users for New Booking (minimum 3 characters).
   */
  async searchBookingUsers(search: string, signal?: AbortSignal): Promise<AdminDirectoryUser[]> {
    const trimmed = (search || '').trim();
    if (trimmed.length < 3) {
      return [];
    }

    const res = await apiClient.get<AdminUsersListResponse>('/admin/users', {
      params: {
        search: trimmed,
        statuses: 'active',
        sortBy: 'name',
        sortOrder: 'asc',
      },
      signal,
    });
    return res.data?.data || [];
  },

  /**
   * GET /admin/bookings/available-spaces?search=&page=
   * Returns paged approved, available spaces with active slots.
   */
  async getBookingSpaces(
    search: string = '',
    page: number = 1,
    signal?: AbortSignal
  ): Promise<AdminBookingAvailableSpacesResponse> {
    const trimmed = search.trim();
    const res = await apiClient.get<AdminBookingAvailableSpacesResponse>(
      '/admin/bookings/available-spaces',
      {
        params: trimmed ? { search: trimmed, page } : { page },
        signal,
      }
    );
    return res.data;
  },

  /**
   * GET /admin/bookings/users/{userId}/vehicles?spaceId=&date=&startTime=&endTime=
   * Passes the 4 optional overlap parameters once facility, date and time are valid.
   */
  async getBookingUserVehicles(
    userId: string,
    opts?: {
      spaceId?: string;
      date?: string;
      startTime?: string;
      endTime?: string;
    },
    signal?: AbortSignal
  ): Promise<AdminBookingUserVehicleOption[]> {
    const params: Record<string, string> = {};
    if (opts?.spaceId && opts?.date && opts?.startTime && opts?.endTime) {
      params.spaceId = opts.spaceId;
      params.date = opts.date;
      params.startTime = opts.startTime;
      params.endTime = opts.endTime;
    }

    const res = await apiClient.get<AdminBookingUserVehicleOption[]>(
      `/admin/bookings/users/${userId}/vehicles`,
      { params: Object.keys(params).length > 0 ? params : undefined, signal }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * GET /admin/bookings/spaces/{spaceId}/bookable-slots?date=&startTime=&endTime=&vehicleType=car|bike
   */
  async getBookingAvailableSlots(
    spaceId: string,
    params: {
      date: string;
      startTime: string;
      endTime: string;
      vehicleType: 'car' | 'bike';
    },
    signal?: AbortSignal
  ): Promise<AdminBookingAvailableSlotOption[]> {
    const res = await apiClient.get<AdminBookingAvailableSlotOption[]>(
      `/admin/bookings/spaces/${spaceId}/bookable-slots`,
      { params, signal }
    );
    return Array.isArray(res.data) ? res.data : [];
  },

  /**
   * GET /admin/bookings/price-preview?spaceId=&date=&startTime=&endTime=&isFullDay=
   */
  async getBookingPricePreview(
    params: {
      spaceId: string;
      date: string;
      startTime: string;
      endTime: string;
      isFullDay: boolean;
    },
    signal?: AbortSignal
  ): Promise<AdminBookingPricePreview> {
    const res = await apiClient.get<AdminBookingPricePreview>('/admin/bookings/price-preview', {
      params,
      signal,
    });
    return res.data;
  },

  /**
   * POST /admin/bookings
   */
  async createAdminBooking(
    body: AdminCreateBookingRequest
  ): Promise<AdminCreateBookingResponse> {
    const res = await apiClient.post<AdminCreateBookingResponse>('/admin/bookings', body);
    return res.data;
  },

  /**
   * POST /admin/payments/create-order
   */
  async createRazorpayOrder(paymentId: string): Promise<AdminCreateRazorpayOrderResponse> {
    const res = await apiClient.post<AdminCreateRazorpayOrderResponse>(
      '/admin/payments/create-order',
      { paymentId }
    );
    return res.data;
  },

  /**
   * POST /admin/payments/verify
   */
  async verifyRazorpayPayment(
    body: AdminVerifyRazorpayPaymentRequest
  ): Promise<AdminVerifyRazorpayPaymentResponse> {
    const res = await apiClient.post<AdminVerifyRazorpayPaymentResponse>(
      '/admin/payments/verify',
      body
    );
    return res.data;
  },

  /**
   * POST /admin/payments/mark-failed
   */
  async markRazorpayPaymentFailed(bookingId: string): Promise<void> {
    await apiClient.post('/admin/payments/mark-failed', { bookingId });
  },

  /**
   * POST /admin/payments/mark-abandoned
   */
  async markRazorpayPaymentAbandoned(bookingId: string): Promise<void> {
    await apiClient.post('/admin/payments/mark-abandoned', { bookingId });
  },

  /**
   * POST /admin/bookings/{id}/cancel
   */
  async cancelAdminBooking(id: string, reason: string): Promise<AdminCancelBookingResponse> {
    const res = await apiClient.post<AdminCancelBookingResponse>(`/admin/bookings/${id}/cancel`, {
      reason: reason.trim(),
    });
    return res.data;
  },
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/bookings
   * Admin list displays bookings whose stored status is confirmed or cancelled.
   */
  async getBookings(query: BookingsQuery = {}): Promise<PaginatedResponse<Booking>> {
    await delay();
    let list = getStoredBookings();

    // Re-evaluate computed statuses
    list = list.map((b) => ({
      ...b,
      status: computeBookingStatus(b),
    }));

    // Search filter
    if (query.search) {
      const q = query.search.trim().toLowerCase();
      list = list.filter(
        (b) =>
          b.vehicleNumber.toLowerCase().includes(q) ||
          b.customerName.toLowerCase().includes(q) ||
          b.customerPhone.toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q) ||
          b.spotTitle.toLowerCase().includes(q)
      );
    }

    // Status filter
    if (query.status && query.status !== 'all') {
      list = list.filter((b) => b.status === query.status);
    }

    // City filter
    if (query.city && query.city !== 'all') {
      list = list.filter((b) => b.spotCity.toLowerCase() === query.city?.toLowerCase());
    }

    // Spot filter
    if (query.spotId) {
      list = list.filter((b) => b.spotId === query.spotId);
    }

    const total = list.length;
    const page = query.page || 1;
    const limit = query.limit || 10;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    const data = list.slice(start, start + limit);

    return { data, page, limit, total, totalPages };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/bookings/:id
   */
  async getBookingById(id: string): Promise<Booking | null> {
    await delay();
    const list = getStoredBookings();
    const b = list.find((item) => item.id === id);
    if (!b) return null;
    return {
      ...b,
      status: computeBookingStatus(b),
    };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/bookings/:id/cancel
   * Request: { reason: string }
   * Response: { success: true, message: string }
   */
  async cancelBooking(id: string, reason: string): Promise<CancelBookingResponse> {
    await delay();
    if (!reason || reason.trim().length < 10) {
      throw new Error('Cancellation reason must be at least 10 characters long.');
    }

    const list = getStoredBookings();
    const idx = list.findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Booking not found');

    const booking = list[idx];
    const computed = computeBookingStatus(booking);
    if (computed !== 'confirmed' && computed !== 'active') {
      throw new Error('Only Upcoming and Parked Now bookings can be cancelled.');
    }

    // Stub refund calculation
    const refundInfo = getRefundForCancellation(booking);

    const updated: Booking = {
      ...booking,
      status: 'cancelled',
      cancellationReason: reason.trim(),
      refundAmount: refundInfo.amount,
      paymentStatus: refundInfo.amount > 0 ? 'refunded' : booking.paymentStatus,
    };

    list[idx] = updated;
    saveBookings(list);

    return {
      success: true,
      message: `Booking ${id} was successfully cancelled.`,
      refundAmount: refundInfo.amount,
      refundStatus: refundInfo.status,
    };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/bookings/preview-reschedule
   * Request: { bookingId: string, bookingDate: "yyyy-MM-dd", startTime: "HH:mm:ss", endTime: "HH:mm:ss", applyGraceExtension: false }
   * Response: { success, message, paymentRequired, paymentId?, extraMinutes, currentBookingPrice, parkingExtensionCost, graceApplied, graceDiscount, serviceFee, gst, totalPayable, newBookingTotal, canUseFreeExtension, nextHasUsedFreeExtension }
   * Errors:
   *   404: Booking not found
   *   400: Only confirmed bookings can be rescheduled
   *   400: Past time ("Cannot reschedule reservation to a past date or time.")
   *   400: Invalid duration
   *   409: Slot conflict
   *   409: Vehicle conflict
   */
  async previewReschedule(req: PreviewRescheduleRequest): Promise<PreviewRescheduleResponse> {
    await delay();
    const list = getStoredBookings();
    const booking = list.find((b) => b.id === req.bookingId);
    if (!booking) {
      const err: any = new Error('Booking not found');
      err.status = 404;
      throw err;
    }

    const currentStatus = computeBookingStatus(booking);
    if (currentStatus !== 'confirmed' && currentStatus !== 'active') {
      const err: any = new Error('Only confirmed bookings can be rescheduled');
      err.status = 400;
      throw err;
    }

    // Format times
    const startPart = req.startTime.length === 5 ? `${req.startTime}:00` : req.startTime;
    const endPart = req.endTime.length === 5 ? `${req.endTime}:00` : req.endTime;

    const startMs = new Date(`${req.bookingDate}T${startPart}`).getTime();
    const endMs = new Date(`${req.bookingDate}T${endPart}`).getTime();

    // Validate duration
    if (isNaN(startMs) || isNaN(endMs) || endMs <= startMs) {
      const err: any = new Error('Invalid duration: End time must be after start time.');
      err.status = 400;
      throw err;
    }

    const newDurationMins = Math.round((endMs - startMs) / 60000);
    if (newDurationMins < MIN_DURATION) {
      const err: any = new Error(`Invalid duration: Minimum booking duration is ${MIN_DURATION} minutes.`);
      err.status = 400;
      throw err;
    }

    // Check past time
    if (validatePastTime(req.bookingDate, startPart.slice(0, 5))) {
      const err: any = new Error('Cannot reschedule reservation to a past date or time.');
      err.status = 400;
      throw err;
    }

    const newStartISO = new Date(startMs).toISOString();
    const newEndISO = new Date(endMs).toISOString();

    // Check slot conflict
    const slotConflict = list.find((other) => {
      if (other.id === booking.id || other.status === 'cancelled') return false;
      if (other.spotId !== booking.spotId || other.slotNumber !== booking.slotNumber) return false;

      const otherStart = new Date(other.startTime).getTime();
      const otherEnd = new Date(other.endTime).getTime();
      return startMs < otherEnd && endMs > otherStart;
    });

    if (slotConflict) {
      const err: any = new Error(`Slot conflict: Slot ${booking.slotNumber} is already booked for this time window.`);
      err.status = 409;
      err.code = 'SLOT_CONFLICT';
      throw err;
    }

    // Check vehicle conflict
    const vehicleConflict = list.find((other) => {
      if (other.id === booking.id || other.status === 'cancelled') return false;
      if (other.vehicleNumber.toUpperCase() !== booking.vehicleNumber.toUpperCase()) return false;

      const otherStart = new Date(other.startTime).getTime();
      const otherEnd = new Date(other.endTime).getTime();
      return startMs < otherEnd && endMs > otherStart;
    });

    if (vehicleConflict) {
      const err: any = new Error(`Vehicle conflict: Vehicle ${booking.vehicleNumber} already has an active reservation for this time window.`);
      err.status = 409;
      err.code = 'VEHICLE_CONFLICT';
      throw err;
    }

    // Financial calculations
    const origStartMs = new Date(booking.startTime).getTime();
    const origEndMs = new Date(booking.endTime).getTime();
    const origDurationMins = Math.round((origEndMs - origStartMs) / 60000);

    const extraMinutes = Math.max(0, newDurationMins - origDurationMins);
    const origHours = Math.max(0.5, origDurationMins / 60);
    const hourlyRate = Math.round(booking.baseAmount / origHours) || 50;

    const newHours = Math.max(0.5, newDurationMins / 60);
    const newFinancials = calculateBookingFinancials(newHours, hourlyRate, 15);

    const currentBookingPrice = booking.totalAmount;
    let paymentRequired = false;
    let totalPayable = 0;
    let parkingExtensionCost = 0;
    let serviceFee = 0;
    let gst = 0;
    let newBookingTotal = currentBookingPrice;

    if (newFinancials.totalAmount > currentBookingPrice) {
      paymentRequired = true;
      totalPayable = newFinancials.totalAmount - currentBookingPrice;
      parkingExtensionCost = Math.max(0, newFinancials.baseAmount - booking.baseAmount);
      serviceFee = Math.max(0, newFinancials.platformFee - booking.platformFee);
      gst = Math.max(0, newFinancials.taxAmount - booking.taxAmount);
      newBookingTotal = newFinancials.totalAmount;
    }

    return {
      success: true,
      message: paymentRequired
        ? `Extension requires additional customer payment of ₹${totalPayable}.`
        : 'Reschedule preview generated successfully.',
      paymentRequired,
      paymentId: paymentRequired ? `pay_reschedule_${Date.now()}` : undefined,
      extraMinutes,
      currentBookingPrice,
      parkingExtensionCost,
      graceApplied: false,
      graceDiscount: 0,
      serviceFee,
      gst,
      totalPayable,
      newBookingTotal,
      canUseFreeExtension: false,
      nextHasUsedFreeExtension: false,
      allowed: !paymentRequired,
      isReducedDuration: newDurationMins < origDurationMins,
    };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/bookings/confirm-reschedule
   * Request: { bookingId, bookingDate, startTime, endTime, applyGraceExtension, reason (min 10 chars) }
   * Errors:
   *   409 PAYMENT_REQUIRED_NOT_SUPPORTED when paymentRequired is true
   */
  async confirmReschedule(req: ConfirmRescheduleRequest): Promise<RescheduleBookingResultDto> {
    await delay();
    if (!req.reason || req.reason.trim().length < 10) {
      const err: any = new Error('Reschedule reason must be at least 10 characters long.');
      err.status = 400;
      throw err;
    }

    const preview = await this.previewReschedule(req);

    if (preview.paymentRequired) {
      const err: any = new Error(
        `PAYMENT_REQUIRED_NOT_SUPPORTED: This extension needs ₹${preview.totalPayable} additional payment from the customer. Customer payments are not collected via the admin portal. Ask the customer to extend from the ParkMitra app.`
      );
      err.status = 409;
      err.code = 'PAYMENT_REQUIRED_NOT_SUPPORTED';
      throw err;
    }

    const startPart = req.startTime.length === 5 ? `${req.startTime}:00` : req.startTime;
    const endPart = req.endTime.length === 5 ? `${req.endTime}:00` : req.endTime;
    const newStartISO = new Date(`${req.bookingDate}T${startPart}`).toISOString();
    const newEndISO = new Date(`${req.bookingDate}T${endPart}`).toISOString();

    const list = getStoredBookings();
    const idx = list.findIndex((b) => b.id === req.bookingId);
    if (idx === -1) {
      const err: any = new Error('Booking not found');
      err.status = 404;
      throw err;
    }

    const booking = list[idx];
    const updated: Booking = {
      ...booking,
      startTime: newStartISO,
      endTime: newEndISO,
      status: computeBookingStatus({
        ...booking,
        startTime: newStartISO,
        endTime: newEndISO,
      }),
    };

    list[idx] = updated;
    saveBookings(list);

    return {
      ...preview,
      success: true,
      booking: updated,
      message: `Booking ${booking.id} was successfully rescheduled.`,
    };
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: POST /admin/bookings
   * Note: The real flow will create the booking only after payment verification and may return a payment order.
   */
  async createBooking(req: CreateBookingRequest): Promise<Booking> {
    await delay();
    const list = getStoredBookings();

    // Fetch spot details
    let spots: ParkingSpot[] = INITIAL_SPOTS;
    try {
      const rawSpots = localStorage.getItem('parkmitra_admin_spots');
      if (rawSpots) spots = JSON.parse(rawSpots);
    } catch {}

    const spot = spots.find((s) => s.id === req.spaceId) || spots[0];
    if (!spot) throw new Error('Parking facility not found');

    const slotCode = req.slotId.includes('-') && req.slotId.startsWith(req.spaceId)
      ? req.slotId.replace(`${req.spaceId}-`, '')
      : req.slotId;

    const reqStart = new Date(req.start).getTime();
    const reqEnd = new Date(req.end).getTime();

    const isConflict = list.some((b) => {
      if (b.spotId !== req.spaceId || b.slotNumber !== slotCode || b.status === 'cancelled') {
        return false;
      }
      const bStart = new Date(b.startTime).getTime();
      const bEnd = new Date(b.endTime).getTime();
      return reqStart < bEnd && reqEnd > bStart;
    });

    if (isConflict) {
      throw new Error(`SLOT_UNAVAILABLE: Slot ${slotCode} has already been reserved for the selected time window.`);
    }

    const durationHours = Math.max(0.5, (reqEnd - reqStart) / (3600 * 1000));
    const financials = calculateBookingFinancials(
      durationHours,
      spot.hourlyRate,
      spot.commissionPercent || 15
    );

    const newBooking: Booking = {
      id: `BK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      spotId: spot.id,
      spotTitle: spot.title,
      spotArea: spot.area,
      spotCity: spot.city,
      customerName: req.driver.name.trim(),
      customerPhone: req.driver.mobile.trim(),
      customerEmail: req.driver.userId ? 'driver@parkmitra.in' : `${req.driver.name.toLowerCase().replace(/[^a-z0-9]/g, '')}@parkmitra.co.in`,
      vehicleNumber: req.vehicle.plate.toUpperCase().trim(),
      vehicleModel: req.vehicle.name.trim(),
      vehicleType: req.vehicle.category,
      slotNumber: slotCode,
      startTime: req.start,
      endTime: req.end,
      bookingType: 'hourly',
      baseAmount: financials.baseAmount,
      taxAmount: financials.taxAmount,
      platformFee: financials.platformFee,
      hostEarnings: financials.hostEarnings,
      totalAmount: financials.totalAmount,
      paymentMethod: 'demo',
      paymentStatus: 'paid',
      paymentReference: req.paymentReference || `DEMO-${Date.now()}`,
      status: 'confirmed',
      createdAt: new Date().toISOString(),
    };

    newBooking.status = computeBookingStatus(newBooking);

    list.unshift(newBooking);
    saveBookings(list);
    return newBooking;
  },
};
