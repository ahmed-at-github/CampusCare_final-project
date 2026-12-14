import type { ReactElement } from "react";
import { Star } from "lucide-react";
import { RATING_RANGE, type ComplaintRatingSummary } from "@cmp3/shared";
import "./ratings.css";

export type RatingSummary = ComplaintRatingSummary;

export function PublicRatingSummary({ average, count }: RatingSummary): ReactElement {
  return <div className="rating-summary" aria-label="Participant rating">
    <Star size={16} aria-hidden="true" />
    {count > 0 && average !== null
      ? <><strong>{average.toFixed(1)} <span>/ {RATING_RANGE.max}</span></strong><span>from {count} {count === 1 ? "rating" : "ratings"}</span></>
      : <span>No ratings yet</span>}
  </div>;
}
