import assert from "node:assert/strict";
import test from "node:test";
import type { SessionUser } from "../types/auth.js";
import { assertIdentitySelectionComplete, setIdentityGrant } from "./identityGrants.js";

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

test("only anonymous participants can manage their own identity grant", async () => {
  await assert.rejects(setIdentityGrant(admin, "CMP-1", { resolverUserId: "123e4567-e89b-42d3-a456-426614174001" }),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 403);
});

test("identity grant requests must name a valid resolver id", async () => {
  const participant: SessionUser = { ...admin, systemRole: "user", viewRole: "Student" };
  await assert.rejects(setIdentityGrant(participant, "CMP-1", { resolverUserId: "invalid" }),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 400);
});

test("pending grants block resolver work with a conflict response", async () => {
  const tx = {
    complaintParticipant: {
      count: async () => 1,
    },
  } as never;
  await assert.rejects(assertIdentitySelectionComplete(tx, "123e4567-e89b-42d3-a456-426614174002"),
    (error: unknown) => error instanceof Error && "status" in error && error.status === 409 && "code" in error && error.code === "IDENTITY_SELECTION_REQUIRED");
});
