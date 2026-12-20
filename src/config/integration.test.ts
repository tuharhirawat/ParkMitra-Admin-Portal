import test from 'node:test';
import assert from 'node:assert/strict';
import { INTEGRATED_MODULES, isRealApi } from './integration';

test('INTEGRATED_MODULES contains auth, users, bookings, spaces, banners, dashboard, settings, and revenue', () => {
  assert.deepEqual(INTEGRATED_MODULES, ['auth', 'users', 'bookings', 'spaces', 'banners', 'dashboard', 'settings', 'revenue']);
});

test('isRealApi returns true for integrated modules when VITE_USE_MOCKS is not true', () => {
  assert.equal(isRealApi('auth'), true);
  assert.equal(isRealApi('users'), true);
  assert.equal(isRealApi('bookings'), true);
  assert.equal(isRealApi('spaces'), true);
  assert.equal(isRealApi('banners'), true);
  assert.equal(isRealApi('dashboard'), true);
  assert.equal(isRealApi('settings'), true);
  assert.equal(isRealApi('revenue'), true);
});

test('isRealApi returns false for non-integrated modules', () => {
  assert.equal(isRealApi('unknown'), false);
});
