import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PALETTE_OPTIONS,
  THEME_OPTIONS,
  isValidPalette,
  normalizePalette,
  isValidThemeMode,
} from './theme';

test('PALETTE_OPTIONS defines sage first with 4-quadrant swatches', () => {
  assert.equal(PALETTE_OPTIONS[0].id, 'sage');
  assert.deepEqual(
    PALETTE_OPTIONS.map((p) => p.id),
    ['sage', 'ocean', 'mono']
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

test('isValidPalette and normalizePalette migrate legacy palettes to sage', () => {
  assert.equal(isValidPalette('sage'), true);
  assert.equal(isValidPalette('ocean'), true);
  assert.equal(isValidPalette('mono'), true);
  assert.equal(isValidPalette('teal'), false);
  assert.equal(isValidPalette('amber'), false);

  assert.equal(normalizePalette('teal'), 'sage');
  assert.equal(normalizePalette('amber'), 'sage');
  assert.equal(normalizePalette('ocean'), 'ocean');
  assert.equal(normalizePalette('mono'), 'mono');
  assert.equal(normalizePalette('unknown'), 'sage');
  assert.equal(normalizePalette(null), 'sage');

  assert.equal(isValidThemeMode('light'), true);
  assert.equal(isValidThemeMode('dark'), true);
  assert.equal(isValidThemeMode('system'), true);
  assert.equal(isValidThemeMode('midnight'), false);
});
