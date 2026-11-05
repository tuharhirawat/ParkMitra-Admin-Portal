import { INDIAN_STATES_AND_CITIES, IndianState, IndianCity } from '../data/locations';

/**
 * Locations service for Indian administrative divisions.
 * TODO(API): use the same location data as the customer portal.
 * Endpoints: GET /admin/locations/states, GET /admin/locations/states/:stateId/cities
 */
export const locationsService = {
  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/locations/states
   * Returns list of all Indian states and Union Territories.
   */
  async getStates(): Promise<IndianState[]> {
    // Simulated network delay
    await new Promise((resolve) => setTimeout(resolve, 50));
    return INDIAN_STATES_AND_CITIES.map((s) => ({
      code: s.code,
      name: s.name,
      cities: s.cities,
    }));
  },

  /**
   * TODO(API): Replace with real call.
   * Endpoint: GET /admin/locations/states/:stateId/cities
   * Returns cities for a given state name or code.
   */
  async getCities(stateIdentifier: string): Promise<IndianCity[]> {
    await new Promise((resolve) => setTimeout(resolve, 50));
    const normalized = stateIdentifier.trim().toLowerCase();
    const state = INDIAN_STATES_AND_CITIES.find(
      (s) => s.code.toLowerCase() === normalized || s.name.toLowerCase() === normalized
    );
    return state ? state.cities : [];
  },
};
