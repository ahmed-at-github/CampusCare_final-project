import { useState } from "react";
import { COMPLAINT_STATUS, type ComplaintRatingRequest } from "@cmp3/shared";
import type { RatingEntry } from "../components/complaints/ComplaintRatingPanel";

export const RATING_PREVIEW_VIEWS = ["Original complainer", "Co-signer", "Current Owner", "Assigned resolver", "Other case reader", "Public dashboard"] as const;
export type RatingPreviewView = typeof RATING_PREVIEW_VIEWS[number];
export const RATING_PREVIEW_RESPONSES = ["Ready", "Loading", "Read error", "Save failure"] as const;
export type RatingPreviewResponse = typeof RATING_PREVIEW_RESPONSES[number];
type PreviewEntry = Omit<RatingEntry, "isOwn">;
type RatingsPreviewState = {
  view: RatingPreviewView;
  setView: (view: RatingPreviewView) => void;
  status: typeof COMPLAINT_STATUS.CLOSED | typeof COMPLAINT_STATUS.IN_PROGRESS;
  setStatus: (status: typeof COMPLAINT_STATUS.CLOSED | typeof COMPLAINT_STATUS.IN_PROGRESS) => void;
  outcome: "Resolved" | "Rejected";
  setOutcome: (outcome: "Resolved" | "Rejected") => void;
  publicOptIn: boolean;
  setPublicOptIn: (value: boolean) => void;
  response: RatingPreviewResponse;
  setResponse: (response: RatingPreviewResponse) => void;
  saving: boolean;
  reset: (empty?: boolean) => void;
  save: (input: ComplaintRatingRequest) => Promise<void>;
  revision: number;
  isParticipant: boolean;
  isClosed: boolean;
  ownRating: RatingEntry | null;
  visibleEntries: RatingEntry[];
  summary: { average: number | null; count: number };
  canEdit: boolean;
};

const initialEntries: PreviewEntry[] = [
  { id: "cosigner", rating: 4, feedback: "The equipment is working again. An earlier update would have helped us plan our lab sessions.", ratedAt: "2026-12-10T08:30:00Z" },
];

export function useRatingsPreview(): RatingsPreviewState {
  const [view, setView] = useState<RatingPreviewView>("Original complainer");
  const [status, setStatus] = useState<typeof COMPLAINT_STATUS.CLOSED | typeof COMPLAINT_STATUS.IN_PROGRESS>(COMPLAINT_STATUS.CLOSED);
  const [outcome, setOutcome] = useState<"Resolved" | "Rejected">("Resolved");
  const [publicOptIn, setPublicOptIn] = useState(true);
  const [response, setResponse] = useState<RatingPreviewResponse>("Ready");
  const [entries, setEntries] = useState<PreviewEntry[]>(initialEntries);
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const participantId = view === "Original complainer" ? "complainer" : view === "Co-signer" ? "cosigner" : null;
  const isParticipant = participantId !== null;
  const isStaff = view === "Current Owner" || view === "Assigned resolver";
  const own = entries.find((entry) => entry.id === participantId);
  const ownRating = own ? { ...own, isOwn: true } : null;
  const visibleEntries = isStaff ? entries.map((entry) => ({ ...entry, isOwn: false })) : [];
  const summary = { average: entries.length ? entries.reduce((total, entry) => total + entry.rating, 0) / entries.length : null, count: entries.length };
  const isClosed = status === COMPLAINT_STATUS.CLOSED;

  async function save(input: ComplaintRatingRequest): Promise<void> {
    if (!participantId || !isClosed) throw new Error("Rating unavailable");
    setSaving(true);
    try {
      await new Promise<void>((resolve) => window.setTimeout(resolve, 500));
      if (response === "Save failure") throw new Error("Synthetic save failure");
      const entry = { id: participantId, rating: input.rating, feedback: input.feedback?.trim() || null, ratedAt: new Date().toISOString() };
      setEntries((current) => [...current.filter((item) => item.id !== participantId), entry]);
    } finally {
      setSaving(false);
    }
  }

  function reset(empty = false): void {
    setEntries(empty ? [] : initialEntries);
    setResponse("Ready");
    setRevision((value) => value + 1);
  }

  return { view, setView, status, setStatus, outcome, setOutcome, publicOptIn, setPublicOptIn, response, setResponse,
    saving, reset, save, revision, isParticipant, isClosed, ownRating, visibleEntries, summary,
    canEdit: isParticipant && isClosed };
}
