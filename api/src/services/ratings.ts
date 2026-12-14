import { Prisma } from "@prisma/client";
import { COMPLAINT_ROLE, COMPLAINT_STATUS, complaintRatingRequestSchema, type ComplaintRatingEntry, type ComplaintRatingsResponse } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";

const ratingSelect = { id: true, rating: true, feedback: true, ratedAt: true } as const;
type StoredRating = { id: string; rating: number | null; feedback: string | null; ratedAt: Date | null };

function ratingEntry(row: StoredRating, isOwn: boolean): ComplaintRatingEntry | null {
  return row.rating === null ? null : { id: row.id, rating: row.rating, feedback: row.feedback, ratedAt: row.ratedAt?.toISOString() ?? null, isOwn };
}

export async function getComplaintRatings(user: SessionUser, trackingId: string): Promise<ComplaintRatingsResponse> {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot access complaint content");
  try {
    return await prisma.$transaction(async (tx) => {
      const complaint = await tx.complaint.findUnique({ where: { trackingId }, select: { id: true, status: true, publicOptIn: true } });
      if (!complaint) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
      const access = await resolveComplaintAccess(user, complaint.id, tx);
      const own = await tx.complaintParticipant.findUnique({ where: { complaintId_userId: { complaintId: complaint.id, userId: user.id } }, select: ratingSelect });
      const canReadAll = access.canOwnerAct || access.roles.includes(COMPLAINT_ROLE.ASSIGNED_RESOLVER);
      const entries = canReadAll ? await tx.complaintParticipant.findMany({
        where: { complaintId: complaint.id, rating: { not: null }, ...(own ? { id: { not: own.id } } : {}) },
        select: ratingSelect,
        orderBy: [{ ratedAt: "desc" }, { id: "asc" }],
      }) : [];
      const summary = await tx.complaintParticipant.aggregate({ where: { complaintId: complaint.id, rating: { not: null } }, _avg: { rating: true }, _count: { rating: true } });
      const isClosed = complaint.status === COMPLAINT_STATUS.CLOSED;
      return {
        canEdit: own !== null && isClosed,
        isClosed,
        isParticipant: own !== null,
        ownRating: own ? ratingEntry(own, true) : null,
        entries: entries.flatMap((entry) => { const mapped = ratingEntry(entry, false); return mapped ? [mapped] : []; }),
        summary: { average: summary._avg.rating, count: summary._count.rating },
        publicOptIn: complaint.publicOptIn,
      };
    }, { timeout: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(503, "RATINGS_UNAVAILABLE", "Ratings could not be loaded. Please try again.");
  }
}

export async function rateComplaint(user: SessionUser, trackingId: string, input: unknown): Promise<ComplaintRatingEntry> {
  if (user.systemRole === "admin") throw new AppError(403, "FORBIDDEN", "Admins cannot rate complaints");
  const parsed = complaintRatingRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_RATING", "Choose a whole score from 1 to 5 and use 2,000 characters or fewer for feedback.");
  try {
    return await prisma.$transaction(async (tx) => {
      // Lock the complaint before checking Closed. Status/ownership changes must wait until this write commits.
      const rows = await tx.$queryRaw<Array<{ id: string }>>`SELECT "id" FROM "complaints" WHERE "tracking_id" = ${trackingId} FOR UPDATE`;
      const row = rows[0];
      if (!row) throw new AppError(404, "COMPLAINT_NOT_FOUND", "The complaint is unavailable");
      await resolveComplaintAccess(user, row.id, tx);
      const active = await tx.user.findUnique({ where: { id: user.id }, select: { isActive: true } });
      if (!active?.isActive) throw new AppError(401, "UNAUTHENTICATED", "Please sign in again to rate this case.");
      const own = await tx.complaintParticipant.findUnique({ where: { complaintId_userId: { complaintId: row.id, userId: user.id } }, select: ratingSelect });
      if (!own) throw new AppError(403, "FORBIDDEN", "Only a complainer or co-signer can rate this case");
      const complaint = await tx.complaint.findUniqueOrThrow({ where: { id: row.id }, select: { status: true } });
      if (complaint.status !== COMPLAINT_STATUS.CLOSED) throw new AppError(409, "RATING_CASE_NOT_CLOSED", "Ratings can be submitted or edited only while the case is closed");
      const { rating } = parsed.data;
      const feedback = parsed.data.feedback || null;
      if (own.rating === rating && own.feedback === feedback) {
        return { id: own.id, rating, feedback, ratedAt: own.ratedAt?.toISOString() ?? null, isOwn: true };
      }
      const saved = await tx.complaintParticipant.update({ where: { id: own.id }, data: { rating, feedback, ratedAt: new Date() }, select: ratingSelect });
      await tx.analyticsEvent.create({ data: { name: "complaint_rated", properties: { complaint_id: row.id, rating } } });
      return { id: saved.id, rating, feedback, ratedAt: saved.ratedAt?.toISOString() ?? null, isOwn: true };
    }, { timeout: 5_000, maxWait: 5_000, isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  } catch (error) {
    if (error instanceof AppError) throw error;
    // Storage errors can contain submitted feedback. Keep them out of HTTP error logs and responses.
    throw new AppError(503, "RATING_UNAVAILABLE", "Your rating could not be saved. Please try again.");
  }
}
