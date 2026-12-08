import {
  AdminPricingValues,
  AdminRole,
  UpdateAdminCompanyRequest,
} from '../types';

export type SettingsTab = 'pricing' | 'company' | 'team' | 'profile';

export const SETTINGS_TABS: readonly SettingsTab[] = [
  'pricing',
  'company',
  'team',
  'profile',
];

export const CIN_REGEX = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
export const GSTIN_REGEX = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const PIN_REGEX = /^[1-9]\d{5}$/;
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface RoleMetadata {
  label: string;
  description: string;
}

export const SETTINGS_ROLE_METADATA: Record<AdminRole, RoleMetadata> = {
  superadmin: {
    label: 'Super Admin',
    description: 'Everything, the Design System, and team management.',
  },
  admin: {
    label: 'Admin',
    description: 'All operational screens, banners and settings except team changes.',
  },
  operations: {
    label: 'Operations',
    description:
      'Overview (live and verification), bookings, parking spaces (view, disable/enable, checklist), users, banners.',
  },
  fieldofficer: {
    label: 'Field Officer',
    description:
      'Overview (verification), parking spaces (verify, approve, reject, disable/enable).',
  },
  finance: {
    label: 'Finance',
    description: 'Overview (revenue), pricing and company settings.',
  },
  moderator: {
    label: 'Moderator',
    description: 'The Overview only (no other features are assigned yet).',
  },
  support: {
    label: 'Support',
    description: 'The Overview only (no other features are assigned yet).',
  },
};

export function getRoleLabel(role: string | null | undefined): string {
  if (!role) return 'Staff';
  const key = role.toLowerCase() as AdminRole;
  return SETTINGS_ROLE_METADATA[key]?.label || role;
}

export function getRoleDescription(role: string | null | undefined): string {
  if (!role) return '';
  const key = role.toLowerCase() as AdminRole;
  return SETTINGS_ROLE_METADATA[key]?.description || '';
}

/**
 * Returns the settings tabs visible to the signed-in admin role.
 * Hidden tabs are omitted entirely (never shown disabled).
 */
export function getVisibleSettingsTabs(
  role: AdminRole | null | undefined
): SettingsTab[] {
  if (!role) return [];
  const tabs: SettingsTab[] = [];
  if (role === 'superadmin' || role === 'admin' || role === 'finance') {
    tabs.push('pricing', 'company');
  }
  if (role === 'superadmin' || role === 'admin') {
    tabs.push('team');
  }
  // Every admin role sees My Profile & Security
  tabs.push('profile');
  return tabs;
}

export function canMutateSettingsTeam(role: AdminRole | null | undefined): boolean {
  return role === 'superadmin';
}

export function resolveSettingsTabFromSearch(
  search: string,
  visibleTabs: readonly SettingsTab[]
): SettingsTab {
  const fallback: SettingsTab = visibleTabs[0] || 'profile';
  if (!search) return fallback;
  const params = new URLSearchParams(search.startsWith('?') ? search : `?${search}`);
  const raw = (params.get('tab') || '').trim().toLowerCase() as SettingsTab;
  if (visibleTabs.includes(raw)) {
    return raw;
  }
  return fallback;
}

export function isValidPercentValue(value: number): boolean {
  if (typeof value !== 'number' || !Number.isFinite(value)) return false;
  if (value < 0 || value > 100) return false;
  const scaled = value * 100;
  return Math.abs(scaled - Math.round(scaled)) < 1e-6;
}

export function validatePricingInput(input: {
  hostCommissionPercent: number;
  serviceFeeEnabled: boolean;
  serviceFeePercent: number;
  gstEnabled: boolean;
  gstPercent: number;
  reason: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!isValidPercentValue(input.hostCommissionPercent)) {
    errors.hostCommissionPercent =
      'Enter a percentage between 0 and 100 with up to 2 decimal places.';
  }

  if (input.serviceFeeEnabled && !isValidPercentValue(input.serviceFeePercent)) {
    errors.serviceFeePercent =
      'Enter a service fee between 0 and 100 with up to 2 decimal places.';
  }

  if (
    input.serviceFeeEnabled &&
    input.gstEnabled &&
    !isValidPercentValue(input.gstPercent)
  ) {
    errors.gstPercent =
      'Enter a GST percentage between 0 and 100 with up to 2 decimal places.';
  }

  const trimmedReason = (input.reason || '').trim();
  if (trimmedReason.length < 10) {
    errors.reason = 'Reason must be at least 10 characters.';
  } else if (trimmedReason.length > 500) {
    errors.reason = 'Reason cannot exceed 500 characters.';
  }

  return errors;
}

export function hasPricingChanged(
  initial: AdminPricingValues,
  current: AdminPricingValues
): boolean {
  if (initial.hostCommissionPercent !== current.hostCommissionPercent) return true;
  if (initial.serviceFeeEnabled !== current.serviceFeeEnabled) return true;
  if (current.serviceFeeEnabled && initial.serviceFeePercent !== current.serviceFeePercent) {
    return true;
  }
  if (initial.gstEnabled !== current.gstEnabled) return true;
  if (
    current.serviceFeeEnabled &&
    current.gstEnabled &&
    initial.gstPercent !== current.gstPercent
  ) {
    return true;
  }
  return false;
}

export interface PricingDeltaItem {
  key: string;
  label: string;
  oldDisplay: string;
  newDisplay: string;
  chipLabel: string;
}

export function formatPercentShort(val: number): string {
  if (!Number.isFinite(val)) return '0%';
  const rounded = Math.round(val * 100) / 100;
  return `${rounded}%`;
}

export function computePricingDeltas(
  previous: AdminPricingValues | null | undefined,
  current: AdminPricingValues
): PricingDeltaItem[] {
  if (!previous) {
    return [];
  }

  const deltas: PricingDeltaItem[] = [];

  if (previous.hostCommissionPercent !== current.hostCommissionPercent) {
    const oldDisplay = formatPercentShort(previous.hostCommissionPercent);
    const newDisplay = formatPercentShort(current.hostCommissionPercent);
    deltas.push({
      key: 'hostCommissionPercent',
      label: 'Platform commission',
      oldDisplay,
      newDisplay,
      chipLabel: `Commission: ${oldDisplay} → ${newDisplay}`,
    });
  }

  if (previous.serviceFeeEnabled !== current.serviceFeeEnabled) {
    const oldDisplay = previous.serviceFeeEnabled
      ? `On (${formatPercentShort(previous.serviceFeePercent)})`
      : 'Off';
    const newDisplay = current.serviceFeeEnabled
      ? `On (${formatPercentShort(current.serviceFeePercent)})`
      : 'Off';
    deltas.push({
      key: 'serviceFee',
      label: 'Service fee',
      oldDisplay,
      newDisplay,
      chipLabel: `Service fee: ${oldDisplay} → ${newDisplay}`,
    });
  } else if (
    current.serviceFeeEnabled &&
    previous.serviceFeePercent !== current.serviceFeePercent
  ) {
    const oldDisplay = formatPercentShort(previous.serviceFeePercent);
    const newDisplay = formatPercentShort(current.serviceFeePercent);
    deltas.push({
      key: 'serviceFeePercent',
      label: 'Service fee',
      oldDisplay,
      newDisplay,
      chipLabel: `Service fee: ${oldDisplay} → ${newDisplay}`,
    });
  }

  if (previous.gstEnabled !== current.gstEnabled) {
    const oldDisplay = previous.gstEnabled
      ? `On (${formatPercentShort(previous.gstPercent)})`
      : 'Off';
    const newDisplay = current.gstEnabled
      ? `On (${formatPercentShort(current.gstPercent)})`
      : 'Off';
    deltas.push({
      key: 'gst',
      label: 'GST on service fee',
      oldDisplay,
      newDisplay,
      chipLabel: `GST: ${oldDisplay} → ${newDisplay}`,
    });
  } else if (
    current.gstEnabled &&
    previous.gstPercent !== current.gstPercent
  ) {
    const oldDisplay = formatPercentShort(previous.gstPercent);
    const newDisplay = formatPercentShort(current.gstPercent);
    deltas.push({
      key: 'gstPercent',
      label: 'GST on service fee',
      oldDisplay,
      newDisplay,
      chipLabel: `GST: ${oldDisplay} → ${newDisplay}`,
    });
  }

  return deltas;
}

export function formatPricingVersionChip(
  version: number | string | undefined | null
): string {
  if (version === null || version === undefined || version === '') return '—';
  const str = String(version).trim();
  if (!str) return '—';
  return /^\d+$/.test(str) ? `s${str}` : str;
}

export function formatPricingHistoryActor(
  changedByName: string | null | undefined
): string {
  const trimmed = typeof changedByName === 'string' ? changedByName.trim() : '';
  return trimmed || 'System';
}

export function formatSettingsIstDateTime(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '—';
  const trimmed = isoStr.trim();
  if (!trimmed) return '—';
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTz ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  const formatted = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date);

  return `${formatted} IST`;
}

export function formatSettingsIstDate(isoStr?: string | null): string {
  if (!isoStr || typeof isoStr !== 'string') return '—';
  const trimmed = isoStr.trim();
  if (!trimmed) return '—';
  const hasTz = /(?:Z|[+-]\d{2}:?\d{2})$/i.test(trimmed);
  const date = new Date(hasTz ? trimmed : `${trimmed}Z`);
  if (isNaN(date.getTime())) return trimmed;

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function isValidSupportPhone(phone: string): boolean {
  const trimmed = (phone || '').trim();
  if (!trimmed) return false;
  if (!/^\+?[\d\s-]+$/.test(trimmed)) return false;
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 18;
}

export function isValidHttpsWebsite(website: string | null | undefined): boolean {
  const trimmed = (website || '').trim();
  if (!trimmed) return true; // optional
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

export function validateCompanyInput(
  input: UpdateAdminCompanyRequest
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.legalName || input.legalName.trim().length < 2) {
    errors.legalName = 'Legal entity name is required.';
  }

  const cin = (input.cin || '').trim().toUpperCase();
  if (!CIN_REGEX.test(cin)) {
    errors.cin =
      'CIN must be 21 characters (L or U, 5 digits, 2 letters, 4 digits, 3 letters, 6 digits).';
  }

  const gstin = (input.gstin || '').trim().toUpperCase();
  if (!GSTIN_REGEX.test(gstin)) {
    errors.gstin = 'GSTIN must be 15 characters (e.g. 29AAACP1234M1Z5).';
  }

  if (!input.address || input.address.trim().length < 5) {
    errors.address = 'Registered office address is required.';
  }

  if (!input.state || !input.state.trim()) {
    errors.state = 'Please select a state.';
  }

  if (!input.city || !input.city.trim()) {
    errors.city = 'Please select a city.';
  }

  const pincode = (input.pincode || '').trim();
  if (!PIN_REGEX.test(pincode)) {
    errors.pincode = 'PIN code must be 6 digits and cannot start with 0.';
  }

  const supportEmail = (input.supportEmail || '').trim();
  if (!EMAIL_REGEX.test(supportEmail)) {
    errors.supportEmail = 'Enter a valid support email address.';
  }

  if (!isValidSupportPhone(input.supportPhone)) {
    errors.supportPhone =
      'Phone must contain 8 to 18 digits (may start with +, spaces and hyphens allowed).';
  }

  if (!isValidHttpsWebsite(input.website)) {
    errors.website = 'Website must be a valid https:// URL.';
  }

  return errors;
}

export function validateProfileName(fullName: string): string | null {
  const trimmed = (fullName || '').trim();
  if (trimmed.length < 2 || trimmed.length > 100) {
    return 'Full name must be between 2 and 100 characters.';
  }
  return null;
}

export function validatePasswordChangeInput(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.currentPassword) {
    errors.currentPassword = 'Current password is required.';
  }

  const np = input.newPassword || '';
  if (np.length < 8 || np.length > 72 || !/[A-Za-z]/.test(np) || !/[0-9]/.test(np)) {
    errors.newPassword = 'Password must be 8 to 72 characters with a letter and a number.';
  } else if (input.currentPassword && np === input.currentPassword) {
    errors.newPassword = 'New password must be different from your current password.';
  }

  if (input.confirmPassword !== np) {
    errors.confirmPassword = 'Passwords do not match.';
  }

  return errors;
}

export function extractSettingsErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const e = err as Record<string, any>;
  return String(
    e?.response?.data?.error ||
      e?.response?.data?.errorCode ||
      e?.code ||
      ''
  )
    .trim()
    .toUpperCase();
}

export function formatSettingsErrorMessage(
  err: unknown,
  fallback: string = 'Something went wrong. Please try again.'
): string {
  const code = extractSettingsErrorCode(err);
  const e = err as Record<string, any> | undefined;
  const serverMessage =
    typeof e?.response?.data?.message === 'string' && e.response.data.message.trim()
      ? e.response.data.message.trim()
      : typeof e?.message === 'string' && e.message.trim()
      ? e.message.trim()
      : '';

  switch (code) {
    case 'INVALID_INPUT':
    case 'NO_CHANGES':
    case 'PASSWORD_UPDATE_FAILED':
      return serverMessage || fallback;
    case 'FORBIDDEN_ROLE':
      return "Your role can't do this";
    case 'NOT_AN_ADMIN':
      return serverMessage || "You don't have administrative access.";
    case 'USER_NOT_FOUND':
      return serverMessage || 'User not found.';
    case 'USER_BLOCKED':
      return "Blocked users can't be made admins";
    case 'SUPER_ADMIN_PROTECTED':
      return "The Super Admin can't be changed";
    case 'CANNOT_CHANGE_OWN_ROLE':
      return "You can't change your own role";
    case 'INVALID_CURRENT_PASSWORD':
      return 'The current password is incorrect';
    case 'PRICING_NOT_CONFIGURED':
      return 'Pricing has not been set up on the server yet. Ask a developer to run the pricing seed.';
    default:
      if (e?.response?.status === 403) {
        return "Your role can't do this";
      }
      return serverMessage || fallback;
  }
}
