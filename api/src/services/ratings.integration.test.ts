import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import argon2 from "argon2";
import type { Complaint } from "@prisma/client";
import { COMPLAINT_STATUS, complaintRatingEntrySchema, complaintRatingsResponseSchema, publicComplaintsResponseSchema } from "@cmp3/shared";
import { app } from "../app.mjs";
import { prisma } from "../db/client.js";
import { sessionPool } from "../auth/session.js";
import { config } from "../config.js";
import { findSessionUserById } from "./users.js";
import { getComplaintRatings, rateComplaint } from "./ratings.js";
import { listPublicComplaints } from "./publicComplaints.js";
import { getComplaintIdentity } from "./complaintReads.js";

const local = ["127.0.0.1", "localhost", "::1"].includes(new URL(config.DATABASE_URL).hostname);

test("ratings: HTTP, persistence, participant isolation, private feedback, public aggregates and concurrency", { skip: local ? false : "requires a disposable local database" }, async (t) => {
  const nonce = randomUUID().slice(0, 12);
  const password = "Disposable-rating-test-2026";
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  type Actor = { id: string; name: string; email: string };
  const actors: Record<string, Actor> = {};
  const sessions: Record<string, NonNullable<Awaited<ReturnType<typeof findSessionUserById>>>> = {};

  function browser(): (path: string, init?: RequestInit) => Promise<Response> {
    let cookie = "";
    return async (path, init = {}) => {
      const response = await fetch(base + path, { ...init, headers: { "Content-Type": "application/json", ...init.headers, ...(cookie ? { Cookie: cookie } : {}) } });
      const nextCookie = response.headers.getSetCookie().find((value) => value.startsWith("cmp3.sid="));
      if (nextCookie) cookie = nextCookie.split(";")[0]!;
      return response;
    };
  }

  try {
    const passwordHash = await argon2.hash(password);
    const layer = await prisma.layer.create({ data: { name: `Ratings ${nonce}` } });
    const component = await prisma.component.create({ data: { layerId: layer.id, name: `Ratings ${nonce}`, rankLevel: 1 } });
    for (const key of ["student", "cosigner", "owner", "resolver", "second-resolver", "viewer", "previous-owner", "identity-resolver", "outsider", "ccm", "admin"]) {
      actors[key] = await prisma.user.create({ data: { name: `Ratings ${key}`, email: `ratings-${key}-${nonce}@ugrad.iiuc.ac.bd`, passwordHash, systemRole: key === "ccm" ? "ccm" : key === "admin" ? "admin" : "user" } });
      if (["owner", "resolver", "second-resolver", "identity-resolver"].includes(key)) await prisma.componentMember.create({ data: { componentId: component.id, userId: actors[key]!.id, memberRole: key === "owner" ? "senior_resolver" : "resolver", title: key } });
      const session = await findSessionUserById(actors[key]!.id);
      assert.ok(session);
      sessions[key] = session;
    }

    async function createCase(suffix: string, { anonymous = true, shared = true, closed = true, rejected = false } = {}): Promise<Complaint> {
      const complaint = await prisma.complaint.create({ data: {
        trackingId: `RATE-${nonce}-${suffix}`, category: "Academic", componentId: component.id, originalComponentId: component.id,
        description: "Fictional rating integration case. No real complaint details.",
        ownerUserId: actors.owner!.id, ownerComponentId: component.id, isAnonymous: anonymous, publicOptIn: shared,
        status: closed ? "Closed" : "InProgress", outcome: closed ? rejected ? "Rejected" : "Resolved" : null,
        resolutionText: closed ? "Fixture resolution" : null, resolutionReason: rejected ? "Fixture rejection reason" : null,
        priority: "Medium", dueDate: new Date("2026-01-15T10:00:00Z"), closedAt: closed ? new Date("2026-01-01T10:00:00Z") : null,
      } });
      for (const [key, kind] of [["student", "complainer"], ["cosigner", "cosigner"]] as const) {
        const participant = await prisma.complaintParticipant.create({ data: { complaintId: complaint.id, userId: actors[key]!.id, kind, isAnonymous: anonymous } });
        if (anonymous) await prisma.identityRevealGrant.create({ data: { participantId: participant.id, resolverUserId: actors["identity-resolver"]!.id, status: "granted" } });
      }
      for (const key of ["resolver", "second-resolver"]) await prisma.complaintTask.create({ data: { complaintId: complaint.id, componentId: component.id, assignedResolverId: actors[key]!.id, status: "ResolutionProposed", dueDate: complaint.dueDate } });
      await prisma.complaintViewer.createMany({ data: [{ complaintId: complaint.id, userId: actors.viewer!.id, reason: "shared" }, { complaintId: complaint.id, userId: actors["previous-owner"]!.id, reason: "escalated_from" }] });
      return complaint;
    }

    const complaint = await createCase("public");
    const named = await createCase("named", { anonymous: false });
    const privateCase = await createCase("private", { shared: false });
    const rejected = await createCase("rejected", { rejected: true });
    const open = await createCase("open", { closed: false });
    const url = `/api/v1/complaints/${complaint.trackingId}`;
    const clients: Record<string, ReturnType<typeof browser>> = {};
    const csrfTokens: Record<string, string> = {};

    await t.test("authentication, CSRF and strict payload validation", async () => {
      assert.equal((await browser()(`${url}/ratings`)).status, 401);
      assert.equal((await browser()(`${url}/rate`, { method: "POST", body: JSON.stringify({ rating: 4 }) })).status, 401);
      for (const key of Object.keys(actors)) {
        const request = browser();
        let csrf = (await (await request("/api/v1/auth/csrf")).json()).data.csrfToken;
        assert.equal((await request("/api/v1/auth/login", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: JSON.stringify({ email: actors[key]!.email, password }) })).status, 200);
        csrf = (await (await request("/api/v1/auth/csrf")).json()).data.csrfToken;
        clients[key] = request;
        csrfTokens[key] = csrf;
      }
      assert.equal((await clients.student!(`${url}/rate`, { method: "POST", body: JSON.stringify({ rating: 4 }) })).status, 403);
      for (const extra of [{ rating: 0 }, { rating: 6 }, { rating: 1.5 }, { rating: "4" }, { rating: null }, { feedback: "x".repeat(2001) }, { feedback: "bad\u0000text" }, { userId: actors.cosigner!.id }, { participantId: randomUUID() }, { canEdit: true }, { ratedAt: new Date().toISOString() }]) {
        const response = await clients.student!(`${url}/rate`, { method: "POST", headers: { "X-CSRF-Token": csrfTokens.student! }, body: JSON.stringify({ rating: 4, ...extra }) });
        assert.equal(response.status, 400);
      }
      assert.equal(await prisma.complaintParticipant.count({ where: { complaintId: complaint.id, rating: { not: null } } }), 0);
    });

    await t.test("both participant kinds may save and edit old Closed cases, without changing workflow data", async () => {
      const before = await prisma.complaint.findUniqueOrThrow({ where: { id: complaint.id } });
      const tasks = await prisma.complaintTask.findMany({ where: { complaintId: complaint.id }, orderBy: { id: "asc" } });
      const grants = await prisma.identityRevealGrant.findMany({ where: { participant: { complaintId: complaint.id } }, orderBy: { id: "asc" } });
      const response = await clients.student!(`${url}/rate`, { method: "POST", headers: { "X-CSRF-Token": csrfTokens.student! }, body: JSON.stringify({ rating: 1, feedback: "  PRIVATE student feedback  " }) });
      assert.equal(response.status, 200);
      const saved = complaintRatingEntrySchema.parse((await response.json()).data);
      assert.equal(saved.feedback, "PRIVATE student feedback");
      assert.equal(saved.isOwn, true);
      assert.ok(saved.ratedAt);
      await rateComplaint(sessions.cosigner!, complaint.trackingId, { rating: 5 });
      const own = await prisma.complaintParticipant.findUniqueOrThrow({ where: { complaintId_userId: { complaintId: complaint.id, userId: actors.student!.id } } });
      assert.equal(own.rating, 1);
      assert.equal(own.feedback, "PRIVATE student feedback");
      assert.equal(own.id, saved.id);
      assert.equal(own.ratedAt?.toISOString(), saved.ratedAt);
      await rateComplaint(sessions.student!, complaint.trackingId, { rating: 3, feedback: "PRIVATE edited feedback" });
      await rateComplaint(sessions.cosigner!, complaint.trackingId, { rating: 5, feedback: "PRIVATE co-signer feedback" });
      assert.equal((await prisma.complaintParticipant.findUniqueOrThrow({ where: { id: own.id } })).rating, 3);
      assert.equal(await prisma.complaintParticipant.count({ where: { complaintId: complaint.id, rating: { not: null } } }), 2);
      assert.deepEqual(await prisma.complaint.findUniqueOrThrow({ where: { id: complaint.id } }), before);
      assert.deepEqual(await prisma.complaintTask.findMany({ where: { complaintId: complaint.id }, orderBy: { id: "asc" } }), tasks);
      assert.deepEqual(await prisma.identityRevealGrant.findMany({ where: { participant: { complaintId: complaint.id } }, orderBy: { id: "asc" } }), grants);
      assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: complaint.id } }), 0);
      assert.equal(await prisma.notification.count({ where: { complaintId: complaint.id } }), 0);
      assert.equal(await prisma.identityAccessAudit.count({ where: { complaintId: complaint.id } }), 0);
    });

    await t.test("individual feedback is returned only to its author, current Owner and current assignees", async () => {
      for (const key of ["student", "cosigner", "owner", "resolver", "second-resolver", "viewer", "previous-owner", "identity-resolver"]) {
        const response = await clients[key]!(`${url}/ratings`);
        assert.equal(response.status, 200);
        const data = complaintRatingsResponseSchema.parse((await response.json()).data);
        const staff = ["owner", "resolver", "second-resolver"].includes(key);
        assert.equal(data.entries.length, staff ? 2 : 0);
        assert.equal(data.canEdit, ["student", "cosigner"].includes(key));
        assert.equal(data.ownRating?.rating ?? null, key === "student" ? 3 : key === "cosigner" ? 5 : null);
        assert.deepEqual(data.summary, { average: 4, count: 2 });
        const serialized = JSON.stringify(data);
        for (const actor of Object.values(actors)) for (const identity of [actor.id, actor.email, actor.name]) assert.equal(serialized.includes(identity), false);
        assert.equal(serialized.includes("actor_id"), false);
        if (!staff && !["student", "cosigner"].includes(key)) assert.equal(serialized.includes("PRIVATE"), false);
      }
      for (const key of ["owner", "resolver", "second-resolver", "viewer", "previous-owner", "identity-resolver"]) await assert.rejects(rateComplaint(sessions[key]!, complaint.trackingId, { rating: 4 }), { status: 403 });
      for (const key of ["outsider", "ccm"]) {
        await assert.rejects(getComplaintRatings(sessions[key]!, complaint.trackingId), { status: 404 });
        await assert.rejects(rateComplaint(sessions[key]!, complaint.trackingId, { rating: 4 }), { status: 404 });
      }
      assert.equal((await clients.admin!(`${url}/ratings`)).status, 403);
      assert.equal((await clients.admin!(`${url}/rate`, { method: "POST", headers: { "X-CSRF-Token": csrfTokens.admin! }, body: JSON.stringify({ rating: 4 }) })).status, 403);
      await assert.rejects(getComplaintIdentity(sessions.owner!, complaint.trackingId), { status: 403 });
      assert.equal((await getComplaintIdentity(sessions["identity-resolver"]!, complaint.trackingId)).participants.length, 2);
    });

    await t.test("public reads expose average/count only, preserve opt-in and ignore participant anonymity", async () => {
      await rateComplaint(sessions.student!, named.trackingId, { rating: 3, feedback: "PRIVATE named feedback" });
      await rateComplaint(sessions.cosigner!, named.trackingId, { rating: 5 });
      await rateComplaint(sessions.student!, privateCase.trackingId, { rating: 1, feedback: "PRIVATE case feedback" });
      const response = await clients.admin!("/api/public/complaints");
      assert.equal(response.status, 200);
      const data = publicComplaintsResponseSchema.parse((await response.json()).data);
      const item = data.items.find(({ id }) => id === complaint.id);
      const namedItem = data.items.find(({ id }) => id === named.id);
      assert.deepEqual(item?.rating, { average: 4, count: 2 });
      assert.deepEqual(namedItem?.rating, item?.rating);
      assert.deepEqual(data.items.find(({ id }) => id === open.id)?.rating, { average: null, count: 0 });
      assert.equal(data.items.some(({ id }) => id === privateCase.id), false);
      const serialized = JSON.stringify(data);
      assert.equal(serialized.includes("PRIVATE"), false);
      for (const actor of Object.values(actors)) for (const identity of [actor.id, actor.email, actor.name]) assert.equal(serialized.includes(identity), false);
      assert.equal(serialized.includes("isAnonymous"), false);
      assert.equal((await browser()("/api/public/complaints")).status, 401);
    });

    await t.test("a former assignee with read-only access loses individual feedback immediately", async () => {
      const task = await prisma.complaintTask.findFirstOrThrow({ where: { complaintId: complaint.id, assignedResolverId: actors.resolver!.id } });
      await prisma.complaintViewer.create({ data: { complaintId: complaint.id, userId: actors.resolver!.id, reason: "shared" } });
      try {
        await prisma.complaintTask.update({ where: { id: task.id }, data: { assignedResolverId: actors["second-resolver"]!.id } });
        const oldAssignee = await getComplaintRatings(sessions.resolver!, complaint.trackingId);
        assert.deepEqual(oldAssignee.entries, []);
        assert.equal(oldAssignee.canEdit, false);
        assert.equal(JSON.stringify(oldAssignee).includes("PRIVATE"), false);
        assert.equal((await getComplaintRatings(sessions["second-resolver"]!, complaint.trackingId)).entries.length, 2);
      } finally {
        await prisma.complaintTask.update({ where: { id: task.id }, data: { assignedResolverId: actors.resolver!.id } });
        await prisma.complaintViewer.deleteMany({ where: { complaintId: complaint.id, userId: actors.resolver!.id, reason: "shared" } });
      }
    });

    await t.test("only Closed cases accept ratings, including Rejected outcomes", async () => {
      for (const status of ["Submitted", "Triaged", "Assigned", "InProgress", "NeedsInfoFromStudent", "ResolutionProposed", "MergedDuplicate", "Reopened", "Appealed"] as const) {
        await prisma.complaint.update({ where: { id: open.id }, data: { status } });
        await assert.rejects(rateComplaint(sessions.student!, open.trackingId, { rating: 4 }), { code: "RATING_CASE_NOT_CLOSED" });
        assert.equal((await getComplaintRatings(sessions.student!, open.trackingId)).canEdit, false);
      }
      await rateComplaint(sessions.student!, rejected.trackingId, { rating: 2, feedback: "" });
      assert.equal((await getComplaintRatings(sessions.student!, rejected.trackingId)).ownRating?.feedback, null);
      await prisma.user.update({ where: { id: actors.cosigner!.id }, data: { isActive: false } });
      try {
        await assert.rejects(rateComplaint(sessions.cosigner!, complaint.trackingId, { rating: 4 }), { status: 401 });
        assert.equal((await clients.cosigner!(`${url}/rate`, { method: "POST", headers: { "X-CSRF-Token": csrfTokens.cosigner! }, body: JSON.stringify({ rating: 4 }) })).status, 401);
      } finally { await prisma.user.update({ where: { id: actors.cosigner!.id }, data: { isActive: true } }); }
    });

    await t.test("concurrent retries update one participant row once and cannot overwrite another participant", async () => {
      const where = { name: "complaint_rated", properties: { path: ["complaint_id"], equals: complaint.id } };
      const before = await prisma.analyticsEvent.count({ where });
      const saved = await Promise.all(Array.from({ length: 5 }, () => rateComplaint(sessions.student!, complaint.trackingId, { rating: 4, feedback: "PRIVATE concurrent feedback" })));
      assert.equal(new Set(saved.map((entry) => entry.ratedAt)).size, 1);
      assert.equal(await prisma.analyticsEvent.count({ where }), before + 1);
      assert.equal((await getComplaintRatings(sessions.cosigner!, complaint.trackingId)).ownRating?.rating, 5);
      assert.deepEqual((await getComplaintRatings(sessions.owner!, complaint.trackingId)).summary, { average: 4.5, count: 2 });
      const events = await prisma.analyticsEvent.findMany({ where });
      for (const event of events) {
        assert.deepEqual(Object.keys(event.properties ?? {}).sort(), ["complaint_id", "rating"]);
        assert.equal(JSON.stringify(event.properties).includes("PRIVATE"), false);
      }
    });

    await t.test("a concurrent status change wins before a waiting rating write", async () => {
      let started = (): void => {};
      let release = (): void => {};
      const locked = new Promise<void>((resolve) => { started = resolve; });
      const gate = new Promise<void>((resolve) => { release = resolve; });
      const change = prisma.$transaction(async (tx) => {
        await tx.complaint.update({ where: { id: complaint.id }, data: { status: "InProgress" } });
        started();
        await gate;
      }, { timeout: 5_000 });
      await locked;
      const rejectedSave = assert.rejects(rateComplaint(sessions.student!, complaint.trackingId, { rating: 1 }), { code: "RATING_CASE_NOT_CLOSED" });
      release();
      await change;
      await rejectedSave;
      assert.equal((await getComplaintRatings(sessions.student!, complaint.trackingId)).ownRating?.rating, 4);
      await prisma.complaint.update({ where: { id: complaint.id }, data: { status: COMPLAINT_STATUS.CLOSED } });
    });

    await t.test("storage failure rolls back a rating and returns a safe error without feedback", async () => {
      const before = (await getComplaintRatings(sessions.student!, complaint.trackingId)).ownRating;
      await prisma.$executeRaw`ALTER TABLE "analytics_events" RENAME TO "ratings_test_analytics_unavailable"`;
      try {
        await assert.rejects(rateComplaint(sessions.student!, complaint.trackingId, { rating: 1, feedback: "PRIVATE storage failure feedback" }), (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.equal(error.message, "Your rating could not be saved. Please try again.");
          return true;
        });
      } finally { await prisma.$executeRaw`ALTER TABLE "ratings_test_analytics_unavailable" RENAME TO "analytics_events"`; }
      assert.deepEqual((await getComplaintRatings(sessions.student!, complaint.trackingId)).ownRating, before);
      const publicItem = (await listPublicComplaints(sessions.admin!, {})).items.find(({ id }) => id === complaint.id);
      assert.deepEqual(publicItem?.rating, { average: 4.5, count: 2 });
    });

    await t.test("the database rejects scores outside 1–5", async () => {
      for (const rating of [0, 6]) await assert.rejects(prisma.complaintParticipant.update({ where: { complaintId_userId: { complaintId: complaint.id, userId: actors.student!.id } }, data: { rating } }));
    });
  } finally {
    // These fixtures include append-only identity audit rows. Discard the disposable database after the suite.
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await sessionPool.end();
    await prisma.$disconnect();
  }
});
