import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { dashboardService } from '../services/dashboardService';
import { AdminDashboard } from '../types';

export function useAdminDashboard(
  month: string,
  options?: { enabled?: boolean }
) {
  return useQuery<AdminDashboard>({
    queryKey: ['adminDashboard', month],
    queryFn: ({ signal }) => dashboardService.getAdminDashboard(month, signal),
    placeholderData: keepPreviousData,
    staleTime: 60000,
    refetchInterval: 60000,
    refetchIntervalInBackground: false,
    enabled: options?.enabled !== false,
    retry: (failureCount, error: any) => {
      const status = error?.response?.status ?? error?.status;
      if (status === 401 || status === 403 || status === 404) {
        return false;
      }
      return failureCount < 1;
    },
  });
}
