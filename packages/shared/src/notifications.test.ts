import { describe, expect, it } from "vitest";
import { notificationItemSchema, notificationsResponseSchema } from "./schemas.js";

const notice = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  type: "complaint_status_changed",
  createdAt: "2026-11-30T10:00:00.000Z",
  readAt: null,
  complaint: { trackingId: "CMP-17", status: "In progress" },
};

describe("notification response privacy", () => {
  it("accepts status and tracking metadata only", () => {
    expect(notificationsResponseSchema.safeParse({ items: [notice], unreadCount: 1 }).success).toBe(true);
  });

  it("rejects complaint descriptions and identity fields", () => {
    expect(notificationItemSchema.safeParse({ ...notice, complaint: { ...notice.complaint, description: "private text" } }).success).toBe(false);
    expect(notificationItemSchema.safeParse({ ...notice, email: "student@example.edu" }).success).toBe(false);
  });

  it("accepts account activation notices without account identities or complaint data", () => {
    const accountNotice = { ...notice, type: "student_account_pending_activation", complaint: null };
    expect(notificationsResponseSchema.safeParse({ items: [accountNotice], unreadCount: 1 }).success).toBe(true);
    for (const extra of [{ email: "private@example.edu" }, { name: "Private student" }, { password: "secret" }, { userId: notice.id }]) {
      expect(notificationItemSchema.safeParse({ ...accountNotice, ...extra }).success).toBe(false);
    }
  });
});
