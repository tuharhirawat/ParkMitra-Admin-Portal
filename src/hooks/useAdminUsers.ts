import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { usersService } from '../services/usersService';
import { normalizeUsersQuery } from '../utils/users';
import {
  AdminUsersQuery,
  AdminUsersListResponse,
  AdminDirectoryUserDetail,
  AdminUserBookingsResponse,
  AdminUserSpotsResponse,
  DirectoryUserStatus,
} from '../types';

// Filtering, sorting, searching and paging stay on the SERVER: never load all users into the browser and never filter or sort them client-side.
export function useAdminUsersList(rawQuery: AdminUsersQuery, options?: { enabled?: boolean }) {
  const normalizedQuery = normalizeUsersQuery(rawQuery);

  return useQuery<AdminUsersListResponse>({
    queryKey: ['adminUsers', 'list', normalizedQuery],
    queryFn: ({ signal }) => usersService.getDirectoryUsers(normalizedQuery, signal),
    placeholderData: keepPreviousData,
    enabled: options?.enabled !== false,
  });
}

export function useAdminUser(id: string | null) {
  return useQuery<AdminDirectoryUserDetail>({
    queryKey: ['adminUsers', 'detail', id],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('User ID is required');
      return usersService.getDirectoryUserById(id, signal);
    },
    enabled: Boolean(id),
  });
}

export function useAdminUserBookings(id: string | null, page: number = 1, isEnabled: boolean = true) {
  return useQuery<AdminUserBookingsResponse>({
    queryKey: ['adminUsers', 'bookings', id, page],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('User ID is required');
      return usersService.getDirectoryUserBookings(id, page, signal);
    },
    enabled: Boolean(id) && isEnabled,
    placeholderData: (prev, previousQuery) =>
      previousQuery?.queryKey?.[2] === id ? prev : undefined,
  });
}

export function useAdminUserSpots(id: string | null, page: number = 1, isEnabled: boolean = true) {
  return useQuery<AdminUserSpotsResponse>({
    queryKey: ['adminUsers', 'spots', id, page],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('User ID is required');
      return usersService.getDirectoryUserSpots(id, page, signal);
    },
    enabled: Boolean(id) && isEnabled,
    placeholderData: (prev, previousQuery) =>
      previousQuery?.queryKey?.[2] === id ? prev : undefined,
  });
}

export function useUpdateUserStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      status,
      reason,
    }: {
      id: string;
      status: DirectoryUserStatus;
      reason?: string;
    }) => usersService.updateDirectoryUserStatus(id, status, reason),
    onSuccess: (updatedUser) => {
      // Write the returned user into the detail cache
      queryClient.setQueryData(['adminUsers', 'detail', updatedUser.id], updatedUser);
      // Invalidate the list queries (the status and summary counts changed, and user may leave current filter)
      queryClient.invalidateQueries({ queryKey: ['adminUsers', 'list'] });
    },
  });
}
