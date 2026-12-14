import { useState, type ReactElement } from "react";
import { AnalyticsDashboard } from "../components/analytics/AnalyticsDashboard";
import type { AnalyticsState } from "../components/analytics/analytics-types";
import { useAnalytics } from "../hooks/analytics";
import { ApiError } from "../api/auth";

export function AnalyticsPage({ userId }: { userId: string }): ReactElement {
  const [componentKey, setComponentKey] = useState("");
  const query = useAnalytics(userId, componentKey);
  const denied = query.error instanceof ApiError && [401, 403].includes(query.error.status);
  const state: AnalyticsState = query.isFetching || query.isPending ? "loading" : query.isError ? denied ? "forbidden" : "error" : "ready";
  // Cached results may outlive a membership change. Hide both figures and scope metadata
  // until refetch succeeds; a background authorization failure must not show old data.
  const visibleData = state === "ready" ? query.data ?? null : null;
  function retry(): void {
    if (denied && componentKey) setComponentKey("");
    else void query.refetch();
  }
  return <AnalyticsDashboard data={visibleData} selectedComponent={componentKey} onComponentChange={setComponentKey} state={state} onRetry={retry} />;
}
