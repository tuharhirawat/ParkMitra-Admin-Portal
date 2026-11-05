/**
 * Booking constants shared across the ParkMitra platform.
 */

// Maximum minutes in a single calendar day
export const MAX_DAY_MINUTES = 1440;

// TODO(ALIGN): align with customer portal duration steps (30 minutes increments)
export const STEP_DURATION = 30;

// Default platform operational timezone
export const DEFAULT_TIMEZONE = 'Asia/Kolkata';

// Banner image guidance constants
export const BANNER_RECOMMENDED_DIMENSIONS = '1200 x 400 px (3:1 aspect ratio)';
export const BANNER_MAX_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
export const BANNER_ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
