import type { ReactElement } from "react";
import type { ComplaintRatingRequest } from "@cmp3/shared";
import { useComplaintRatings, useRateComplaint } from "../../hooks/complaints";
import { ComplaintRatingPanel } from "./ComplaintRatingPanel";

export function ComplaintRatings({ trackingId }: { trackingId: string }): ReactElement {
  const ratings = useComplaintRatings(trackingId);
  const saveRating = useRateComplaint(trackingId);

  async function save(input: ComplaintRatingRequest): Promise<void> {
    await saveRating.mutateAsync(input);
  }

  return <ComplaintRatingPanel key={trackingId} canEdit={ratings.data?.canEdit ?? false} isClosed={ratings.data?.isClosed ?? false}
    isParticipant={ratings.data?.isParticipant ?? false} ownRating={ratings.data?.ownRating ?? null} entries={ratings.data?.entries ?? []}
    summary={ratings.data?.summary ?? { average: null, count: 0 }} publicOptIn={ratings.data?.publicOptIn ?? false}
    onSave={save} isSaving={saveRating.isPending} state={ratings.isError ? "error" : ratings.isPending ? "loading" : "ready"} onRetry={() => void ratings.refetch()} />;
}
