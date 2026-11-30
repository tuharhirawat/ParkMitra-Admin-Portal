import {
  MAX_DAY_MINUTES,
  END_OF_DAY_MINUTES,
  DEFAULT_TIMEZONE,
} from '../constants/bookingConstants';

/**
 * Formats a "HH:mm" or "HH:mm:ss" time string as "HH:mm:ss" for backend API payloads.
 */
export function formatTimeForDB(time: string): string {
  if (!time || typeof time !== 'string') return '00:00:00';
  const raw = (time.includes('T') ? time.split('T')[1] : time).trim();
  const parts = raw.split(':');
  const hh = String(Math.min(23, Math.max(0, parseInt(parts[0] || '0', 10) || 0))).padStart(2, '0');
  const mm = String(Math.min(59, Math.max(0, parseInt(parts[1] || '0', 10) || 0))).padStart(2, '0');
  const ss = String(Math.min(59, Math.max(0, parseInt(parts[2] || '0', 10) || 0))).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

/**
 * Converts a "HH:mm" time string into total minutes elapsed from midnight (00:00).
 */
export function toMinutes(time: string): number {
  if (!time) return 0;
  // If time is full ISO, extract HH:mm
  if (time.includes('T')) {
    const parts = time.split('T')[1].split(':');
    return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
  }
  const [hours, minutes] = time.split(':').map((v) => parseInt(v, 10));
  return (isNaN(hours) ? 0 : hours * 60) + (isNaN(minutes) ? 0 : minutes);
}

/**
 * Adds minutes to a "HH:mm" time string, returning the new "HH:mm".
 */
export function addMinutesToTime(time: string, minutesToAdd: number): string {
  const currentTotal = toMinutes(time);
  const newTotal = (currentTotal + minutesToAdd) % MAX_DAY_MINUTES;
  const normalized = newTotal < 0 ? newTotal + MAX_DAY_MINUTES : newTotal;
  const hours = Math.floor(normalized / 60);
  const minutes = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Returns current timestamp object.
 */
export function getAppNow(): Date {
  return new Date();
}

/**
 * Returns current date string "YYYY-MM-DD" formatted in the target timezone (default Asia/Kolkata).
 */
export function getAppToday(timezone: string = DEFAULT_TIMEZONE): string {
  const now = getAppNow();
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

/**
 * Returns current time string "HH:mm" formatted in the target timezone (default Asia/Kolkata).
 */
export function getCurrentTime(timezone: string = DEFAULT_TIMEZONE): string {
  const now = getAppNow();
  try {
    const formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    return formatter.format(now);
  } catch {
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}

/**
 * Checks whether a given "YYYY-MM-DD" date string represents today in the target timezone.
 */
export function isTodayInTimezone(dateStr: string, timezone: string = DEFAULT_TIMEZONE): boolean {
  if (!dateStr) return false;
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
  return cleanDate === getAppToday(timezone);
}

/**
 * Validates whether a requested date and time are in the past according to the target timezone.
 * Returns true if the given date + time is in the past, false otherwise.
 */
export function validatePastTime(dateStr: string, timeStr: string, timezone: string = DEFAULT_TIMEZONE): boolean {
  const today = getAppToday(timezone);
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;

  if (cleanDate < today) return true;
  if (cleanDate > today) return false;

  // On the same day, compare minutes
  const currentTime = getCurrentTime(timezone);
  return toMinutes(timeStr) < toMinutes(currentTime);
}

/**
 * Clamps duration minutes so that start + duration does not overflow beyond END_OF_DAY_MINUTES (23:59).
 */
export function clampDurationToStart(startMinutes: number, durationMinutes: number): number {
  if (startMinutes + durationMinutes > END_OF_DAY_MINUTES) {
    return Math.max(0, END_OF_DAY_MINUTES - startMinutes);
  }
  return durationMinutes;
}
