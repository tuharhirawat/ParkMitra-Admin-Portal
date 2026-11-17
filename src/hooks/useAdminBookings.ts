import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { bookingsService } from '../services/bookingsService';
import { normalizeBookingsQuery } from '../utils/bookings';
import {
  AdminBookingsQuery,
  AdminBookingsListResponse,
  AdminBookingDetail,
  AdminBookingsFilterOptionsResponse,
} from '../types';

// Filtering, sorting, searching and paging stay on the SERVER: never load all bookings into the browser and never filter or sort them client-side.
export function useAdminBookingsList(
  rawQuery: AdminBookingsQuery,
  options?: { enabled?: boolean; refetchInterval?: number | false }
) {
  const normalizedQuery = normalizeBookingsQuery(rawQuery);

  return useQuery<AdminBookingsListResponse>({
    queryKey: ['adminBookings', 'list', normalizedQuery],
    queryFn: ({ signal }) => bookingsService.getAdminBookings(normalizedQuery, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    refetchInterval: options?.refetchInterval !== undefined ? options.refetchInterval : 60000,
    refetchIntervalInBackground: false,
    enabled: options?.enabled !== false,
  });
}

export function useAdminBooking(id: string | null) {
  return useQuery<AdminBookingDetail>({
    queryKey: ['adminBookings', 'detail', id],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('Booking ID is required');
      return bookingsService.getAdminBookingById(id, signal);
    },
    enabled: Boolean(id),
    staleTime: 30000,
  });
}

export function useAdminBookingFilterOptions() {
  return useQuery<AdminBookingsFilterOptionsResponse>({
    queryKey: ['adminBookings', 'filterOptions'],
    queryFn: ({ signal }) => bookingsService.getBookingFilterOptions(signal),
    staleTime: Infinity,
  });
}
