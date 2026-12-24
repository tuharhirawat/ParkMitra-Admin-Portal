import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTH_CONFIG,
  AuthProvider,
  AuthProviderConfig,
  getEnabledAuthProviders,
  getLoginRoute,
  hasAlternativeAuth,
  hasAnyAuthProvider,
  hasEmailAuth,
  hasPhoneAuth,
  hasSocialAuth,
  isAuthProviderEnabled,
  isDirectAuthMode,
  isEmailOnlyMode,
  isMixedAuthMode,
  validateAuthConfig,
} from './authconfig';
import {
  buildAdminOAuthLoginUrl,
  resolveAdminOAuthApiPath,
  safeRedirect,
} from '../utils/adminAuth';

function makeConfig(
  enabled: Partial<Record<AuthProvider, boolean>>
): Record<AuthProvider, AuthProviderConfig> {
  return {
    email: { enabled: Boolean(enabled.email), label: 'Continue with Email' },
    google: { enabled: Boolean(enabled.google), label: 'Continue with Google' },
    github: { enabled: Boolean(enabled.github), label: 'Continue with GitHub' },
    apple: { enabled: Boolean(enabled.apple), label: 'Continue with Apple' },
    phone: { enabled: Boolean(enabled.phone), label: 'Continue with Phone' },
  };
}

test('default AUTH_CONFIG enables Google only (direct auth mode)', () => {
  assert.deepEqual(getEnabledAuthProviders(), ['google']);
  assert.equal(isAuthProviderEnabled('google'), true);
  assert.equal(isAuthProviderEnabled('email'), false);
  assert.equal(isAuthProviderEnabled('github'), false);
  assert.equal(isAuthProviderEnabled('apple'), false);
  assert.equal(isAuthProviderEnabled('phone'), false);
  assert.equal(AUTH_CONFIG.google.label, 'Continue with Google');
  assert.equal(hasAnyAuthProvider(), true);
  assert.equal(validateAuthConfig(), true);
  assert.equal(hasEmailAuth(), false);
  assert.equal(hasPhoneAuth(), false);
  assert.equal(hasSocialAuth(), true);
  assert.equal(hasAlternativeAuth(), true);
  assert.equal(isDirectAuthMode(), true);
  assert.equal(isMixedAuthMode(), false);
  assert.equal(isEmailOnlyMode(), false);
  assert.equal(getLoginRoute(), '/login');
});

test('authconfig helpers accurately report email-only, mixed, and empty modes', () => {
  const emailOnly = makeConfig({ email: true });
  assert.equal(isEmailOnlyMode(emailOnly), true);
  assert.equal(isDirectAuthMode(emailOnly), false);
  assert.equal(isMixedAuthMode(emailOnly), false);
  assert.equal(hasAlternativeAuth(emailOnly), false);

  const mixed = makeConfig({ email: true, google: true, github: true });
  assert.equal(isMixedAuthMode(mixed), true);
  assert.equal(isDirectAuthMode(mixed), false);
  assert.equal(isEmailOnlyMode(mixed), false);
  assert.deepEqual(getEnabledAuthProviders(mixed), ['email', 'google', 'github']);

  const phoneOnly = makeConfig({ phone: true });
  assert.equal(hasPhoneAuth(phoneOnly), true);
  assert.equal(hasSocialAuth(phoneOnly), false);
  assert.equal(hasAlternativeAuth(phoneOnly), true);
  assert.equal(isDirectAuthMode(phoneOnly), true);

  const empty = makeConfig({});
  assert.equal(hasAnyAuthProvider(empty), false);
  assert.equal(validateAuthConfig(empty), false);
});

test('buildAdminOAuthLoginUrl and resolveAdminOAuthApiPath never duplicate /api', () => {
  assert.equal(
    buildAdminOAuthLoginUrl('google', 'https://localhost:7111/api'),
    'https://localhost:7111/api/admin/thirdpartyauth/google/login'
  );
  assert.equal(
    buildAdminOAuthLoginUrl('google', 'https://localhost:7111/api/'),
    'https://localhost:7111/api/admin/thirdpartyauth/google/login'
  );
  assert.equal(
    buildAdminOAuthLoginUrl('google', 'https://api.parkmitra.in'),
    'https://api.parkmitra.in/api/admin/thirdpartyauth/google/login'
  );
  assert.equal(
    resolveAdminOAuthApiPath('error', 'https://localhost:7111/api'),
    '/admin/thirdpartyauth/error'
  );
  assert.equal(
    resolveAdminOAuthApiPath('error', 'https://localhost:7111'),
    '/api/admin/thirdpartyauth/error'
  );
});

test('safeRedirect allows safe relative paths and falls back to /overview otherwise', () => {
  assert.equal(safeRedirect('/bookings?status=active'), '/bookings?status=active');
  assert.equal(
    safeRedirect('/revenue-reports?tab=payouts&status=pending'),
    '/revenue-reports?tab=payouts&status=pending'
  );
  assert.equal(safeRedirect('/overview/'), '/overview/');

  assert.equal(safeRedirect('https://evil.example/overview'), '/overview');
  assert.equal(safeRedirect('//evil.example/overview'), '/overview');
  assert.equal(safeRedirect('/\\evil.example/overview'), '/overview');
  assert.equal(safeRedirect('javascript:alert(1)'), '/overview');
  assert.equal(safeRedirect('/foo\nbar'), '/overview');
  assert.equal(safeRedirect(`/${'a'.repeat(500)}`), '/overview');
  assert.equal(safeRedirect(''), '/overview');
  assert.equal(safeRedirect(null), '/overview');
});
