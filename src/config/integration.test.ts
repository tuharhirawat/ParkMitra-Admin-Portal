import test from 'node:test';
import assert from 'node:assert/strict';
import { INTEGRATED_MODULES, isRealApi } from './integration';

test('INTEGRATED_MODULES contains auth and users', () => {
  assert.deepEqual(INTEGRATED_MODULES, ['auth', 'users']);
});

test('isRealApi returns true for integrated modules when VITE_USE_MOCKS is not true', () => {
  assert.equal(isRealApi('auth'), true);
  assert.equal(isRealApi('users'), true);
});

test('isRealApi returns false for non-integrated modules', () => {
  assert.equal(isRealApi('bookings'), false);
  assert.equal(isRealApi('spots'), false);
  assert.equal(isRealApi('revenue'), false);
  assert.equal(isRealApi('unknown'), false);
});
