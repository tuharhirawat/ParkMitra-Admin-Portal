import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { revenueService } from '../services/revenueService';
import {
  normalizeHostBalancesQuery,
  normalizePayoutsQuery,
  normalizeRefundsQuery,
} from '../utils/revenue';
import {
  AdminRevenueOverview,
  AdminStatement,
  AdminHostBalanceLinesPage,
  AdminHostBalanceLinesQuery,
  AdminHostBalancesQuery,
  AdminHostBalancesPage,
  AdminPayoutsQuery,
  AdminPayoutsPage,
  AdminPayoutDetail,
  AdminPayoutItemsPage,
  AdminRefundsQuery,
  AdminRefundsPage,
  AdminCreatePayoutRequest,
  AdminMarkPayoutPaidRequest,
  AdminHoldPayoutRequest,
  AdminMarkRefundedRequest,
} from '../types';

function shouldRetryRevenueQuery(failureCount: number, error: any): boolean {
  const status = error?.response?.status ?? error?.status;
  if (status === 401 || status === 403 || status === 404) {
    return false;
  }
  return failureCount < 1;
}

export function useAdminRevenueOverview(month: string, enabled: boolean = true) {
  return useQuery<AdminRevenueOverview>({
    queryKey: ['adminRevenue', 'overview', month],
    queryFn: ({ signal }) => revenueService.getRevenueOverview(month, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminRevenueStatement(month: string, enabled: boolean = false) {
  return useQuery<AdminStatement>({
    queryKey: ['adminRevenue', 'statement', month],
    queryFn: ({ signal }) => revenueService.getRevenueStatement(month, signal),
    staleTime: 30000,
    enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminHostBalances(
  rawQuery: AdminHostBalancesQuery,
  enabled: boolean = true
) {
  const normalized = normalizeHostBalancesQuery(rawQuery);
  return useQuery<AdminHostBalancesPage>({
    queryKey: ['adminRevenue', 'hostBalances', normalized],
    queryFn: ({ signal }) => revenueService.getHostBalances(normalized, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminHostBalanceLines(
  hostId: string | null,
  query: AdminHostBalanceLinesQuery,
  enabled: boolean = true
) {
  const normalizedThroughDate =
    query.throughDate && /^\d{4}-\d{2}-\d{2}$/.test(query.throughDate.trim())
      ? query.throughDate.trim()
      : undefined;
  const normalizedPage =
    typeof query.page === 'number' && query.page > 0 ? Math.floor(query.page) : 1;

  return useQuery<AdminHostBalanceLinesPage>({
    queryKey: ['adminRevenue', 'hostBalanceLines', hostId, normalizedThroughDate ?? '', normalizedPage],
    queryFn: ({ signal }) => {
      if (!hostId) throw new Error('Host ID is required');
      return revenueService.getHostBalanceLines(
        hostId,
        { throughDate: normalizedThroughDate, page: normalizedPage },
        signal
      );
    },
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled: Boolean(hostId) && enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminPayoutsList(
  rawQuery: AdminPayoutsQuery,
  enabled: boolean = true
) {
  const normalized = normalizePayoutsQuery(rawQuery);
  return useQuery<AdminPayoutsPage>({
    queryKey: ['adminRevenue', 'payouts', normalized],
    queryFn: ({ signal }) => revenueService.getAdminPayouts(normalized, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminPayoutDetail(id: string | null, enabled: boolean = true) {
  return useQuery<AdminPayoutDetail>({
    queryKey: ['adminRevenue', 'payoutDetail', id],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('Payout ID is required');
      return revenueService.getAdminPayoutById(id, signal);
    },
    staleTime: 30000,
    enabled: Boolean(id) && enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useAdminPayoutItems(
  id: string | null,
  page: number = 1,
  enabled: boolean = true
) {
  return useQuery<AdminPayoutItemsPage>({
    queryKey: ['adminRevenue', 'payoutItems', id, page],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('Payout ID is required');
      return revenueService.getAdminPayoutItems(id, page, signal);
    },
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled: Boolean(id) && enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useInvalidateRevenueQueries() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'overview'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'hostBalances'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'hostBalanceLines'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'payouts'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'payoutDetail'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'payoutItems'] });
  };
}

export function useCreatePayouts() {
  const invalidateAll = useInvalidateRevenueQueries();
  return useMutation({
    mutationFn: (body: AdminCreatePayoutRequest) => revenueService.createPayouts(body),
    onSuccess: () => {
      invalidateAll();
    },
    onError: () => {
      invalidateAll();
    },
  });
}

export function useMarkPayoutPaid() {
  const invalidateAll = useInvalidateRevenueQueries();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AdminMarkPayoutPaidRequest }) =>
      revenueService.markPayoutPaid(id, body),
    onSuccess: () => {
      invalidateAll();
    },
    onError: () => {
      invalidateAll();
    },
  });
}

export function useHoldPayout() {
  const invalidateAll = useInvalidateRevenueQueries();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: AdminHoldPayoutRequest }) =>
      revenueService.holdPayout(id, body),
    onSuccess: () => {
      invalidateAll();
    },
    onError: () => {
      invalidateAll();
    },
  });
}

export function useReleasePayout() {
  const invalidateAll = useInvalidateRevenueQueries();
  return useMutation({
    mutationFn: (id: string) => revenueService.releasePayout(id),
    onSuccess: () => {
      invalidateAll();
    },
    onError: () => {
      invalidateAll();
    },
  });
}

export function useAdminRefundsList(
  rawQuery: AdminRefundsQuery,
  enabled: boolean = true
) {
  const normalized = normalizeRefundsQuery(rawQuery);
  return useQuery<AdminRefundsPage>({
    queryKey: ['adminRevenue', 'refunds', normalized],
    queryFn: ({ signal }) => revenueService.getAdminRefunds(normalized, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled,
    retry: shouldRetryRevenueQuery,
  });
}

export function useMarkRefunded() {
  const queryClient = useQueryClient();
  const invalidateRefundAndRelated = () => {
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'refunds'] });
    queryClient.invalidateQueries({ queryKey: ['adminRevenue', 'overview'] });
    queryClient.invalidateQueries({ queryKey: ['adminBookings'] });
  };
  return useMutation({
    mutationFn: ({
      paymentId,
      body,
    }: {
      paymentId: string;
      body: AdminMarkRefundedRequest;
    }) => revenueService.markRefunded(paymentId, body),
    onSuccess: () => {
      invalidateRefundAndRelated();
    },
    onError: () => {
      invalidateRefundAndRelated();
    },
  });
}

