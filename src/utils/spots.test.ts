import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatSlotsPreview,
  generateSpotSlots,
  deriveVehicleTypes,
  maskMobileNumber,
  isValidIndiaCoordinates,
  validateAmenityFeatures,
} from './spots';

test('formatSlotsPreview formats 4-wheeler, 2-wheeler, and EV charging preview string accurately', () => {
  const preview = formatSlotsPreview({
    fourWheeler: 16,
    twoWheeler: 25,
    evCharging: 4,
  });
  assert.equal(
    preview,
    '16 four-wheeler bays (A-01 to A-16), 25 two-wheeler bays (TW-01 to TW-25), 4 EV bays (EV-01 to EV-04)'
  );

  const previewSingle = formatSlotsPreview({
    fourWheeler: 1,
    twoWheeler: 0,
    evCharging: 1,
  });
  assert.equal(previewSingle, '1 four-wheeler bay (A-01 to A-01), 1 EV bay (EV-01 to EV-01)');

  const previewEmpty = formatSlotsPreview({
    fourWheeler: 0,
    twoWheeler: 0,
    evCharging: 0,
  });
  assert.equal(previewEmpty, '0 bays configured');
});

test('generateSpotSlots generates ordered canonical codes with prefixes', () => {
  const slots = generateSpotSlots('SPT-BLR-099', {
    fourWheeler: 2,
    twoWheeler: 2,
    evCharging: 1,
  });

  assert.equal(slots.length, 5);
  assert.deepEqual(slots[0], {
    slotId: 'SPT-BLR-099-A-01',
    code: 'A-01',
    category: 'car',
  });
  assert.deepEqual(slots[1], {
    slotId: 'SPT-BLR-099-A-02',
    code: 'A-02',
    category: 'car',
  });
  assert.deepEqual(slots[2], {
    slotId: 'SPT-BLR-099-TW-01',
    code: 'TW-01',
    category: 'bike',
  });
  assert.deepEqual(slots[3], {
    slotId: 'SPT-BLR-099-TW-02',
    code: 'TW-02',
    category: 'bike',
  });
  assert.deepEqual(slots[4], {
    slotId: 'SPT-BLR-099-EV-01',
    code: 'EV-01',
    category: 'ev',
  });
});

test('deriveVehicleTypes maps 4-wheeler to car and 2-wheeler to bike', () => {
  assert.deepEqual(deriveVehicleTypes({ fourWheeler: 5, twoWheeler: 10, evCharging: 2 }), ['car', 'bike']);
  assert.deepEqual(deriveVehicleTypes({ fourWheeler: 5, twoWheeler: 0, evCharging: 0 }), ['car']);
  assert.deepEqual(deriveVehicleTypes({ fourWheeler: 0, twoWheeler: 10, evCharging: 0 }), ['bike']);
  assert.deepEqual(deriveVehicleTypes({ fourWheeler: 0, twoWheeler: 0, evCharging: 5 }), []);
});

test('maskMobileNumber masks phone number leaving prefix and leading digits', () => {
  assert.equal(maskMobileNumber('+91 98105 44332'), '+91 98105 •••••');
  assert.equal(maskMobileNumber('+919845012345'), '+91 98450 •••••');
  assert.equal(maskMobileNumber('9876543210'), '98765 •••••');
});

test('isValidIndiaCoordinates checks mainland India bounds (lat 6-38, lng 68-98)', () => {
  assert.equal(isValidIndiaCoordinates(12.9352, 77.6245), true); // Bengaluru
  assert.equal(isValidIndiaCoordinates(28.6139, 77.2090), true); // New Delhi
  assert.equal(isValidIndiaCoordinates(19.0760, 72.8777), true); // Mumbai

  assert.equal(isValidIndiaCoordinates(5.9, 77.0), false); // Below 6
  assert.equal(isValidIndiaCoordinates(38.5, 77.0), false); // Above 38
  assert.equal(isValidIndiaCoordinates(20.0, 67.5), false); // Below 68
  assert.equal(isValidIndiaCoordinates(20.0, 98.5), false); // Above 98
  assert.equal(isValidIndiaCoordinates(NaN, 77.0), false);
});

test('validateAmenityFeatures validates allowed values and disallows duplicates', () => {
  assert.equal(validateAmenityFeatures(['CCTV', 'Covered']), true);
  assert.equal(validateAmenityFeatures(['CCTV', 'Covered', 'Gated', 'Guard', 'Well-Lit', '24/7 Access']), true);
  assert.equal(validateAmenityFeatures([]), true);

  // Unknown value
  assert.equal(validateAmenityFeatures(['CCTV', 'InvalidFeature']), false);
  // Duplicate value
  assert.equal(validateAmenityFeatures(['CCTV', 'CCTV']), false);
});
