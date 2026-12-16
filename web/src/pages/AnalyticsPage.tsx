import { useEffect, useRef, useState, type ReactElement } from "react";
import { AnalyticsDashboard } from "../components/analytics/AnalyticsDashboard";
import type { AnalyticsState } from "../components/analytics/analytics-types";
import { useAnalytics } from "../hooks/analytics";
import { ApiError } from "../api/auth";
import { downloadAnalytics } from "../api/analytics";

export function AnalyticsPage({ userId }: { userId: string }): ReactElement {
  const [componentKey, setComponentKey] = useState("");
  const [exporting, setExporting] = useState<"csv" | "pdf" | null>(null);
  const [exportMessage, setExportMessage] = useState("");
  const exportController = useRef<AbortController | null>(null);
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
  useEffect(() => {
    setExporting(null);
    setExportMessage("");
    return () => {
      exportController.current?.abort();
      exportController.current = null;
    };
  }, [userId, componentKey]);

  async function onExport(format: "csv" | "pdf"): Promise<void> {
    if (!visibleData || exporting) return;
    const controller = new AbortController();
    exportController.current = controller;
    setExporting(format);
    setExportMessage("");
    try {
      const { blob, filename } = await downloadAnalytics(componentKey ? { component: componentKey } : {}, format, controller.signal);
      if (controller.signal.aborted || exportController.current !== controller) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
      setExportMessage(`${format.toUpperCase()} report downloaded.`);
    } catch (error) {
      if (controller.signal.aborted || exportController.current !== controller) return;
      if (error instanceof ApiError && [401, 403].includes(error.status)) void query.refetch();
      setExportMessage(error instanceof ApiError ? error.message : "Analytics report could not be downloaded. Please try again.");
    } finally {
      if (exportController.current === controller) {
        exportController.current = null;
        setExporting(null);
      }
    }
  }
  return <AnalyticsDashboard data={visibleData} selectedComponent={componentKey} onComponentChange={(key): void => { setComponentKey(key); setExportMessage(""); }} state={state} onRetry={retry} onExport={(format): void => { void onExport(format); }} exporting={exporting} exportMessage={exportMessage} />;
}
