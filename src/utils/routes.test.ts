import { test } from 'node:test';
import assert from 'node:assert';
import {
  isValidRoute,
  getTabFromPath,
  getLegacyRedirectTarget,
  normalizePath,
  ADMIN_ROUTES,
  VALID_ROUTES,
  VALID_TABS,
} from './routes';

test('normalizePath cleans trailing slashes without altering root', () => {
  assert.strictEqual(normalizePath(''), '/');
  assert.strictEqual(normalizePath('/'), '/');
  assert.strictEqual(normalizePath('/overview/'), '/overview');
  assert.strictEqual(normalizePath('/parking-spaces///'), '/parking-spaces');
  assert.strictEqual(normalizePath('/parking-spaces?status=pending'), '/parking-spaces');
  assert.strictEqual(normalizePath('/unknown-page/'), '/unknown-page');
});

test('isValidRoute correctly identifies all valid admin routes', () => {
  assert.strictEqual(isValidRoute('/login'), true);
  assert.strictEqual(isValidRoute('/auth/callback'), true);
  assert.strictEqual(isValidRoute('/overview'), true);
  assert.strictEqual(isValidRoute('/bookings'), true);
  assert.strictEqual(isValidRoute('/parking-spaces'), true);
  assert.strictEqual(isValidRoute('/users'), true);
  assert.strictEqual(isValidRoute('/banners'), true);
  assert.strictEqual(isValidRoute('/revenue-reports'), true);
  assert.strictEqual(isValidRoute('/settings'), true);
  assert.strictEqual(isValidRoute('/design'), true);
  assert.strictEqual(isValidRoute('/'), true);
});

test('isValidRoute returns false for invalid and legacy redirected routes', () => {
  assert.strictEqual(isValidRoute('/spot-verification'), false);
  assert.strictEqual(isValidRoute('/spots-directory'), false);
  assert.strictEqual(isValidRoute('/unknown-page'), false);
  assert.strictEqual(isValidRoute('/random/test'), false);
  assert.strictEqual(isValidRoute('/dashboard'), false);
  assert.strictEqual(isValidRoute('/settings/advanced'), false);
  assert.strictEqual(isValidRoute('/bookings/123'), false);
  assert.strictEqual(isValidRoute('/audit-logs'), false);
  assert.strictEqual(isValidRoute('/foo'), false);
});

test('getLegacyRedirectTarget redirects spot-verification and spots-directory to /parking-spaces', () => {
  assert.strictEqual(getLegacyRedirectTarget('/spot-verification'), '/parking-spaces');
  assert.strictEqual(getLegacyRedirectTarget('/spots-directory/'), '/parking-spaces');
  assert.strictEqual(getLegacyRedirectTarget('/parking-spaces'), null);
  assert.strictEqual(getLegacyRedirectTarget('/unknown-page'), null);
});

test('getTabFromPath maps pathnames to respective AdminTabs', () => {
  assert.strictEqual(getTabFromPath('/overview'), 'overview');
  assert.strictEqual(getTabFromPath('/parking-spaces'), 'parking-spaces');
  assert.strictEqual(getTabFromPath('/parking-spaces?status=pending'), 'parking-spaces');
  assert.strictEqual(getTabFromPath('/bookings'), 'bookings');
  assert.strictEqual(getTabFromPath('/revenue-reports'), 'revenue-reports');
  assert.strictEqual(getTabFromPath('/unknown-page'), null);
  assert.strictEqual(getTabFromPath('/audit-logs'), null);
  assert.strictEqual(getTabFromPath('/random/test'), null);
  assert.strictEqual(getTabFromPath('/login'), null);
});

test('ADMIN_ROUTES covers all valid tabs', () => {
  for (const tab of VALID_TABS) {
    assert.ok(ADMIN_ROUTES[tab]);
    assert.strictEqual(ADMIN_ROUTES[tab].startsWith('/'), true);
  }
});
