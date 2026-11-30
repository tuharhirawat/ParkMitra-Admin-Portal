import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAdminUsersParams,
  formatDisplayTime,
  formatBlockErrorMessage,
  normalizeUsersQuery,
} from './users';

test('buildAdminUsersParams correctly constructs query params and omits empty/any', () => {
  const result = buildAdminUsersParams({
    search: '  Priya  ',
    roles: ['user', 'host'],
    statuses: ['active'],
    phoneVerified: 'yes',
    hasSpots: 'yes',
    joinedFrom: '2026-01-01',
    joinedTo: '2026-11-08',
    minBookings: 5,
    maxBookings: 20,
    sortBy: 'totalBookings',
    sortOrder: 'desc',
    page: 2,
  });

  assert.equal(result.search, 'Priya');
  assert.equal(result.roles, 'user,host');
  assert.equal(result.statuses, 'active');
  assert.equal(result.phoneVerified, 'yes');
  assert.equal(result.hasSpots, 'yes');
  assert.equal(result.joinedFrom, '2026-01-01');
  assert.equal(result.joinedTo, '2026-11-08');
  assert.equal(result.minBookings, 5);
  assert.equal(result.maxBookings, 20);
  assert.equal(result.sortBy, 'totalBookings');
  assert.equal(result.sortOrder, 'desc');
  assert.equal(result.page, 2);
  assert.equal('limit' in result, false);
});

test('buildAdminUsersParams omits any, empty, and undefined fields', () => {
  const result = buildAdminUsersParams({
    search: '',
    roles: [],
    statuses: [],
    phoneVerified: 'any',
    hasSpots: 'any',
  });

  assert.deepEqual(result, {});
});

test('normalizeUsersQuery ignores any limit field because server decides page size', () => {
  const result = normalizeUsersQuery({
    search: '  priya ',
    page: 2,
    limit: 50,
  } as any);

  assert.deepEqual(result, { search: 'priya', page: 2 });
  assert.equal('limit' in result, false);
});

test('formatDisplayTime formats HH:mm:ss and ISO strings to HH:mm', () => {
  assert.equal(formatDisplayTime('14:30:00'), '14:30');
  assert.equal(formatDisplayTime('09:15:22'), '09:15');
  assert.equal(formatDisplayTime('2026-11-08T18:45:00Z'), '18:45');
  assert.equal(formatDisplayTime(null), '--:--');
  assert.equal(formatDisplayTime(''), '--:--');
});

test('formatBlockErrorMessage maps specific service error codes to friendly copy', () => {
  assert.equal(
    formatBlockErrorMessage({ response: { data: { error: 'CANNOT_BLOCK_SELF' } } }),
    "You can't block your own account."
  );

  assert.equal(
    formatBlockErrorMessage({ response: { data: { error: 'SUPER_ADMIN_PROTECTED' } } }),
    "The Super Admin account can't be blocked."
  );

  assert.equal(
    formatBlockErrorMessage({ response: { data: { error: 'FORBIDDEN_ROLE' } } }),
    'Only the Super Admin can block or unblock admin accounts.'
  );

  assert.equal(
    formatBlockErrorMessage({ response: { data: { error: 'NOT_AN_ADMIN' } } }),
    "You don't have permission to do this."
  );

  assert.equal(
    formatBlockErrorMessage({ response: { data: { message: 'Custom server error message' } } }),
    'Custom server error message'
  );
});

test('normalizeUsersQuery: the same selection in a different click order gives the exact same key', () => {
  const queryA = normalizeUsersQuery({
    roles: ['user', 'host'],
    statuses: ['blocked', 'active'],
    search: '  tushar  ',
    page: 2,
  });

  const queryB = normalizeUsersQuery({
    roles: ['host', 'user'],
    statuses: ['active', 'blocked'],
    search: 'tushar',
    page: 2,
  });

  assert.deepEqual(queryA, queryB);
  assert.equal(JSON.stringify(queryA), JSON.stringify(queryB));
  assert.deepEqual(queryA.roles, ['host', 'user']);
  assert.deepEqual(queryA.statuses, ['active', 'blocked']);
});

test('normalizeUsersQuery: defaults and empty values are omitted', () => {
  const result = normalizeUsersQuery({
    search: '   ',
    roles: [],
    statuses: [],
    phoneVerified: 'any',
    hasSpots: 'any',
    joinedFrom: '',
    joinedTo: '   ',
    minBookings: '',
    maxBookings: undefined,
    page: 0,
  });

  // Defaults omitted, page clamped to at least 1
  assert.deepEqual(result, { page: 1 });
});

test('normalizeUsersQuery: NaN and negative numbers are ignored for bookings', () => {
  const result = normalizeUsersQuery({
    minBookings: -10,
    maxBookings: NaN,
    page: -5,
  });

  assert.equal(result.minBookings, undefined);
  assert.equal(result.maxBookings, undefined);
  assert.equal(result.page, 1);

  const validResult = normalizeUsersQuery({
    minBookings: 0,
    maxBookings: '15',
    page: 3,
  });

  assert.equal(validResult.minBookings, 0);
  assert.equal(validResult.maxBookings, 15);
  assert.equal(validResult.page, 3);
});

