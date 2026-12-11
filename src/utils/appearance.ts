export type AvatarToneIndex = 1 | 2 | 3 | 4 | 5 | 6;

export type StatusDotTone = 'ok' | 'warn' | 'info' | 'bad' | 'neutral';

/**
 * Deterministic hash mapping any identifier (userId, driverName, hostName, etc.)
 * to one of the 6 avatar palette slots (--av-1 .. --av-6).
 */
export function hashIdToAvatarIndex(id: string | null | undefined): AvatarToneIndex {
  const normalized = (id ?? '').trim();
  if (!normalized) return 1;

  let hash = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    hash ^= normalized.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }

  return ((hash % 6) + 1) as AvatarToneIndex;
}

/**
 * Extracts a 1-2 character uppercase monogram from a display name.
 */
export function getMonogram(name: string | null | undefined): string {
  const parts = (name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return 'U';
  if (parts.length === 1) {
    return Array.from(parts[0]).slice(0, 2).join('').toUpperCase();
  }
  const first = Array.from(parts[0])[0] ?? '';
  const last = Array.from(parts[parts.length - 1])[0] ?? '';
  return `${first}${last}`.toUpperCase() || 'U';
}

const OK_STATUSES = new Set([
  'live',
  'active',
  'parked_now',
  'parked now',
  'confirmed',
  'verified',
  'paid',
  'settled',
  'success',
]);

const WARN_STATUSES = new Set([
  'pending',
  'pending_review',
  'pending review',
  'under_review',
  'under review',
  'scheduled',
  'disabled',
  'hold',
  'on_hold',
  'on hold',
]);

const INFO_STATUSES = new Set([
  'upcoming',
  'info',
  'processing',
]);

const BAD_STATUSES = new Set([
  'rejected',
  'blocked',
  'cancelled',
  'canceled',
  'expired',
  'failed',
  'overdue',
]);

const NEUTRAL_STATUSES = new Set([
  'completed',
  'hidden',
  'inactive',
  'draft',
]);

/**
 * Maps semantic status labels/enums to one of the 5 dot tones:
 * ok | warn | info | bad | neutral.
 */
export function getStatusDotTone(status: string | null | undefined): StatusDotTone {
  const key = (status ?? '').trim().toLowerCase();
  if (!key) return 'neutral';
  if (OK_STATUSES.has(key)) return 'ok';
  if (WARN_STATUSES.has(key)) return 'warn';
  if (INFO_STATUSES.has(key)) return 'info';
  if (BAD_STATUSES.has(key)) return 'bad';
  if (NEUTRAL_STATUSES.has(key)) return 'neutral';
  return 'neutral';
}
