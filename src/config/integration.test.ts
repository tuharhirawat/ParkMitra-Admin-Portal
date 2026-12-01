import test from 'node:test';
import assert from 'node:assert/strict';
import { INTEGRATED_MODULES, isRealApi } from './integration';

test('INTEGRATED_MODULES contains auth, users, bookings, and spaces', () => {
  assert.deepEqual(INTEGRATED_MODULES, ['auth', 'users', 'bookings', 'spaces']);
});

test('isRealApi returns true for integrated modules when VITE_USE_MOCKS is not true', () => {
  assert.equal(isRealApi('auth'), true);
  assert.equal(isRealApi('users'), true);
  assert.equal(isRealApi('bookings'), true);
  assert.equal(isRealApi('spaces'), true);
});

test('isRealApi returns false for non-integrated modules', () => {
  assert.equal(isRealApi('revenue'), false);
  assert.equal(isRealApi('banners'), false);
  assert.equal(isRealApi('unknown'), false);
});
