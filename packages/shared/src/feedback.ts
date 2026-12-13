import { z } from "zod";

export const FEEDBACK_CATEGORIES = ["bug", "improvement", "other"] as const;
export const FEEDBACK_CATEGORY_LABELS = { bug: "Bug", improvement: "Improvement", other: "Other" } as const;
export const FEEDBACK_COMMENT_LIMIT = 5000;

export const feedbackRequestSchema = z.object({
  submissionId: z.string().uuid(),
  category: z.enum(FEEDBACK_CATEGORIES),
  comment: z.string().trim().min(1, "Enter a comment.").max(FEEDBACK_COMMENT_LIMIT, "Use 5,000 characters or fewer.")
    .refine((value) => !value.includes("\u0000"), "Remove unsupported characters from your comment."),
  pagePath: z.string().max(2048).regex(/^\/(?!\/)[^?#\u0000-\u0020\\]*$/, "Invalid page path."),
}).strict();

export const feedbackResponseSchema = z.object({
  id: z.string().uuid(),
  createdAt: z.string().datetime(),
}).strict();

export type FeedbackRequest = z.infer<typeof feedbackRequestSchema>;
export type FeedbackResponse = z.infer<typeof feedbackResponseSchema>;
