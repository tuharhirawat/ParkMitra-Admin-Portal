import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { settingsService } from '../services/settingsService';
import { usersService } from '../services/usersService';
import {
  AdminCompany,
  AdminPricing,
  AdminPricingHistoryPage,
  AdminProfile,
  AdminTeamPage,
  AdminUsersListResponse,
  ChangeAdminPasswordRequest,
  UpdateAdminCompanyRequest,
  UpdateAdminPricingRequest,
} from '../types';

const settingsRetry = (failureCount: number, error: any) => {
  const status = error?.response?.status ?? error?.status;
  if (status === 401 || status === 403 || status === 404 || status === 409) {
    return false;
  }
  return failureCount < 1;
};

export function useAdminPricing(options?: { enabled?: boolean }) {
  return useQuery<AdminPricing>({
    queryKey: ['adminSettings', 'pricing'],
    queryFn: ({ signal }) => settingsService.getRealPricing(signal),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useAdminPricingHistory(
  page: number,
  options?: { enabled?: boolean }
) {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  return useQuery<AdminPricingHistoryPage>({
    queryKey: ['adminSettings', 'pricingHistory', safePage],
    queryFn: ({ signal }) => settingsService.getRealPricingHistory(safePage, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useUpdateAdminPricing() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateAdminPricingRequest) =>
      settingsService.updateRealPricing(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['adminSettings', 'pricing'], updated);
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'pricing'] });
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'pricingHistory'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'pricing'] });
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'pricingHistory'] });
    },
  });
}

export function useAdminCompany(options?: { enabled?: boolean }) {
  return useQuery<AdminCompany>({
    queryKey: ['adminSettings', 'company'],
    queryFn: ({ signal }) => settingsService.getRealCompany(signal),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useUpdateAdminCompany() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: UpdateAdminCompanyRequest) =>
      settingsService.updateRealCompany(payload),
    onSuccess: (updated) => {
      queryClient.setQueryData(['adminSettings', 'company'], updated);
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'company'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'company'] });
    },
  });
}

export function useAdminLocationStates(options?: { enabled?: boolean }) {
  return useQuery<string[]>({
    queryKey: ['adminSettings', 'locations', 'states'],
    queryFn: ({ signal }) => settingsService.getRealLocationStates(signal),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useAdminLocationCities(
  state: string,
  options?: { enabled?: boolean }
) {
  const trimmedState = (state || '').trim();
  return useQuery<string[]>({
    queryKey: ['adminSettings', 'locations', 'cities', trimmedState],
    queryFn: ({ signal }) => settingsService.getRealLocationCities(trimmedState, signal),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: Boolean(trimmedState) && options?.enabled !== false,
  });
}

export function useAdminTeam(page: number, options?: { enabled?: boolean }) {
  const safePage = Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1;
  return useQuery<AdminTeamPage>({
    queryKey: ['adminSettings', 'team', safePage],
    queryFn: ({ signal }) => settingsService.getRealTeam(safePage, signal),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useUpdateAdminTeamRole() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: string }) =>
      settingsService.updateRealTeamRole(userId, role),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'team'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'team'] });
    },
  });
}

export function useRemoveAdminTeamMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) => settingsService.removeRealTeamMember(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'team'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'team'] });
    },
  });
}

export function useSearchUsersForAdmin(
  search: string,
  options?: { enabled?: boolean }
) {
  const trimmed = (search || '').trim();
  return useQuery<AdminUsersListResponse>({
    queryKey: ['adminSettings', 'userSearch', trimmed],
    queryFn: ({ signal }) =>
      usersService.getDirectoryUsers(
        {
          search: trimmed,
          statuses: ['active'],
          page: 1,
        },
        signal
      ),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: trimmed.length >= 3 && options?.enabled !== false,
  });
}

export function useAdminProfile(options?: { enabled?: boolean }) {
  return useQuery<AdminProfile>({
    queryKey: ['adminSettings', 'profile'],
    queryFn: ({ signal }) => settingsService.getRealProfile(signal),
    staleTime: 30_000,
    retry: settingsRetry,
    enabled: options?.enabled !== false,
  });
}

export function useUpdateAdminProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fullName: string) => settingsService.updateRealProfile(fullName),
    onSuccess: (updated) => {
      queryClient.setQueryData(['adminSettings', 'profile'], updated);
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'profile'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSettings', 'profile'] });
    },
  });
}

export function useChangeAdminPassword() {
  return useMutation({
    mutationFn: (payload: ChangeAdminPasswordRequest) =>
      settingsService.changeRealPassword(payload),
  });
}
