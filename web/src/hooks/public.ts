import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PublicComplaintQuery } from "@cmp3/shared";
import { getPublicComplaints, removePublicVisibility } from "../api/public";

export const publicComplaintKeys = {
  all: ["public-complaints"] as const,
  list: (filters: PublicComplaintQuery) => [...publicComplaintKeys.all, filters] as const,
};

export function usePublicComplaints(filters: PublicComplaintQuery) {
  return useQuery({
    queryKey: publicComplaintKeys.list(filters),
    queryFn: ({ signal }) => getPublicComplaints(filters, signal),
    refetchOnWindowFocus: true,
  });
}

export function useRemovePublicVisibility() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removePublicVisibility,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: publicComplaintKeys.all }),
        queryClient.invalidateQueries({ queryKey: ["complaints", "detail"] }),
      ]);
    },
  });
}
