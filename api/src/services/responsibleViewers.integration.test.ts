import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import argon2 from "argon2";
import { app } from "../app.mjs";
import { prisma } from "../db/client.js";
import type { SessionUser } from "../types/auth.js";
import { resolveComplaintAccess } from "./access.js";
import { deleteMember } from "./admin.js";
import { getComplaintDetail, getComplaintIdentity, listComplaints } from "./complaintReads.js";
import { forwardComplaint } from "./ownership.js";
import { getComplaintRatings } from "./ratings.js";
import { getResponsibleViewerOptions, setResponsibleViewers } from "./responsibleViewers.js";

const local = ["127.0.0.1", "localhost", "::1"].includes(new URL(process.env.DATABASE_URL ?? "postgresql://localhost/unused").hostname);

test("Owner-selected viewers: multiple readers, privacy, removal, membership and routing revocation", { skip: local ? false : "requires a disposable local database" }, async () => {
  const nonce = randomUUID().slice(0, 10);
  const users: Record<string, { id: string; name: string; email: string }> = {};
  const password = `Responsible-viewer-test-${nonce}`;
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}`;
  function browser() {
    let cookie = "";
    return async (path: string, init: RequestInit = {}) => {
      const response = await fetch(base + path, { ...init, headers: { "Content-Type": "application/json", ...init.headers, ...(cookie ? { Cookie: cookie } : {}) } });
      const nextCookie = response.headers.getSetCookie().find((value) => value.startsWith("cmp3.sid="));
      if (nextCookie) cookie = nextCookie.split(";")[0]!;
      return response;
    };
  }
  async function login(key: string) {
    const request = browser();
    const first = await (await request("/api/v1/auth/csrf")).json();
    assert.equal((await request("/api/v1/auth/login", { method: "POST", headers: { "X-CSRF-Token": first.data.csrfToken }, body: JSON.stringify({ email: users[key]!.email, password }) })).status, 200);
    const second = await (await request("/api/v1/auth/csrf")).json();
    return { request, csrf: second.data.csrfToken as string };
  }
  function session(key: string, role: "user" | "admin" = "user"): SessionUser {
    const account = users[key]!;
    return { ...account, systemRole: role, viewRole: role === "admin" ? "Admin" : key === "student" ? "Student" : "Owner", componentNames: [], department: null, faculty: null, isActive: true, memberRoles: [] };
  }
  try {
    const passwordHash = await argon2.hash(password);
    const existingLayer = await prisma.layer.findUnique({ where: { name: "Academic" } });
    const layer = existingLayer ?? await prisma.layer.create({ data: { name: "Academic" } });
    const first = await prisma.component.create({ data: { layerId: layer.id, name: `First ${nonce}`, rankLevel: 10 } });
    const second = await prisma.component.create({ data: { layerId: layer.id, name: `Second ${nonce}`, rankLevel: 20 } });
    for (const key of ["owner", "next-owner", "viewer-a", "viewer-b", "outsider", "student", "admin"]) {
      users[key] = await prisma.user.create({ data: { name: `RV ${key}`, email: `rv-${key}-${nonce}@ugrad.iiuc.ac.bd`, passwordHash, systemRole: key === "admin" ? "admin" : "user" } });
    }
    const firstMember = await prisma.componentMember.create({ data: { componentId: first.id, userId: users.owner!.id, memberRole: "senior_resolver", title: "Department Head" } });
    await prisma.componentMember.create({ data: { componentId: second.id, userId: users["next-owner"]!.id, memberRole: "senior_resolver", title: "Faculty Head" } });
    const memberA = await prisma.componentMember.create({ data: { componentId: first.id, userId: users["viewer-a"]!.id, memberRole: "resolver", title: "Teacher" } });
    await prisma.componentMember.create({ data: { componentId: first.id, userId: users["viewer-b"]!.id, memberRole: "resolver", title: "Officer" } });
    assert.ok(firstMember.id);
    const complaint = await prisma.complaint.create({ data: { trackingId: `RV-${nonce}-OPEN`, category: "Academic", componentId: first.id, originalComponentId: first.id, ownerComponentId: first.id, ownerUserId: users.owner!.id, description: "Fictional complaint details for selected reader verification.", status: "Triaged", isAnonymous: true } });
    const participant = await prisma.complaintParticipant.create({ data: { complaintId: complaint.id, userId: users.student!.id, kind: "complainer", isAnonymous: true } });
    const owner = session("owner");
    const viewerA = session("viewer-a");
    const viewerB = session("viewer-b");
    const outsider = session("outsider");
    const selected = await setResponsibleViewers(owner, complaint.trackingId, { userIds: [viewerA.id, viewerB.id] });
    assert.equal(selected.viewers.length, 2);
    const grantEvent = await prisma.complaintTimelineEvent.findFirstOrThrow({ where: { complaintId: complaint.id, type: "responsible_viewers_updated" }, select: { note: true } });
    assert.equal(grantEvent.note, "Responsible viewers: 2 selected");
    const url = `/api/v1/complaints/${complaint.trackingId}/responsible-viewers`;
    const ownerBrowser = await login("owner");
    const viewerBrowser = await login("viewer-a");
    const adminBrowser = await login("admin");
    assert.equal((await ownerBrowser.request(url)).status, 200);
    assert.equal((await viewerBrowser.request(url)).status, 403);
    assert.equal((await adminBrowser.request(url)).status, 403);
    assert.equal((await ownerBrowser.request(url, { method: "PUT", body: JSON.stringify({ userIds: [viewerA.id, viewerB.id] }) })).status, 403);
    assert.equal((await ownerBrowser.request(url, { method: "PUT", headers: { "X-CSRF-Token": ownerBrowser.csrf }, body: JSON.stringify({ userIds: [viewerA.id, viewerB.id] }) })).status, 200);
    assert.equal(await prisma.complaintTimelineEvent.count({ where: { complaintId: complaint.id, type: "responsible_viewers_updated" } }), 1);
    assert.equal((await viewerBrowser.request(`/api/v1/complaints/${complaint.trackingId}`)).status, 200);
    assert.equal((await viewerBrowser.request(`/api/v1/complaints/${complaint.trackingId}/identity`)).status, 403);
    assert.equal((await getResponsibleViewerOptions(owner, complaint.trackingId)).viewers.length, 2);
    assert.equal((await getComplaintDetail(viewerA, complaint.trackingId)).responsibleViewers.length, 2);
    assert.equal((await resolveComplaintAccess(viewerA, complaint.id)).canWriteTask("any-task"), false);
    assert.equal((await resolveComplaintAccess(viewerA, complaint.id)).canOwnerAct, false);
    await assert.rejects(getComplaintIdentity(viewerA, complaint.trackingId), { status: 403 });
    await assert.rejects(getComplaintDetail(outsider, complaint.trackingId), { status: 404 });
    assert.equal((await listComplaints(viewerA, {})).items.some((item) => item.trackingId === complaint.trackingId), true);
    await assert.rejects(setResponsibleViewers(viewerA, complaint.trackingId, { userIds: [] }), { status: 403 });
    await assert.rejects(setResponsibleViewers(owner, complaint.trackingId, { userIds: [outsider.id] }), { status: 400 });
    await setResponsibleViewers(owner, complaint.trackingId, { userIds: [viewerA.id] });
    await assert.rejects(getComplaintDetail(viewerB, complaint.trackingId), { status: 404 });
    await deleteMember(users.admin!.id, memberA.id);
    await assert.rejects(getComplaintDetail(viewerA, complaint.trackingId), { status: 404 });
    assert.equal(await prisma.complaintViewer.count({ where: { complaintId: complaint.id, userId: viewerA.id, reason: "responsible" } }), 0);

    await setResponsibleViewers(owner, complaint.trackingId, { userIds: [viewerB.id] });
    await forwardComplaint(owner, complaint.trackingId, { componentId: second.id });
    await assert.rejects(getComplaintDetail(viewerB, complaint.trackingId), { status: 404 });
    assert.equal(await prisma.complaintViewer.count({ where: { complaintId: complaint.id, reason: "responsible" } }), 0);

    const closed = await prisma.complaint.create({ data: { trackingId: `RV-${nonce}-CLOSED`, category: "Academic", componentId: first.id, originalComponentId: first.id, ownerComponentId: first.id, ownerUserId: owner.id, description: "Fictional closed case for private rating verification.", status: "Triaged", isAnonymous: true } });
    const closedParticipant = await prisma.complaintParticipant.create({ data: { complaintId: closed.id, userId: users.student!.id, kind: "complainer", isAnonymous: true } });
    await setResponsibleViewers(owner, closed.trackingId, { userIds: [viewerB.id] });
    await prisma.complaint.update({ where: { id: closed.id }, data: { status: "Closed", outcome: "Resolved", closedAt: new Date(), resolutionText: "Fixture decision" } });
    await prisma.complaintParticipant.update({ where: { id: closedParticipant.id }, data: { rating: 2, feedback: "Private participant feedback", ratedAt: new Date() } });
    const ratings = await getComplaintRatings(viewerB, closed.trackingId);
    assert.deepEqual(ratings.entries, []);
    assert.equal(ratings.ownRating, null);
    await assert.rejects(setResponsibleViewers(owner, closed.trackingId, { userIds: [] }), { status: 409 });
    assert.equal(participant.id.length > 0, true);
  } finally {
    // Timeline and identity audit rows are append-only; discard the isolated test database after the suite.
    server.close();
    await once(server, "close");
    await prisma.$disconnect();
  }
});
