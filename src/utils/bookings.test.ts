import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MIN_DURATION,
  STEP_DURATION,
  DEFAULT_DURATION_MINUTES,
  END_OF_DAY_MINUTES,
  LATEST_VALID_START,
} from '../constants/bookingConstants';
import { formatTimeForDB, clampDurationToStart } from '../lib/bookingHelpers';
import {
  normalizeBookingsQuery,
  buildAdminBookingsParams,
  getNextBookingSort,
  formatWallClockDate,
  formatWallClockTime,
  formatDurationMinutes,
  formatUtcToIst,
  formatBookingErrorMessage,
  formatCreateBookingErrorMessage,
  formatCancelBookingErrorMessage,
  maskMobileNumber,
} from './bookings';

test('normalizeBookingsQuery trims strings, drops empty/all/default values, and produces stable keys', () => {
  const a = normalizeBookingsQuery({
    search: '  KA-01  ',
    status: 'all',
    city: '  all ',
    vehicleType: 'all',
    dateFrom: '',
    dateTo: '   ',
    sortBy: 'startTime',
    sortOrder: 'desc',
    page: 0,
    limit: 10,
  } as any);

  const b = normalizeBookingsQuery({
    search: 'KA-01',
    page: 1,
  });

  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(a, { search: 'KA-01', page: 1 });
});

test('normalizeBookingsQuery keeps valid filters, ignores invalid params, and omits limit', () => {
  const normalized = normalizeBookingsQuery({
    search: '  Indiranagar ',
    status: 'active',
    city: ' Bengaluru ',
    vehicleType: 'bike',
    dateFrom: '2026-11-01',
    dateTo: '2026-11-10',
    sortBy: 'amount',
    sortOrder: 'asc',
    page: 3,
    limit: 100,
  } as any);

  assert.deepEqual(normalized, {
    search: 'Indiranagar',
    status: 'active',
    city: 'Bengaluru',
    vehicleType: 'bike',
    dateFrom: '2026-11-01',
    dateTo: '2026-11-10',
    sortBy: 'amount',
    sortOrder: 'asc',
    page: 3,
  });
  assert.equal('limit' in normalized, false);

  const invalid = normalizeBookingsQuery({
    status: 'bogus',
    vehicleType: 'truck',
    dateFrom: '11-01-2026',
    sortBy: 'nonexistent',
    sortOrder: 'sideways',
    page: -2,
    limit: -5,
  } as any);

  assert.deepEqual(invalid, { page: 1 });
});

test('buildAdminBookingsParams omits empty/all/limit fields and supplies defaults', () => {
  const paramsDefault = buildAdminBookingsParams(normalizeBookingsQuery({}));
  assert.deepEqual(paramsDefault, {
    sortBy: 'startTime',
    sortOrder: 'desc',
    page: 1,
  });
  assert.equal('limit' in paramsDefault, false);

  const paramsFull = buildAdminBookingsParams(
    normalizeBookingsQuery({
      search: ' BK-101 ',
      status: 'upcoming',
      city: 'Mumbai',
      vehicleType: 'car',
      dateFrom: '2026-11-01',
      dateTo: '2026-11-30',
      sortBy: 'driver',
      sortOrder: 'asc',
      page: 2,
      limit: 25,
    } as any)
  );

  assert.deepEqual(paramsFull, {
    search: 'BK-101',
    status: 'upcoming',
    city: 'Mumbai',
    vehicleType: 'car',
    dateFrom: '2026-11-01',
    dateTo: '2026-11-30',
    sortBy: 'driver',
    sortOrder: 'asc',
    page: 2,
  });
});

test('getNextBookingSort applies column-specific initial directions and toggles on repeat click', () => {
  // startTime, amount, createdAt default to desc on first click
  assert.deepEqual(getNextBookingSort('driver', 'asc', 'startTime'), { sortBy: 'startTime', sortOrder: 'desc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'amount'), { sortBy: 'amount', sortOrder: 'desc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'createdAt'), { sortBy: 'createdAt', sortOrder: 'desc' });

  // driver, vehicle, space, owner, city, slot, status default to asc on first click
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'driver'), { sortBy: 'driver', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'vehicle'), { sortBy: 'vehicle', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'space'), { sortBy: 'space', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'owner'), { sortBy: 'owner', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'slot'), { sortBy: 'slot', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'status'), { sortBy: 'status', sortOrder: 'asc' });

  // Repeat click toggles direction
  assert.deepEqual(getNextBookingSort('startTime', 'desc', 'startTime'), { sortBy: 'startTime', sortOrder: 'asc' });
  assert.deepEqual(getNextBookingSort('driver', 'asc', 'driver'), { sortBy: 'driver', sortOrder: 'desc' });
});

test('wall-clock date and time formatters preserve exact values without timezone shifts', () => {
  assert.equal(formatWallClockDate('2026-11-08'), '08/11/2026');
  assert.equal(formatWallClockDate('2026-01-05T23:45:00Z'), '05/01/2026');
  assert.equal(formatWallClockDate(null), '-');

  assert.equal(formatWallClockTime('09:05:00'), '09:05');
  assert.equal(formatWallClockTime('23:59:59'), '23:59');
  assert.equal(formatWallClockTime('2026-11-08T00:30:00Z'), '00:30');
  assert.equal(formatWallClockTime(null), '-');

  assert.equal(formatDurationMinutes(90), '1h 30m');
  assert.equal(formatDurationMinutes(120), '2h');
  assert.equal(formatDurationMinutes(null, '09:00:00', '13:30:00'), '4h 30m');
});

test('formatUtcToIst converts UTC timestamps accurately to Asia/Kolkata', () => {
  // 2026-11-01T00:00:00Z = 01/11/2026 05:30 IST
  const formatted = formatUtcToIst('2026-11-01T00:00:00Z');
  assert.match(formatted, /01\/11\/2026/);
  assert.match(formatted, /05:30/);
  assert.match(formatted, /IST$/);

  assert.equal(formatUtcToIst(null), '-');
});

test('formatBookingErrorMessage maps 403 and 404 BOOKING_NOT_FOUND properly', () => {
  assert.equal(
    formatBookingErrorMessage({ response: { status: 403, data: { error: 'FORBIDDEN_ROLE' } } }),
    "You don't have permission to view bookings"
  );
  assert.equal(
    formatBookingErrorMessage({ response: { status: 404, data: { error: 'BOOKING_NOT_FOUND' } } }),
    'Booking not found.'
  );
  assert.equal(
    formatBookingErrorMessage({ response: { status: 500, data: { message: 'Database unavailable' } } }),
    'Database unavailable'
  );
});

test('booking constants and DB time/duration helpers match customer app rules', () => {
  assert.equal(MIN_DURATION, 30);
  assert.equal(STEP_DURATION, 15);
  assert.equal(DEFAULT_DURATION_MINUTES, 60);
  assert.equal(END_OF_DAY_MINUTES, 23 * 60 + 59);
  assert.equal(LATEST_VALID_START, 23 * 60 + 29);

  assert.equal(formatTimeForDB('9:05'), '09:05:00');
  assert.equal(formatTimeForDB('23:59:59'), '23:59:59');
  assert.equal(clampDurationToStart(23 * 60, 120), 59);
  assert.equal(clampDurationToStart(23 * 60 + 29, 60), 30);
});

test('formatCreateBookingErrorMessage & formatCancelBookingErrorMessage map all backend error codes', () => {
  assert.match(
    formatCreateBookingErrorMessage({ response: { status: 400, data: { error: 'USER_BLOCKED' } } }),
    /blocked/i
  );
  assert.match(
    formatCreateBookingErrorMessage({ response: { status: 400, data: { error: 'SPACE_OWNED_BY_USER' } } }),
    /own parking space/i
  );
  assert.match(
    formatCreateBookingErrorMessage({ response: { status: 409, data: { error: 'SLOT_CONFLICT' } } }),
    /slot was just booked/i
  );
  assert.match(
    formatCreateBookingErrorMessage({ response: { status: 409, data: { error: 'VEHICLE_CONFLICT' } } }),
    /overlapping booking/i
  );

  assert.equal(
    formatCancelBookingErrorMessage({
      response: { status: 409, data: { error: 'BOOKING_NOT_CANCELLABLE' } },
    }),
    'This booking can no longer be cancelled (it may have already ended or been cancelled)'
  );
  assert.equal(
    formatCancelBookingErrorMessage({
      response: { status: 400, data: { error: 'INVALID_INPUT' } },
    }),
    'Please enter a reason of at least 10 characters'
  );
  assert.equal(maskMobileNumber('+919876543210'), '+9198 ••••10');
});
