import { describe, expect, it } from "vitest";
import { feedbackRequestSchema, feedbackResponseSchema } from "./feedback.js";

const input = { submissionId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", category: "bug", comment: "Upload failed.", pagePath: "/submit" };

describe("beta feedback boundary", () => {
  it("accepts all categories and trims comments", () => {
    for (const category of ["bug", "improvement", "other"]) expect(feedbackRequestSchema.parse({ ...input, category, comment: "  A useful comment.  " }).comment).toBe("A useful comment.");
    expect(feedbackRequestSchema.parse({ ...input, comment: "x".repeat(5000) }).comment.length).toBe(5000);
  });
  it("rejects empty, oversized, unsupported and identity-bearing payloads", () => {
    for (const extra of [{ comment: " \n\t " }, { comment: "x".repeat(5001) }, { comment: "bad\u0000text" }, { category: "complaint" }, { email: "spoof@example.test" }, { userId: input.submissionId }, { submissionId: "bad" }, { createdAt: "2026-12-04" }]) {
      expect(feedbackRequestSchema.safeParse({ ...input, ...extra }).success).toBe(false);
    }
  });
  it("accepts pathname metadata only, without URLs, queries, fragments or control characters", () => {
    for (const pagePath of ["/", "/complaints/CMP-001", "/public"]) expect(feedbackRequestSchema.safeParse({ ...input, pagePath }).success).toBe(true);
    for (const pagePath of ["", "https://example.test", "//example.test", "/submit?email=secret", "/submit#secret", "/bad\npath", "/bad\\path", "/" + "x".repeat(2048)]) expect(feedbackRequestSchema.safeParse({ ...input, pagePath }).success).toBe(false);
  });
  it("returns a receipt without feedback text or identity", () => {
    const receipt = { id: input.submissionId, createdAt: "2026-12-04T12:00:00.000Z" };
    expect(feedbackResponseSchema.parse(receipt)).toEqual(receipt);
    expect(feedbackResponseSchema.safeParse({ ...receipt, email: "private@example.test" }).success).toBe(false);
  });
});
