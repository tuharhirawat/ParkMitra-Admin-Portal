export type AuthProvider =
  | 'email'
  | 'google'
  | 'github'
  | 'apple'
  | 'phone';

export type AuthProviderConfig = {
  enabled: boolean;
  label: string;
};

export const AUTH_CONFIG: Record<AuthProvider, AuthProviderConfig> = {
  email: { enabled: true, label: 'Continue with Email' },
  google: { enabled: true, label: 'Continue with Google' },
  github: { enabled: false, label: 'Continue with GitHub' },
  apple: { enabled: false, label: 'Continue with Apple' },
  phone: { enabled: false, label: 'Continue with Phone' },
};

const ALL_AUTH_PROVIDERS: readonly AuthProvider[] = [
  'email',
  'google',
  'github',
  'apple',
  'phone',
];

export type SocialAuthProvider = 'google' | 'github' | 'apple';

const SOCIAL_AUTH_PROVIDERS: readonly SocialAuthProvider[] = [
  'google',
  'github',
  'apple',
];

/**
 * Returns all enabled authentication providers in configuration order.
 */
export function getEnabledAuthProviders(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): AuthProvider[] {
  return ALL_AUTH_PROVIDERS.filter((provider) => Boolean(config[provider]?.enabled));
}

/**
 * Checks whether a specific authentication provider is enabled.
 */
export function isAuthProviderEnabled(
  provider: AuthProvider,
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return Boolean(config[provider]?.enabled);
}

/**
 * Checks whether at least one authentication provider is enabled.
 */
export function hasAnyAuthProvider(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return getEnabledAuthProviders(config).length > 0;
}

/**
 * Validates that at least one authentication provider is enabled.
 * Logs a warning in misconfigured environments and returns whether the config is valid.
 */
export function validateAuthConfig(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  if (!hasAnyAuthProvider(config)) {
    console.warn(
      '[authconfig] No admin authentication providers are enabled in AUTH_CONFIG.'
    );
    return false;
  }
  return true;
}

/**
 * Returns true when email/password authentication is enabled.
 */
export function hasEmailAuth(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return isAuthProviderEnabled('email', config);
}

/**
 * Returns true when phone authentication is enabled.
 */
export function hasPhoneAuth(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return isAuthProviderEnabled('phone', config);
}

/**
 * Returns true when at least one social OAuth provider (Google, GitHub, Apple) is enabled.
 */
export function hasSocialAuth(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return SOCIAL_AUTH_PROVIDERS.some((provider) =>
    isAuthProviderEnabled(provider, config)
  );
}

/**
 * Returns true when phone or any social OAuth provider is enabled.
 */
export function hasAlternativeAuth(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return hasPhoneAuth(config) || hasSocialAuth(config);
}

/**
 * Direct auth mode: email login is disabled and only social/phone providers are enabled.
 */
export function isDirectAuthMode(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return !hasEmailAuth(config) && hasAlternativeAuth(config);
}

/**
 * Mixed auth mode: both email login and at least one alternative (social/phone) provider are enabled.
 */
export function isMixedAuthMode(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return hasEmailAuth(config) && hasAlternativeAuth(config);
}

/**
 * Email-only mode: only email login is enabled and no social/phone providers are enabled.
 */
export function isEmailOnlyMode(
  config: Record<AuthProvider, AuthProviderConfig> = AUTH_CONFIG
): boolean {
  return hasEmailAuth(config) && !hasAlternativeAuth(config);
}

/**
 * Returns the Admin Portal login route.
 */
export function getLoginRoute(): string {
  return '/login';
}

export function isSocialAuthProvider(provider: AuthProvider): provider is SocialAuthProvider {
  return (SOCIAL_AUTH_PROVIDERS as readonly string[]).includes(provider);
}
