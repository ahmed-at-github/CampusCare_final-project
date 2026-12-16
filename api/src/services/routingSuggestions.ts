import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";

type CaseSummary = { description: string; ownedByCcm: boolean; status: string } | null;
type Lookup = (trackingId: string) => Promise<CaseSummary>;
const lookupCase: Lookup = (trackingId) => prisma.complaint.findUnique({
  where: { trackingId },
  select: { description: true, ownedByCcm: true, status: true },
});

export async function getCcmSuggestionText(user: SessionUser, trackingId: string, lookup: Lookup = lookupCase): Promise<string> {
  if (user.systemRole !== "ccm") throw new AppError(403, "FORBIDDEN", "Only CCM members can request case suggestions");
  const caseRecord = await lookup(trackingId);
  if (!caseRecord?.ownedByCcm || caseRecord.status === "Closed" || caseRecord.status === "MergedDuplicate") {
    throw new AppError(404, "COMPLAINT_NOT_FOUND", "Complaint not found");
  }
  return caseRecord.description;
}
