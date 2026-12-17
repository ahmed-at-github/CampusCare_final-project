import { describe, expect, it } from "vitest";
import { publicComplaintsResponseSchema } from "./schemas.js";

const response = {
  items: [{
    id: "123e4567-e89b-42d3-a456-426614174000",
    category: "Academic",
    descriptionPreview: "Exam results delayed afte…",
    component: "CSE Department",
    status: "In progress",
    priority: "High",
    submittedAt: "2026-12-01T10:00:00.000Z",
    updatedAt: "2026-12-10T10:00:00.000Z",
    dueAt: "2026-12-15T10:00:00.000Z",
    overdue: false,
    coSignerCount: 2,
    outcome: null,
    canRemovePublic: false,
    rating: { average: null, count: 0 },
  }],
  components: ["CSE Department"],
  percentage: 25,
};

describe("public complaint response", () => {
  it("accepts the public view with a saved percentage and description excerpt", () => {
    expect(publicComplaintsResponseSchema.safeParse(response).success).toBe(true);
  });

  it("rejects raw description fields and participant or owner identity fields", () => {
    expect(publicComplaintsResponseSchema.safeParse({ ...response, items: [{ ...response.items[0], description: "private full text" }] }).success).toBe(false);
    expect(publicComplaintsResponseSchema.safeParse({ ...response, items: [{ ...response.items[0], ownerName: "Private owner" }] }).success).toBe(false);
    expect(publicComplaintsResponseSchema.safeParse({ ...response, items: [{ ...response.items[0], isAnonymous: true }] }).success).toBe(false);
  });

  it("allows the full submitted description at 100 percent", () => {
    const longPreview = "😀".repeat(9_000);
    expect(publicComplaintsResponseSchema.safeParse({
      ...response,
      percentage: 100,
      items: [{ ...response.items[0], descriptionPreview: longPreview }],
    }).success).toBe(true);
  });
});
