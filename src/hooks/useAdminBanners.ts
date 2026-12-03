import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { bannersService } from '../services/bannersService';
import { extractBannerErrorCode, normalizeBannersQuery } from '../utils/banners';
import {
  AdminBanner,
  AdminBannersListResponse,
  AdminBannersQuery,
  AdminBannerUpsertRequest,
} from '../types';

export function useAdminBanners(
  rawQuery: AdminBannersQuery,
  options?: { enabled?: boolean }
) {
  const normalizedQuery = normalizeBannersQuery(rawQuery);

  return useQuery<AdminBannersListResponse>({
    queryKey: ['adminBanners', 'list', normalizedQuery],
    queryFn: ({ signal }) => bannersService.getAdminBanners(normalizedQuery, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled: options?.enabled !== false,
  });
}

export function useCreateAdminBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (payload: AdminBannerUpsertRequest) =>
      bannersService.createAdminBanner(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminBanners'] });
    },
  });
}

export function useUpdateAdminBanner() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: AdminBannerUpsertRequest;
    }) => bannersService.updateAdminBanner(id, payload),
    onSuccess: (updatedBanner) => {
      queryClient.setQueriesData<AdminBannersListResponse>(
        { queryKey: ['adminBanners', 'list'] },
        (old) => {
          if (!old) return old;
          return {
            ...old,
            data: old.data.map((item) =>
              item.id === updatedBanner.id ? updatedBanner : item
            ),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['adminBanners'] });
    },
    onError: (err) => {
      if (extractBannerErrorCode(err) === 'BANNER_EXPIRED' || (err as any)?.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['adminBanners'] });
      }
    },
  });
}

export function useUpdateAdminBannerStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      bannersService.updateAdminBannerStatus(id, isActive),
    onSuccess: (updatedBanner: AdminBanner) => {
      queryClient.setQueriesData<AdminBannersListResponse>(
        { queryKey: ['adminBanners', 'list'] },
        (old) => {
          if (!old) return old;
          const prevItem = old.data.find((b) => b.id === updatedBanner.id);
          const nextCounts = { ...old.counts };
          if (prevItem && prevItem.status !== updatedBanner.status) {
            if (prevItem.status in nextCounts) {
              nextCounts[prevItem.status] = Math.max(0, nextCounts[prevItem.status] - 1);
            }
            if (updatedBanner.status in nextCounts) {
              nextCounts[updatedBanner.status] = nextCounts[updatedBanner.status] + 1;
            }
          }
          return {
            ...old,
            counts: nextCounts,
            data: old.data.map((item) =>
              item.id === updatedBanner.id ? updatedBanner : item
            ),
          };
        }
      );
      queryClient.invalidateQueries({ queryKey: ['adminBanners'] });
    },
    onError: (err) => {
      if (extractBannerErrorCode(err) === 'BANNER_EXPIRED' || (err as any)?.response?.status === 409) {
        queryClient.invalidateQueries({ queryKey: ['adminBanners'] });
      }
    },
  });
}
