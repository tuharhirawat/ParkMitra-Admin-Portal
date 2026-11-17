import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeBookingsQuery,
  buildAdminBookingsParams,
  getNextBookingSort,
  formatWallClockDate,
  formatWallClockTime,
  formatDurationMinutes,
  formatUtcToIst,
  formatBookingErrorMessage,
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
  });

  const b = normalizeBookingsQuery({
    search: 'KA-01',
    page: 1,
  });

  assert.deepEqual(a, b);
  assert.equal(JSON.stringify(a), JSON.stringify(b));
  assert.deepEqual(a, { search: 'KA-01', page: 1 });
});

test('normalizeBookingsQuery keeps valid filters, ignores invalid params, and clamps limit', () => {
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
  });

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
    limit: 50,
  });

  const invalid = normalizeBookingsQuery({
    status: 'bogus',
    vehicleType: 'truck',
    dateFrom: '11-01-2026',
    sortBy: 'nonexistent',
    sortOrder: 'sideways',
    page: -2,
    limit: -5,
  });

  assert.deepEqual(invalid, { page: 1 });
});

test('buildAdminBookingsParams omits empty/all fields and supplies defaults', () => {
  const paramsDefault = buildAdminBookingsParams(normalizeBookingsQuery({}));
  assert.deepEqual(paramsDefault, {
    sortBy: 'startTime',
    sortOrder: 'desc',
    page: 1,
    limit: 10,
  });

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
    })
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
    limit: 25,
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
