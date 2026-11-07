import { AMENITIES, ALLOWED_AMENITY_VALUES } from '../constants/amenities';
import { SpotSlot } from '../types';

export interface SpotCapacity {
  fourWheeler: number;
  twoWheeler: number;
  evCharging: number;
}

/**
 * Formats a preview line of the slots that will be generated for a parking space.
 * Example: "16 four-wheeler bays (A-01 to A-16), 25 two-wheeler bays (TW-01 to TW-25), 4 EV bays (EV-01 to EV-04)"
 */
export function formatSlotsPreview(capacity: SpotCapacity): string {
  const parts: string[] = [];

  if (capacity.fourWheeler > 0) {
    const endCode = `A-${String(capacity.fourWheeler).padStart(2, '0')}`;
    parts.push(
      `${capacity.fourWheeler} four-wheeler bay${capacity.fourWheeler > 1 ? 's' : ''} (A-01 to ${endCode})`
    );
  }

  if (capacity.twoWheeler > 0) {
    const endCode = `TW-${String(capacity.twoWheeler).padStart(2, '0')}`;
    parts.push(
      `${capacity.twoWheeler} two-wheeler bay${capacity.twoWheeler > 1 ? 's' : ''} (TW-01 to ${endCode})`
    );
  }

  if (capacity.evCharging > 0) {
    const endCode = `EV-${String(capacity.evCharging).padStart(2, '0')}`;
    parts.push(
      `${capacity.evCharging} EV bay${capacity.evCharging > 1 ? 's' : ''} (EV-01 to ${endCode})`
    );
  }

  return parts.length > 0 ? parts.join(', ') : '0 bays configured';
}

/**
 * Generates slot records with canonical slot codes for the facility.
 */
export function generateSpotSlots(spotId: string, capacity: SpotCapacity): SpotSlot[] {
  const slots: SpotSlot[] = [];

  for (let i = 1; i <= capacity.fourWheeler; i++) {
    const code = `A-${String(i).padStart(2, '0')}`;
    slots.push({
      slotId: `${spotId}-${code}`,
      code,
      category: 'car',
    });
  }

  for (let i = 1; i <= capacity.twoWheeler; i++) {
    const code = `TW-${String(i).padStart(2, '0')}`;
    slots.push({
      slotId: `${spotId}-${code}`,
      code,
      category: 'bike',
    });
  }

  for (let i = 1; i <= capacity.evCharging; i++) {
    const code = `EV-${String(i).padStart(2, '0')}`;
    slots.push({
      slotId: `${spotId}-${code}`,
      code,
      category: 'ev',
    });
  }

  return slots;
}

/**
 * Derives the active vehicle types array based on configured capacities.
 * Maps 4-wheeler to "car" and 2-wheeler to "bike".
 * TODO(ALIGN): decide how EV bays map in the backend.
 */
export function deriveVehicleTypes(capacity: SpotCapacity): ('car' | 'bike')[] {
  const types: ('car' | 'bike')[] = [];
  if (capacity.fourWheeler > 0) types.push('car');
  if (capacity.twoWheeler > 0) types.push('bike');
  return types;
}

/**
 * Masks Indian phone numbers for privacy in combobox / summaries.
 * Example: "+91 98105 44332" -> "+91 98105 •••••"
 */
export function maskMobileNumber(phone: string): string {
  if (!phone) return '';
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) {
    const last4 = digits.slice(-4);
    const prefix = phone.startsWith('+91') ? '+91 ' : '';
    const firstPart = digits.slice(-10, -5);
    return `${prefix}${firstPart} •••••`;
  }
  return phone.replace(/\d(?=\d{3})/g, '•');
}

/**
 * Validates geographic coordinates to mainland Indian territory boundaries (lat 6-38, lng 68-98).
 */
export function isValidIndiaCoordinates(lat: number, lng: number): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (isNaN(lat) || isNaN(lng)) return false;
  return lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98;
}

/**
 * Validates that an array of amenities contains only known allowed values with no duplicates.
 */
export function validateAmenityFeatures(features: string[]): boolean {
  if (!Array.isArray(features)) return false;
  const unique = new Set(features);
  if (unique.size !== features.length) return false;
  return features.every((f) => ALLOWED_AMENITY_VALUES.includes(f));
}
