import test from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE_OPTIONS, THEME_OPTIONS, isValidPalette, isValidThemeMode } from './theme';

test('PALETTE_OPTIONS defines mono first with 4-quadrant swatches', () => {
  assert.equal(PALETTE_OPTIONS[0].id, 'mono');
  assert.deepEqual(
    PALETTE_OPTIONS.map((p) => p.id),
    ['mono', 'teal', 'amber']
  );
  for (const option of PALETTE_OPTIONS) {
    assert.equal(option.swatches.length, 4);
    assert.ok(option.label.length > 0);
  }
});

test('THEME_OPTIONS exposes Light, Dark, and System modes', () => {
  assert.deepEqual(
    THEME_OPTIONS.map((t) => t.value),
    ['light', 'dark', 'system']
  );
});

test('isValidPalette and isValidThemeMode accept only supported values', () => {
  assert.equal(isValidPalette('mono'), true);
  assert.equal(isValidPalette('teal'), true);
  assert.equal(isValidPalette('amber'), true);
  assert.equal(isValidPalette('ocean'), false);

  assert.equal(isValidThemeMode('light'), true);
  assert.equal(isValidThemeMode('dark'), true);
  assert.equal(isValidThemeMode('system'), true);
  assert.equal(isValidThemeMode('midnight'), false);
});
