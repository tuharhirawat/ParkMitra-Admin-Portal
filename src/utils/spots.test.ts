import test from 'node:test';
import assert from 'node:assert/strict';
import { maskMobileNumber } from './spots';

test('maskMobileNumber masks phone number leaving prefix and leading digits', () => {
  assert.equal(maskMobileNumber('+91 98105 44332'), '+91 98105 •••••');
  assert.equal(maskMobileNumber('+919845012345'), '+91 98450 •••••');
  assert.equal(maskMobileNumber('9876543210'), '98765 •••••');
});
