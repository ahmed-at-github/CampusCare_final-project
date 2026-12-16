import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PriorityDeadlineRequest, ComplaintListQuery, ComplaintRemarkRequest, ComplaintTransitionRequest, DelegateComplaintRequest, ForwardComplaintRequest, ShareComplaintRequest, ComplaintRatingRequest } from "@cmp3/shared";
import { getComplaintRatings, rateComplaint } from "../api/complaints";
import { publicComplaintKeys } from "./public";
import { addComplaintRemark, delegateComplaint, escalateComplaint, forwardComplaint, getAttachmentDownloadUrl, getComplaintDetail, getComplaintIdentity, getComplaints, getDashboardSummary, getOwnershipOptions, getResponsibleViewerOptions, setResponsibleViewers, reassignComplaintTask, shareComplaint, transitionComplaint, getCcmQueue, getCcmMergeCandidates, getCcmRoutedMetadata, getOwnerMergeCandidates, setCcmPriority, mergeComplaint, getMergedComplaintSummary, setComplaintIdentityGrant } from "../api/complaints";

export const complaintKeys = {
  all: ["complaints"] as const,
  lists: () => [...complaintKeys.all, "list"] as const,
  list: (filters: ComplaintListQuery) => [...complaintKeys.lists(), filters] as const,
  detail: (trackingId: string) => [...complaintKeys.all, "detail", trackingId] as const,
  ratings: (trackingId: string) => [...complaintKeys.all, "detail", trackingId, "ratings"] as const,
  identity: (trackingId: string) => [...complaintKeys.all, "identity", trackingId] as const,
  ownershipOptions: (trackingId: string) => [...complaintKeys.all, "ownership-options", trackingId] as const,
  responsibleViewers: (trackingId: string) => [...complaintKeys.all, "responsible-viewers", trackingId] as const,
  dashboard: () => ["dashboard", "summary"] as const,
  ccmQueue: () => ["ccm", "queue"] as const,
  ccmCandidates: (trackingId: string) => ["ccm", "merge-candidates", trackingId] as const,
  ownerMergeCandidates: (trackingId: string, search: string, cursor: string | null) => ["complaints", "merge-candidates", trackingId, search, cursor] as const,
  ccmRoutedMetadata: () => ["ccm", "routed-metadata"] as const,
  mergedSummary: (trackingId: string) => ["complaints", "merge-summary", trackingId] as const,
};

export function useComplaintRatings(trackingId: string) {
  return useQuery({ queryKey: complaintKeys.ratings(trackingId), queryFn: ({ signal }) => getComplaintRatings(trackingId, signal), enabled: trackingId.length > 0 });
}

export function useRateComplaint(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComplaintRatingRequest) => rateComplaint(trackingId, input),
    onSuccess: async () => {
      // Refetch through the current session rather than inserting a potentially
      // old account's mutation response after logout/login clears the cache.
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: publicComplaintKeys.all }),
      ]);
    },
  });
}

export function useMergedComplaintSummary(trackingId: string) {
  return useQuery({ queryKey: complaintKeys.mergedSummary(trackingId), queryFn: ({ signal }) => getMergedComplaintSummary(trackingId, signal), enabled: trackingId.length > 0 });
}

export function useCcmQueue() {
  return useQuery({ queryKey: complaintKeys.ccmQueue(), queryFn: ({ signal }) => getCcmQueue(signal) });
}

export function useCcmMergeCandidates(trackingId: string, enabled: boolean) {
  return useQuery({ queryKey: complaintKeys.ccmCandidates(trackingId), queryFn: ({ signal }) => getCcmMergeCandidates(trackingId, signal), enabled: enabled && trackingId.length > 0 });
}

export function useOwnerMergeCandidates(trackingId: string, enabled: boolean, search: string, cursor: string | null) {
  return useQuery({
    queryKey: complaintKeys.ownerMergeCandidates(trackingId, search, cursor),
    queryFn: ({ signal }) => getOwnerMergeCandidates(trackingId, { search, ...(cursor ? { cursor } : {}) }, signal),
    enabled: enabled && trackingId.length > 0,
  });
}

export function useCcmRoutedMetadata() {
  return useQuery({ queryKey: complaintKeys.ccmRoutedMetadata(), queryFn: ({ signal }) => getCcmRoutedMetadata(signal) });
}

function useCcmMutation<TInput>(mutationFn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.ccmQueue() }),
        queryClient.invalidateQueries({ queryKey: ["ccm", "merge-candidates"] }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.ccmRoutedMetadata() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
      ]);
    },
  });
}

export function useSetCcmPriority(trackingId: string) {
  return useCcmMutation<PriorityDeadlineRequest>((input) => setCcmPriority(trackingId, input));
}

export function useMergeComplaint(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ survivorTrackingId }: { survivorTrackingId: string }) => mergeComplaint(trackingId, survivorTrackingId),
    onSuccess: async (_result, { survivorTrackingId }) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(survivorTrackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.mergedSummary(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.ccmQueue() }),
        queryClient.invalidateQueries({ queryKey: ["ccm", "merge-candidates"] }),
        queryClient.invalidateQueries({ queryKey: ["complaints", "merge-candidates", trackingId] }),
      ]);
    },
  });
}

export function useCcmForwardComplaint(trackingId: string) {
  return useCcmMutation<ForwardComplaintRequest>((input) => forwardComplaint(trackingId, input));
}

export function useCcmTransitionComplaint(trackingId: string) {
  return useCcmMutation<ComplaintTransitionRequest>((input) => transitionComplaint(trackingId, input));
}

export function useDashboardSummary() {
  return useQuery({
    queryKey: complaintKeys.dashboard(),
    queryFn: ({ signal }) => getDashboardSummary(signal),
  });
}

export function useComplaints(filters: ComplaintListQuery, enabled = true) {
  return useQuery({
    queryKey: complaintKeys.list(filters),
    queryFn: ({ signal }) => getComplaints(filters, signal),
    enabled,
  });
}

export function useComplaintDetail(trackingId: string) {
  return useQuery({
    queryKey: complaintKeys.detail(trackingId),
    queryFn: ({ signal }) => getComplaintDetail(trackingId, signal),
    enabled: trackingId.length > 0,
  });
}

export function useComplaintIdentity(trackingId: string, enabled: boolean) {
  return useQuery({
    queryKey: complaintKeys.identity(trackingId),
    queryFn: ({ signal }) => getComplaintIdentity(trackingId, signal),
    enabled: enabled && trackingId.length > 0,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
}

export function useSetComplaintIdentityGrant(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ resolverUserId }: { resolverUserId: string }) => setComplaintIdentityGrant(trackingId, resolverUserId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.identity(trackingId) }),
      ]);
    },
  });
}

export function useOwnershipOptions(trackingId: string, enabled: boolean) {
  return useQuery({
    queryKey: complaintKeys.ownershipOptions(trackingId),
    queryFn: ({ signal }) => getOwnershipOptions(trackingId, signal),
    enabled: enabled && trackingId.length > 0,
  });
}

export function useResponsibleViewerOptions(trackingId: string, enabled: boolean) {
  return useQuery({ queryKey: complaintKeys.responsibleViewers(trackingId), queryFn: ({ signal }) => getResponsibleViewerOptions(trackingId, signal), enabled: enabled && trackingId.length > 0 });
}

export function useSetResponsibleViewers(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userIds: string[]) => setResponsibleViewers(trackingId, { userIds }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.responsibleViewers(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
      ]);
    },
  });
}

function useOwnershipMutation<TInput>(trackingId: string, mutationFn: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.ownershipOptions(trackingId) }),
      ]);
    },
  });
}

export function useDelegateComplaint(trackingId: string) {
  return useOwnershipMutation<DelegateComplaintRequest>(trackingId, (input) => delegateComplaint(trackingId, input));
}

export function useReassignComplaintTask(trackingId: string) {
  return useOwnershipMutation<{ taskId: string; resolverId: string }>(trackingId, ({ taskId, resolverId }) => reassignComplaintTask(trackingId, taskId, resolverId));
}

export function useForwardComplaint(trackingId: string) {
  return useOwnershipMutation<ForwardComplaintRequest>(trackingId, (input) => forwardComplaint(trackingId, input));
}

export function useEscalateComplaint(trackingId: string) {
  return useOwnershipMutation<void>(trackingId, () => escalateComplaint(trackingId));
}

export function useShareComplaint(trackingId: string) {
  return useOwnershipMutation<ShareComplaintRequest>(trackingId, (input) => shareComplaint(trackingId, input));
}

export function useAttachmentDownload() {
  return useMutation({
    mutationFn: ({ trackingId, attachmentId }: { trackingId: string; attachmentId: string }) =>
      getAttachmentDownloadUrl(trackingId, attachmentId),
  });
}

export function useComplaintTransition(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComplaintTransitionRequest) => transitionComplaint(trackingId, input),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: complaintKeys.dashboard() }),
      ]);
    },
  });
}

export function useAddComplaintRemark(trackingId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: ComplaintRemarkRequest) => addComplaintRemark(trackingId, input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: complaintKeys.detail(trackingId) });
    },
  });
}
