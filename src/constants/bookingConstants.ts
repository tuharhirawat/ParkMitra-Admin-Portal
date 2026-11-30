/**
 * Booking constants shared across the ParkMitra platform.
 */

// Maximum minutes in a single calendar day
export const MAX_DAY_MINUTES = 1440;

// Booking duration and time-window constants (aligned with customer app)
export const MIN_DURATION = 30;
export const STEP_DURATION = 15;
export const DEFAULT_DURATION_MINUTES = 60;
export const END_OF_DAY_MINUTES = 23 * 60 + 59; // 1439 (23:59)
export const LATEST_VALID_START = END_OF_DAY_MINUTES - MIN_DURATION; // 1409 (23:29)

// Default platform operational timezone
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// Banner image guidance constants
export const BANNER_RECOMMENDED_DIMENSIONS = '1200 x 400 px (3:1 aspect ratio)';
export const BANNER_MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const BANNER_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
