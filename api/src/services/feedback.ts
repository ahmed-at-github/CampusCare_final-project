import { feedbackRequestSchema, type FeedbackRequest, type FeedbackResponse } from "@cmp3/shared";
import { prisma } from "../db/client.js";
import { AppError } from "../middleware/errors.js";

export async function submitFeedback(userId: string, input: FeedbackRequest): Promise<FeedbackResponse> {
  const parsed = feedbackRequestSchema.safeParse(input);
  if (!parsed.success) throw new AppError(400, "INVALID_FEEDBACK", "Check the feedback category, comment, and page.");
  const data = parsed.data;
  try {
    const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, isActive: true } });
    if (!user?.isActive) throw new AppError(401, "UNAUTHENTICATED", "Please sign in again to send feedback.");
    const saved = await prisma.betaFeedback.upsert({
      where: { userId_submissionId: { userId, submissionId: data.submissionId } },
      create: { ...data, userId, email: user.email },
      update: {},
      select: { id: true, createdAt: true, category: true, comment: true, pagePath: true },
    });
    if (saved.category !== data.category || saved.comment !== data.comment || saved.pagePath !== data.pagePath) {
      throw new AppError(409, "FEEDBACK_CONFLICT", "This feedback submission was already used. Reopen the form to send a new comment.");
    }
    return { id: saved.id, createdAt: saved.createdAt.toISOString() };
  } catch (error) {
    if (error instanceof AppError) throw error;
    // Prisma error messages can contain submitted text; never pass them to request logging.
    throw new AppError(503, "FEEDBACK_UNAVAILABLE", "Feedback could not be saved. Please try again.");
  }
}
