import { useQuery } from "@tanstack/react-query";
import { getAnalytics } from "../api/analytics";

export const analyticsKeys = {
  all: ["analytics"] as const,
  view: (userId: string, component: string) => ["analytics", userId, component] as const,
};

export function useAnalytics(userId: string, component: string) {
  return useQuery({
    queryKey: analyticsKeys.view(userId, component),
    queryFn: ({ signal }) => getAnalytics(component ? { component } : {}, signal),
    enabled: userId.length > 0,
    retry: false,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: "always",
    refetchInterval: 60_000,
  });
}
