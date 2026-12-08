import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canMutateSettingsTeam,
  computePricingDeltas,
  formatPricingHistoryActor,
  formatPricingVersionChip,
  formatSettingsErrorMessage,
  getVisibleSettingsTabs,
  hasPricingChanged,
  isValidHttpsWebsite,
  isValidPercentValue,
  isValidSupportPhone,
  resolveSettingsTabFromSearch,
  validateCompanyInput,
  validatePasswordChangeInput,
  validatePricingInput,
  validateProfileName,
} from './settings';

test('getVisibleSettingsTabs returns exact role-based tabs', () => {
  assert.deepEqual(getVisibleSettingsTabs('superadmin'), [
    'pricing',
    'company',
    'team',
    'profile',
  ]);
  assert.deepEqual(getVisibleSettingsTabs('admin'), [
    'pricing',
    'company',
    'team',
    'profile',
  ]);
  assert.deepEqual(getVisibleSettingsTabs('finance'), [
    'pricing',
    'company',
    'profile',
  ]);
  assert.deepEqual(getVisibleSettingsTabs('operations'), ['profile']);
  assert.deepEqual(getVisibleSettingsTabs('fieldofficer'), ['profile']);
  assert.deepEqual(getVisibleSettingsTabs('moderator'), ['profile']);
  assert.deepEqual(getVisibleSettingsTabs('support'), ['profile']);
  assert.deepEqual(getVisibleSettingsTabs(null), []);
});

test('canMutateSettingsTeam only allows superadmin', () => {
  assert.equal(canMutateSettingsTeam('superadmin'), true);
  assert.equal(canMutateSettingsTeam('admin'), false);
  assert.equal(canMutateSettingsTeam('finance'), false);
});

test('resolveSettingsTabFromSearch validates against visible tabs and defaults cleanly', () => {
  const opsTabs = getVisibleSettingsTabs('operations');
  assert.equal(resolveSettingsTabFromSearch('?tab=pricing', opsTabs), 'profile');
  assert.equal(resolveSettingsTabFromSearch('?tab=team', opsTabs), 'profile');
  assert.equal(resolveSettingsTabFromSearch('?tab=invalid', opsTabs), 'profile');

  const financeTabs = getVisibleSettingsTabs('finance');
  assert.equal(resolveSettingsTabFromSearch('?tab=company', financeTabs), 'company');
  assert.equal(resolveSettingsTabFromSearch('?tab=team', financeTabs), 'pricing');
  assert.equal(resolveSettingsTabFromSearch('', financeTabs), 'pricing');
});

test('pricing percentage and form validation rules enforce 0-100 with 2 decimals and reason length', () => {
  assert.equal(isValidPercentValue(0), true);
  assert.equal(isValidPercentValue(15.25), true);
  assert.equal(isValidPercentValue(100), true);
  assert.equal(isValidPercentValue(-1), false);
  assert.equal(isValidPercentValue(100.01), false);
  assert.equal(isValidPercentValue(15.125), false);
  assert.equal(isValidPercentValue(Number.NaN), false);

  const errors = validatePricingInput({
    hostCommissionPercent: 15.125,
    serviceFeeEnabled: true,
    serviceFeePercent: -2,
    gstEnabled: true,
    gstPercent: 18,
    reason: 'short',
  });
  assert.ok(errors.hostCommissionPercent);
  assert.ok(errors.serviceFeePercent);
  assert.equal(errors.gstPercent, undefined);
  assert.ok(errors.reason);

  const valid = validatePricingInput({
    hostCommissionPercent: 15.5,
    serviceFeeEnabled: false,
    serviceFeePercent: 0,
    gstEnabled: false,
    gstPercent: 0,
    reason: 'Quarterly pricing adjustment for metro cities.',
  });
  assert.deepEqual(valid, {});
});

test('hasPricingChanged and computePricingDeltas track meaningful field updates', () => {
  const initial = {
    hostCommissionPercent: 15,
    serviceFeeEnabled: false,
    serviceFeePercent: 0,
    gstEnabled: false,
    gstPercent: 18,
  };
  assert.equal(hasPricingChanged(initial, { ...initial }), false);

  const next = {
    ...initial,
    hostCommissionPercent: 16,
    serviceFeeEnabled: true,
    serviceFeePercent: 5,
  };
  assert.equal(hasPricingChanged(initial, next), true);
  const deltas = computePricingDeltas(initial, next);
  assert.equal(deltas.length, 2);
  assert.equal(deltas[0].chipLabel, 'Commission: 15% → 16%');
  assert.equal(deltas[1].chipLabel, 'Service fee: Off → On (5%)');
  assert.deepEqual(computePricingDeltas(null, next), []);
});

test('formatPricingVersionChip and formatPricingHistoryActor handle returned versions and system actors', () => {
  assert.equal(formatPricingVersionChip(3), 's3');
  assert.equal(formatPricingVersionChip('3'), 's3');
  assert.equal(formatPricingVersionChip('s3'), 's3');
  assert.equal(formatPricingVersionChip('s4'), 's4');
  assert.equal(formatPricingVersionChip(null), '—');

  assert.equal(formatPricingHistoryActor(null), 'System');
  assert.equal(formatPricingHistoryActor(''), 'System');
  assert.equal(formatPricingHistoryActor('Kunal Verma'), 'Kunal Verma');
});

test('validateCompanyInput enforces CIN, GSTIN, PIN, phone, email, and https website', () => {
  const baseValid = {
    legalName: 'ParkMitra Urban Mobility Private Limited',
    cin: 'U63090KA2024PTC184920',
    gstin: '29AAACP1234M1Z5',
    address: '100 Feet Road, Indiranagar',
    state: 'Karnataka',
    city: 'Bengaluru',
    pincode: '560038',
    supportEmail: 'support@parkmitra.in',
    supportPhone: '+91 98765-43210',
    website: 'https://parkmitra.in',
  };
  assert.deepEqual(validateCompanyInput(baseValid), {});
  assert.deepEqual(
    validateCompanyInput({ ...baseValid, cin: 'L12345MH2020PLC123456', website: null }),
    {}
  );

  const invalid = validateCompanyInput({
    legalName: 'A',
    cin: 'INVALID',
    gstin: 'BADGST',
    address: 'abc',
    state: '',
    city: '',
    pincode: '060038',
    supportEmail: 'not-an-email',
    supportPhone: '12345',
    website: 'http://parkmitra.in',
  });
  assert.ok(invalid.legalName);
  assert.ok(invalid.cin);
  assert.ok(invalid.gstin);
  assert.ok(invalid.address);
  assert.ok(invalid.state);
  assert.ok(invalid.city);
  assert.ok(invalid.pincode);
  assert.ok(invalid.supportEmail);
  assert.ok(invalid.supportPhone);
  assert.ok(invalid.website);

  assert.equal(isValidSupportPhone('+91 80 4123 4567'), true);
  assert.equal(isValidHttpsWebsite('https://example.com'), true);
  assert.equal(isValidHttpsWebsite('http://example.com'), false);
  assert.equal(isValidHttpsWebsite(''), true);
});

test('profile and password validators enforce lengths, letter+number rule, mismatch, and reuse', () => {
  assert.equal(validateProfileName('Kunal Verma'), null);
  assert.ok(validateProfileName('A'));
  assert.ok(validateProfileName('A'.repeat(101)));

  assert.deepEqual(
    validatePasswordChangeInput({
      currentPassword: 'oldpass1',
      newPassword: 'newpassword1',
      confirmPassword: 'newpassword1',
    }),
    {}
  );

  const badPw = validatePasswordChangeInput({
    currentPassword: 'samepass1',
    newPassword: 'samepass1',
    confirmPassword: 'different1',
  });
  assert.ok(badPw.newPassword);
  assert.ok(badPw.confirmPassword);

  const weakPw = validatePasswordChangeInput({
    currentPassword: 'old1',
    newPassword: 'onlyletters',
    confirmPassword: 'onlyletters',
  });
  assert.ok(weakPw.newPassword);
});

test('formatSettingsErrorMessage maps server error codes accurately', () => {
  const makeErr = (error: string, message = 'Server detail', status = 400) => ({
    response: { status, data: { success: false, error, message } },
  });

  assert.equal(
    formatSettingsErrorMessage(makeErr('INVALID_INPUT', 'Bad GSTIN')),
    'Bad GSTIN'
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('NO_CHANGES', 'Nothing changed')),
    'Nothing changed'
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('FORBIDDEN_ROLE', '', 403)),
    "Your role can't do this"
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('USER_BLOCKED')),
    "Blocked users can't be made admins"
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('SUPER_ADMIN_PROTECTED')),
    "The Super Admin can't be changed"
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('CANNOT_CHANGE_OWN_ROLE')),
    "You can't change your own role"
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('INVALID_CURRENT_PASSWORD')),
    'The current password is incorrect'
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('PASSWORD_UPDATE_FAILED', 'Password rejected by policy')),
    'Password rejected by policy'
  );
  assert.equal(
    formatSettingsErrorMessage(makeErr('PRICING_NOT_CONFIGURED', 'Pricing not seeded', 409)),
    'Pricing has not been set up on the server yet. Ask a developer to run the pricing seed.'
  );
});
