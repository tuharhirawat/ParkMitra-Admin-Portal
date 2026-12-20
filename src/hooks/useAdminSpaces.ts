import {
  useQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import { spotsService } from '../services/spotsService';
import { normalizeSpacesQuery } from '../utils/spaces';
import {
  AdminSpacesQuery,
  AdminSpacesListResponse,
  AdminSpaceDetail,
  AdminSpacesCitiesResponse,
  AdminChecklistItem,
  UpdateAdminSpaceVerificationRequest,
  ReviewAdminSpaceRequest,
  SetAdminSpaceAvailabilityRequest,
  CreateAdminChecklistItemRequest,
  UpdateAdminChecklistItemRequest,
  AdminSpaceReviewsPage,
} from '../types';

// Filtering, sorting, searching and paging stay on the SERVER: never load all spaces into the browser and never filter or sort them client-side.
export function useAdminSpacesList(
  rawQuery: AdminSpacesQuery,
  options?: { enabled?: boolean }
) {
  const normalizedQuery = normalizeSpacesQuery(rawQuery);

  return useQuery<AdminSpacesListResponse>({
    queryKey: ['adminSpaces', 'list', normalizedQuery],
    queryFn: ({ signal }) => spotsService.getAdminSpaces(normalizedQuery, signal),
    placeholderData: keepPreviousData,
    staleTime: 30000,
    enabled: options?.enabled !== false,
  });
}

export function useAdminSpace(id: string | null) {
  return useQuery<AdminSpaceDetail>({
    queryKey: ['adminSpaces', 'detail', id],
    queryFn: ({ signal }) => {
      if (!id) throw new Error('Space ID is required');
      return spotsService.getAdminSpaceById(id, signal);
    },
    enabled: Boolean(id),
    staleTime: 30000,
  });
}

export function useAdminSpaceReviews(
  spaceId: string | null,
  page: number = 1,
  enabled: boolean = false
) {
  const safePage = Math.max(1, Math.floor(page || 1));

  return useQuery<AdminSpaceReviewsPage>({
    queryKey: ['adminSpaces', 'reviews', spaceId, safePage],
    queryFn: ({ signal }) => {
      if (!spaceId) throw new Error('Space ID is required');
      return spotsService.getAdminSpaceReviews(spaceId, safePage, signal);
    },
    enabled: Boolean(spaceId) && enabled,
    placeholderData: keepPreviousData,
    staleTime: 30000,
  });
}

export function useAdminSpacesCities() {
  return useQuery<AdminSpacesCitiesResponse>({
    queryKey: ['adminSpaces', 'cities'],
    queryFn: ({ signal }) => spotsService.getFilteredCities(signal),
    staleTime: Infinity,
  });
}

export function useChecklistItems(enabled: boolean = true) {
  return useQuery<AdminChecklistItem[]>({
    queryKey: ['adminChecklist'],
    queryFn: ({ signal }) => spotsService.getAdminChecklist(signal),
    enabled,
    staleTime: 30000,
  });
}

export function useUpdateSpaceVerification() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
      adminName,
    }: {
      id: string;
      payload: UpdateAdminSpaceVerificationRequest;
      adminName?: string;
    }) => spotsService.updateAdminSpaceVerification(id, payload, adminName),
    onSuccess: (updatedDetail, variables) => {
      queryClient.setQueryData(['adminSpaces', 'detail', variables.id], updatedDetail);
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
  });
}

export function useReviewSpace() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
      adminName,
    }: {
      id: string;
      payload: ReviewAdminSpaceRequest;
      adminName?: string;
    }) => spotsService.reviewAdminSpace(id, payload, adminName),
    onSuccess: (updatedDetail, variables) => {
      queryClient.setQueryData(['adminSpaces', 'detail', variables.id], updatedDetail);
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
  });
}

export function useToggleSpaceAvailability() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
      adminName,
    }: {
      id: string;
      payload: SetAdminSpaceAvailabilityRequest;
      adminName?: string;
    }) => spotsService.setAdminSpaceAvailability(id, payload, adminName),
    onSuccess: (updatedDetail, variables) => {
      queryClient.setQueryData(['adminSpaces', 'detail', variables.id], updatedDetail);
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
  });
}

export function useCreateChecklistItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      payload,
      adminName,
    }: {
      payload: CreateAdminChecklistItemRequest;
      adminName?: string;
    }) => spotsService.createAdminChecklistItem(payload, adminName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
  });
}

export function useUpdateChecklistItem() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      payload,
      adminName,
    }: {
      id: string;
      payload: UpdateAdminChecklistItemRequest;
      adminName?: string;
    }) => spotsService.updateAdminChecklistItem(id, payload, adminName),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['adminChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
    onError: () => {
      queryClient.invalidateQueries({ queryKey: ['adminChecklist'] });
      queryClient.invalidateQueries({ queryKey: ['adminSpaces'] });
    },
  });
}
