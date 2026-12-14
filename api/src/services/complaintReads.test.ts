import assert from "node:assert/strict";
import test from "node:test";
import { getAttachmentDownload, getComplaintDetail, getComplaintIdentity, listComplaints } from "./complaintReads.js";
import type { SessionUser } from "../types/auth.js";
import { getComplaintRatings, rateComplaint } from "./ratings.js";

const admin = {
  id: "123e4567-e89b-42d3-a456-426614174000",
  email: "admin@example.edu",
  name: "Admin",
  systemRole: "admin",
  viewRole: "Admin",
  componentNames: [],
  department: null,
  faculty: null,
  isActive: true,
  memberRoles: [],
} satisfies SessionUser;

test("Admin is denied by every complaint content service before database access", async () => {
  await assert.rejects(listComplaints(admin, {}), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
  await assert.rejects(getComplaintDetail(admin, "CMP-1"), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
  await assert.rejects(getComplaintIdentity(admin, "CMP-1"), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
  await assert.rejects(getAttachmentDownload(admin, "CMP-1", "123e4567-e89b-42d3-a456-426614174001"), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
  await assert.rejects(getComplaintRatings(admin, "CMP-1"), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
  await assert.rejects(rateComplaint(admin, "CMP-1", { rating: 4 }), (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
});
