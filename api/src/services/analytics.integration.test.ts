import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import test from "node:test";
import { Client } from "pg";
import argon2 from "argon2";
import { analyticsResponseSchema } from "@cmp3/shared";
import type { Complaint, Prisma } from "@prisma/client";

const sourceUrl = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/unconfigured");
const disposable = ["127.0.0.1", "localhost", "::1"].includes(sourceUrl.hostname) && /test/i.test(sourceUrl.pathname);
const NOW = new Date("2026-12-14T06:00:00.000Z");
const HOUR = 3_600_000;

test("analytics: hand-calculated aggregates, directory scope and HTTP privacy", { skip: disposable ? false : "requires a disposable local test database" }, async (t) => {
  // Other integration suites leave append-only fixtures. Give this aggregate test its own
  // database so exact global expectations never depend on suite order or another fixture.
  const databaseName = `analytics_${randomUUID().replaceAll("-", "")}`;
  const admin = new Client({ connectionString: sourceUrl.toString() });
  await admin.connect();
  const databaseUrl = new URL(sourceUrl);
  databaseUrl.pathname = `/${databaseName}`;
  let closeApplication = async (): Promise<void> => {};
  try {
    // This identifier is generated exclusively from a UUID above, with no user input.
    await admin.query(`CREATE DATABASE "${databaseName}"`);
    process.env.DATABASE_URL = databaseUrl.toString();
    const require = createRequire(import.meta.url);
    execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), "migrate", "deploy", "--schema", fileURLToPath(new URL("../../prisma/schema.prisma", import.meta.url))], { env: process.env, stdio: "pipe" });
    const [{ app }, { prisma }, { sessionPool }, { getAnalytics }, { findSessionUserById }, { getComplaintDetail }] = await Promise.all([
      import("../app.mjs"), import("../db/client.js"), import("../auth/session.js"), import("./analyticsReads.js"), import("./users.js"), import("./complaintReads.js"),
    ]);
    const server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    closeApplication = async (): Promise<void> => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      await sessionPool.end();
      await prisma.$disconnect();
    };
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}`;
    const password = "Analytics-test-only-2026";
    const hash = await argon2.hash(password);
    const layer = await prisma.layer.create({ data: { name: "Analytics test layer" } });
    const parent = await prisma.component.create({ data: { name: "Faculty", layerId: layer.id, rankLevel: 2 } });
    const a = await prisma.component.create({ data: { name: "Department A", layerId: layer.id, rankLevel: 1, parentComponentId: parent.id } });
    const b = await prisma.component.create({ data: { name: "Department B", layerId: layer.id, rankLevel: 1, parentComponentId: parent.id } });
    const empty = await prisma.component.create({ data: { name: "Empty department", layerId: layer.id, rankLevel: 1 } });
    const users: Record<string, { id: string; email: string }> = {};
    for (const name of ["student", "ownerA", "resolverA", "ownerB", "resolverB", "parentOwner", "multi", "admin", "ccm", "former", "disabled", "cosigner1", "cosigner2", "cosigner3"]) {
      users[name] = await prisma.user.create({ data: { name: `PRIVATE person ${name}`, email: `${name.toLowerCase()}@ugrad.iiuc.ac.bd`, passwordHash: hash, systemRole: name === "admin" ? "admin" : name === "ccm" ? "ccm" : "user", isActive: name !== "disabled" } });
    }
    for (const [name, componentId, senior] of [["ownerA", a.id, true], ["resolverA", a.id, false], ["ownerB", b.id, true], ["resolverB", b.id, false], ["parentOwner", parent.id, true], ["multi", a.id, false], ["multi", b.id, false], ["ccm", parent.id, false], ["disabled", a.id, false]] as const) {
      await prisma.componentMember.create({ data: { userId: users[name]!.id, componentId, memberRole: senior ? "senior_resolver" : "resolver", title: name } });
    }
    let sequence = 0;
    const cases: Complaint[] = [];
    async function createCase(data: Partial<Prisma.ComplaintUncheckedCreateInput> = {}): Promise<Complaint> {
      const complaint = await prisma.complaint.create({ data: {
        trackingId: `ANALYTICS-${++sequence}`, description: "PRIVATE complaint canary", category: "Academic", componentId: a.id, originalComponentId: a.id,
        ownerUserId: users.ownerA!.id, ownerComponentId: a.id, isAnonymous: true, publicOptIn: false,
        createdAt: new Date(NOW.getTime() - 24 * HOUR), status: "Submitted", ...data,
      } });
      cases.push(complaint);
      return complaint;
    }
    const closed = await createCase({ createdAt: new Date("2026-11-30T17:00:00Z"), closedAt: new Date("2026-11-30T19:00:00Z"), status: "Closed", outcome: "Resolved", resolutionText: "PRIVATE resolution canary", dueDate: new Date("2026-11-30T18:00:00Z") });
    const rejected = await createCase({ category: "Administration", createdAt: new Date("2026-12-01T00:00:00Z"), closedAt: new Date("2026-12-01T06:00:00Z"), status: "Closed", outcome: "Rejected", resolutionReason: "PRIVATE rejection canary" });
    await createCase({ createdAt: new Date("2025-12-20T00:00:00Z"), closedAt: new Date("2025-12-20T10:00:00Z"), status: "Closed", outcome: "Resolved" });
    await createCase({ createdAt: new Date("2026-01-01T00:00:00Z"), closedAt: new Date("2026-01-01T14:00:00Z"), status: "Closed", outcome: "Resolved" });
    await createCase({ status: "NeedsInfoFromStudent", dueDate: new Date(NOW.getTime() - HOUR) });
    await createCase({ status: "Reopened", createdAt: new Date(NOW.getTime() - 48 * HOUR), closedAt: new Date(NOW.getTime() - 24 * HOUR), dueDate: new Date(NOW.getTime() + HOUR) });
    await createCase({ createdAt: new Date(NOW.getTime() - 72 * HOUR) });
    await createCase({ status: "InProgress", createdAt: new Date(NOW.getTime() - 96 * HOUR), priority: "Custom", customDueDays: 40, customDueHours: 0, dueDate: NOW });
    await createCase({ componentId: b.id, ownerUserId: users.ownerB!.id, ownerComponentId: b.id, category: "Administration", createdAt: new Date(Date.parse("2026-12-05T06:00:00Z") - 1000 * HOUR), closedAt: new Date("2026-12-05T06:00:00Z"), status: "Closed", outcome: "Resolved" });
    const moved = await createCase({ componentId: b.id, originalComponentId: a.id, ownerUserId: users.ownerB!.id, ownerComponentId: b.id, category: "Administration", createdAt: new Date(NOW.getTime() - 120 * HOUR), dueDate: new Date(NOW.getTime() - HOUR) });
    await createCase({ componentId: null, originalComponentId: null, ownerUserId: null, ownerComponentId: null, ownedByCcm: true, category: "NotSure", createdAt: new Date(NOW.getTime() - 240 * HOUR), dueDate: new Date(NOW.getTime() - HOUR) });
    await createCase({ status: "MergedDuplicate", mergedIntoId: closed.id, dueDate: new Date(NOW.getTime() - HOUR) });
    await createCase({ componentId: b.id, ownerUserId: users.ownerB!.id, ownerComponentId: b.id, status: "MergedDuplicate", mergedIntoId: closed.id, dueDate: new Date(NOW.getTime() - HOUR) });
    await createCase({ status: "MergedDuplicate", mergedIntoId: rejected.id, dueDate: new Date(NOW.getTime() - HOUR) });
    await prisma.complaintTask.create({ data: { complaintId: closed.id, componentId: b.id, assignedResolverId: users.resolverB!.id, status: "ResolutionProposed" } });
    for (const name of ["cosigner1", "cosigner2", "cosigner3"]) await prisma.complaintParticipant.create({ data: { complaintId: closed.id, userId: users[name]!.id, kind: "cosigner", isAnonymous: true, rating: 1, feedback: "PRIVATE feedback canary" } });
    await prisma.complaintViewer.create({ data: { complaintId: closed.id, userId: users.former!.id, reason: "escalated_from" } });

    function browser(): (path: string, init?: RequestInit) => Promise<Response> {
      let cookie = "";
      return async (path, init = {}): Promise<Response> => {
        const response = await fetch(base + path, { ...init, headers: { "Content-Type": "application/json", ...init.headers, ...(cookie ? { Cookie: cookie } : {}) } });
        const next = response.headers.getSetCookie().find((value) => value.startsWith("cmp3.sid="));
        if (next) cookie = next.split(";")[0]!;
        return response;
      };
    }
    const clients: Record<string, ReturnType<typeof browser>> = {};
    for (const name of ["student", "ownerA", "resolverA", "parentOwner", "resolverB", "multi", "admin", "ccm", "former"]) {
      const request = browser();
      const csrf = (await (await request("/api/v1/auth/csrf")).json()).data.csrfToken;
      assert.equal((await request("/api/v1/auth/login", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: JSON.stringify({ email: users[name]!.email, password }) })).status, 200);
      clients[name] = request;
    }

    await t.test("A matches the hand-calculated closed and open seed", async () => {
      const view = await getAnalytics(users.resolverA!.id, {}, NOW);
      assert.deepEqual(view.summary, { openCount: 4, overdueCount: 1, averageOpenAgeHours: 60, medianTurnaroundHours: 8, closedCount: 4 });
      assert.deepEqual(view.components.map((row) => row.key), [a.id]);
      assert.equal(view.componentRows.length, 1);
      assert.equal(view.hasComplaints, true);
    });
    await t.test("monthly buckets use closure month in Dhaka, with true gaps and a rolling year", async () => {
      const view = await getAnalytics(users.ownerA!.id, {}, NOW);
      assert.equal(view.monthlyTrend.length, 12);
      assert.equal(view.monthlyTrend[0]!.month, "2026-01");
      const december = view.monthlyTrend.at(-1)!;
      assert.deepEqual({ ...december, medianDays: null }, { month: "2026-12", label: "Dec", fullLabel: "December 2026", medianDays: null, closedCount: 2 });
      assert.ok(Math.abs(december.medianDays! - 4 / 24) < 1e-12);
      assert.equal(view.monthlyTrend[1]!.closedCount, 0);
      assert.equal(view.monthlyTrend[1]!.medianDays, null);
      assert.equal(view.monthlyTrend.reduce((sum, month) => sum + month.closedCount, 0), 3);
      const nextYear = await getAnalytics(users.ownerA!.id, {}, new Date("2027-01-01T00:00:00+06:00"));
      assert.equal(nextYear.monthlyTrend[0]!.month, "2026-02");
      assert.equal(nextYear.monthlyTrend.at(-1)!.month, "2027-01");
    });
    await t.test("global pooled median uses individual cases and includes the unrouted workload", async () => {
      for (const name of ["admin", "ccm", "multi"]) {
        const view = await getAnalytics(users[name]!.id, {}, NOW);
        assert.equal(view.summary.medianTurnaroundHours, 10);
        assert.equal(view.summary.closedCount, 5);
        assert.equal(view.summary.openCount, name === "multi" ? 5 : 6);
        assert.equal(view.summary.overdueCount, name === "multi" ? 2 : 3);
      }
      assert.equal((await getAnalytics(users.admin!.id, {}, NOW)).summary.averageOpenAgeHours, 100);
      const unrouted = await getAnalytics(users.admin!.id, { component: "ccm" }, NOW);
      assert.deepEqual(unrouted.summary, { openCount: 1, overdueCount: 1, averageOpenAgeHours: 240, medianTurnaroundHours: null, closedCount: 0 });
    });
    await t.test("recurrence independently counts child relations under the survivor's component/category", async () => {
      const view = await getAnalytics(users.resolverA!.id, {}, NOW);
      assert.deepEqual(view.recurring.map((row) => ({ category: row.category, merged: row.mergedCount, cosigners: row.cosignerCount })), [
        { category: "Academic", merged: 2, cosigners: 3 }, { category: "Administration", merged: 1, cosigners: 0 },
      ]);
      assert.equal((await getAnalytics(users.resolverB!.id, {}, NOW)).recurring.length, 0);
    });
    await t.test("current component attribution ignores original routing and shared task membership", async () => {
      const view = await getAnalytics(users.resolverB!.id, {}, NOW);
      assert.equal(moved.originalComponentId, a.id);
      assert.equal(view.summary.openCount, 1);
      assert.equal(view.summary.closedCount, 1);
      assert.equal(view.summary.medianTurnaroundHours, 1000);
      const parentView = await getAnalytics(users.parentOwner!.id, {}, NOW);
      assert.equal(parentView.hasComplaints, false);
      assert.equal(parentView.summary.openCount, 0);
    });
    await t.test("the API denies outside components and unprivileged readers without directory probing", async () => {
      assert.equal((await browser()("/api/v1/analytics")).status, 401);
      for (const name of ["student", "former"]) assert.equal((await clients[name]!("/api/v1/analytics")).status, 403);
      for (const key of [b.id, parent.id, "ccm", randomUUID()]) {
        const response = await clients.resolverA!(`/api/v1/analytics?component=${key}`);
        assert.equal(response.status, 403);
        assert.equal((await response.json()).error.code, "ANALYTICS_COMPONENT_FORBIDDEN");
      }
      assert.equal((await clients.parentOwner!(`/api/v1/analytics?component=${a.id}`)).status, 403);
      for (const suffix of ["?component=invalid", "?scope=all", "?userId=" + users.admin!.id, `?component=${a.id}&component=${b.id}`]) assert.equal((await clients.resolverA!("/api/v1/analytics" + suffix)).status, 400);
    });
    await t.test("HTTP responses are strictly aggregate-only, including Admin", async () => {
      for (const name of ["ownerA", "resolverA", "multi", "ccm", "admin"]) {
        const response = await clients[name]!("/api/v1/analytics");
        assert.equal(response.status, 200);
        assert.equal(response.headers.get("Cache-Control"), "private, no-store");
        const data = analyticsResponseSchema.parse((await response.json()).data);
        const serialized = JSON.stringify(data);
        for (const forbidden of ["PRIVATE", "description", "feedback", "trackingId", "ownerUserId", "actor_id", ...Object.values(users).map((user) => user.id), ...cases.map((complaint) => complaint.id)]) assert.equal(serialized.includes(forbidden), false, forbidden);
      }
      const adminUser = await findSessionUserById(users.admin!.id);
      assert.ok(adminUser);
      await assert.rejects(getComplaintDetail(adminUser, closed.trackingId), { status: 403 });
    });
    await t.test("CSV and PDF downloads recheck scope and expose only aggregates", async () => {
      for (const name of ["resolverA", "admin"]) {
        for (const format of ["csv", "pdf"] as const) {
          const response = await clients[name]!(`/api/v1/analytics/export/${format}?component=${a.id}`);
          assert.equal(response.status, 200);
          assert.equal(response.headers.get("Cache-Control"), "private, no-store");
          assert.match(response.headers.get("Content-Disposition") ?? "", new RegExp(`attachment; filename="?analytics-.*\\.${format}"?`));
          assert.match(response.headers.get("Content-Type") ?? "", new RegExp(format === "csv" ? "^text/csv" : "^application/pdf"));
          const bytes = Buffer.from(await response.arrayBuffer());
          if (format === "pdf") assert.equal(bytes.subarray(0, 5).toString("ascii"), "%PDF-");
          else {
            const csv = bytes.toString("utf8");
            for (const metric of ["open_count", "overdue_count", "median_turnaround", "merged_duplicates", "co_signers"]) assert.ok(csv.includes(metric));
            for (const forbidden of ["PRIVATE", "description", "feedback", "trackingId", "ownerUserId", ...Object.values(users).map((user) => user.id), ...cases.map((complaint) => complaint.id)]) assert.equal(csv.includes(forbidden), false, forbidden);
          }
        }
      }
      assert.equal((await browser()(`/api/v1/analytics/export/csv?component=${a.id}`)).status, 401);
      assert.equal((await clients.student!(`/api/v1/analytics/export/pdf?component=${a.id}`)).status, 403);
      assert.equal((await clients.resolverA!(`/api/v1/analytics/export/csv?component=${b.id}`)).status, 403);
      assert.equal((await clients.resolverA!("/api/v1/analytics/export/csv?scope=all")).status, 400);
      assert.equal((await clients.resolverA!("/api/v1/analytics/export/xlsx")).status, 400);
    });
    await t.test("an empty selected component has zero counts and absent medians", async () => {
      const view = await getAnalytics(users.admin!.id, { component: empty.id }, NOW);
      assert.equal(view.hasComplaints, false);
      assert.deepEqual(view.summary, { openCount: 0, overdueCount: 0, averageOpenAgeHours: null, medianTurnaroundHours: null, closedCount: 0 });
      assert.equal(view.componentRows.length, 1);
      assert.equal(view.recurring.length, 0);
      assert.ok(view.monthlyTrend.every((month) => month.medianDays === null && month.closedCount === 0));
    });
    await t.test("aggregate reads preserve complaint state, ratings and audit/event counts", async () => {
      const before = await prisma.complaint.findMany({ orderBy: { id: "asc" } });
      const participants = await prisma.complaintParticipant.findMany({ orderBy: { id: "asc" } });
      const counts = async (): Promise<number[]> => Promise.all([prisma.analyticsEvent.count(), prisma.complaintTimelineEvent.count(), prisma.identityAccessAudit.count(), prisma.notification.count()]);
      const beforeCounts = await counts();
      await getAnalytics(users.admin!.id, {}, NOW);
      await getAnalytics(users.ownerA!.id, {}, NOW);
      assert.deepEqual(await prisma.complaint.findMany({ orderBy: { id: "asc" } }), before);
      assert.deepEqual(await prisma.complaintParticipant.findMany({ orderBy: { id: "asc" } }), participants);
      assert.deepEqual(await counts(), beforeCounts);
    });
    await t.test("membership and account changes take effect despite an existing login", async () => {
      await prisma.componentMember.deleteMany({ where: { userId: users.resolverA!.id } });
      assert.equal((await clients.resolverA!("/api/v1/analytics")).status, 403);
      assert.equal((await clients.resolverA!("/api/v1/analytics/export/csv")).status, 403);
      await prisma.componentMember.deleteMany({ where: { userId: users.multi!.id, componentId: b.id } });
      const reduced = await getAnalytics(users.multi!.id, {}, NOW);
      assert.deepEqual(reduced.components.map((row) => row.key), [a.id]);
      await assert.rejects(getAnalytics(users.multi!.id, { component: b.id }, NOW), { status: 403 });
      await assert.rejects(getAnalytics(users.disabled!.id, {}, NOW), { status: 401 });
      await prisma.user.update({ where: { id: users.admin!.id }, data: { isActive: false } });
      assert.equal((await clients.admin!("/api/v1/analytics")).status, 401);
      await prisma.user.update({ where: { id: users.admin!.id }, data: { isActive: true } });
    });
    await t.test("storage failures become safe API errors", async () => {
      await prisma.$executeRaw`ALTER TABLE complaints RENAME TO analytics_test_unavailable`;
      try {
        const response = await clients.ccm!("/api/v1/analytics");
        assert.equal(response.status, 503);
        const error = (await response.json()).error;
        assert.equal(error.code, "ANALYTICS_UNAVAILABLE");
        assert.equal(error.message, "Analytics could not be loaded. Please try again.");
        assert.equal(JSON.stringify(error).includes("analytics_test_unavailable"), false);
      } finally { await prisma.$executeRaw`ALTER TABLE analytics_test_unavailable RENAME TO complaints`; }
    });
  } finally {
    await closeApplication();
    // Discard only this test's generated database; the source database is never modified.
    await admin.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    await admin.end();
  }
});
