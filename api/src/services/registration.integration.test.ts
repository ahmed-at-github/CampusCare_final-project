import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { once } from "node:events";
import test from "node:test";
import { Client } from "pg";
import argon2 from "argon2";

const sourceUrl = new URL(process.env.DATABASE_URL ?? "postgresql://localhost/unconfigured");
const disposable = ["127.0.0.1", "localhost", "::1"].includes(sourceUrl.hostname) && /test/i.test(sourceUrl.pathname);

test("student registration requires Admin activation and the institutional domain", { skip: disposable ? false : "requires a disposable local test database" }, async () => {
  const databaseName = `registration_${randomUUID().replaceAll("-", "")}`;
  const databaseUrl = new URL(sourceUrl);
  databaseUrl.pathname = `/${databaseName}`;
  const adminConnection = new Client({ connectionString: sourceUrl.toString() });
  await adminConnection.connect();
  let closeApplication = async (): Promise<void> => {};
  try {
    await adminConnection.query(`CREATE DATABASE "${databaseName}"`);
    process.env.DATABASE_URL = databaseUrl.toString();
    const require = createRequire(import.meta.url);
    execFileSync(process.execPath, [require.resolve("prisma/build/index.js"), "migrate", "deploy", "--schema", fileURLToPath(new URL("../../prisma/schema.prisma", import.meta.url))], { env: process.env, stdio: "pipe" });
    const [{ app }, { prisma }, { sessionPool }, { config }, { registerStudentAccount }] = await Promise.all([
      import("../app.mjs"), import("../db/client.js"), import("../auth/session.js"), import("../config.js"), import("./users.js"),
    ]);
    const server = app.listen(0, "127.0.0.1");
    closeApplication = async () => {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      await sessionPool.end();
      await prisma.$disconnect();
    };
    await once(server, "listening");
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const base = `http://127.0.0.1:${address.port}/api/v1`;
    function browser() {
      let cookie = "";
      return async (path: string, init: RequestInit = {}): Promise<Response> => {
        const response = await fetch(base + path, { ...init, headers: { "Content-Type": "application/json", ...init.headers, ...(cookie ? { Cookie: cookie } : {}) } });
        // Read the full response before the next request, as the browser API client does.
        // Cookie-session storage can finish after fetch has already returned its headers.
        await response.clone().arrayBuffer();
        const nextCookie = response.headers.getSetCookie().find((value) => value.startsWith("cmp3.sid="));
        if (nextCookie) cookie = nextCookie.split(";")[0]!;
        return response;
      };
    }
    const hash = await argon2.hash("Staff-password-test-2026");
    const administrator = await prisma.user.create({ data: { name: "Administrator", email: "admin@ugrad.iiuc.ac.bd", passwordHash: hash, systemRole: "admin" } });
    const secondAdmin = await prisma.user.create({ data: { name: "Second Admin", email: "second-admin@ugrad.iiuc.ac.bd", passwordHash: hash, systemRole: "admin" } });
    await prisma.user.create({ data: { name: "Disabled Admin", email: "disabled-admin@ugrad.iiuc.ac.bd", passwordHash: hash, systemRole: "admin", isActive: false } });
    const staff = await prisma.user.create({ data: { name: "Other user", email: "staff@ugrad.iiuc.ac.bd", passwordHash: hash } });
    const student = browser();
    const csrf = (await (await student("/auth/csrf")).json()).data.csrfToken as string;
    const post = (path: string, body: unknown, token = csrf) => student(path, { method: "POST", headers: { "X-CSRF-Token": token }, body: JSON.stringify(body) });
    const input = { name: "  Sample Student  ", email: "c231222@ugrad.iiuc.ac.bd", password: "Registration-test-password-2026" };
    assert.deepEqual(config.INSTITUTIONAL_EMAIL_DOMAINS, ["ugrad.iiuc.ac.bd"]);
    assert.equal((await post("/auth/register", input, "invalid-token")).status, 403);
    assert.equal((await post("/auth/register", { ...input, active: true, role: "admin" })).status, 400);
    assert.equal(await prisma.notification.count(), 0);
    const createdResponse = await post("/auth/register", input);
    assert.equal(createdResponse.status, 200);
    const receipt = await createdResponse.json();
    const created = await prisma.user.findUniqueOrThrow({ where: { email: input.email }, include: { componentMemberships: true } });
    assert.equal(created.name, "Sample Student");
    assert.equal(created.isActive, false);
    assert.equal(created.systemRole, "user");
    assert.equal(created.departmentComponentId, null);
    assert.equal(created.facultyComponentId, null);
    assert.equal(created.componentMemberships.length, 0);
    assert.equal(await argon2.verify(created.passwordHash, input.password), true);
    const notices = await prisma.notification.findMany({ where: { type: "student_account_pending_activation" } });
    assert.equal(notices.length, 2);
    assert.deepEqual(notices.map((item) => item.userId).sort(), [administrator.id, secondAdmin.id].sort());
    assert.ok(notices.every((item) => item.complaintId === null && item.channel === "in_app" && item.readAt === null));
    assert.equal((await post("/auth/login", input)).status, 400); // Login accepts only credentials.
    assert.equal((await post("/auth/login", { email: input.email, password: input.password })).status, 403);
    assert.equal((await student("/auth/me")).status, 401);
    const duplicate = await post("/auth/register", { ...input, password: "Changed-password-must-not-apply" });
    assert.deepEqual(await duplicate.json(), receipt);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: created.id } })).passwordHash, created.passwordHash);
    assert.equal(await prisma.notification.count(), 2);
    const activation = { name: created.name, email: created.email, role: "user", departmentId: null, facultyId: null, active: true };
    const patch = { method: "PATCH", headers: { "X-CSRF-Token": csrf }, body: JSON.stringify(activation) };
    assert.equal((await student(`/admin/users/${created.id}`, patch)).status, 401);
    for (const actor of [staff, administrator]) {
      const client = browser();
      const loginToken = (await (await client("/auth/csrf")).json()).data.csrfToken as string;
      assert.equal((await client("/auth/login", { method: "POST", headers: { "X-CSRF-Token": loginToken }, body: JSON.stringify({ email: actor.email, password: "Staff-password-test-2026" }) })).status, 200);
      const actorToken = (await (await client("/auth/csrf")).json()).data.csrfToken as string;
      const notificationResponse = await client("/notifications");
      const notificationBody = await notificationResponse.json();
      assert.equal(notificationResponse.status, 200, JSON.stringify(notificationBody));
      const notificationData = notificationBody.data;
      assert.equal(notificationData.unreadCount, actor.id === administrator.id ? 1 : 0);
      assert.equal(notificationData.items.length, actor.id === administrator.id ? 1 : 0);
      if (actor.id === administrator.id) {
        const notice = notificationData.items[0];
        assert.deepEqual(Object.keys(notice).sort(), ["complaint", "createdAt", "id", "readAt", "type"]);
        assert.equal(notice.type, "student_account_pending_activation");
        assert.equal(notice.complaint, null);
        const markRead = await client(`/notifications/${notice.id}/read`, { method: "PATCH", headers: { "X-CSRF-Token": actorToken }, body: "{}" });
        assert.equal(markRead.status, 200);
        assert.equal((await markRead.json()).data.unreadCount, 0);
        const otherAdminNotice = notices.find((item) => item.userId === secondAdmin.id)!;
        assert.equal((await client(`/notifications/${otherAdminNotice.id}/read`, { method: "PATCH", headers: { "X-CSRF-Token": actorToken }, body: "{}" })).status, 404);
      }
      if (actor.id === administrator.id) {
        assert.equal((await client(`/admin/users/${created.id}`, { ...patch, headers: { "X-CSRF-Token": "invalid-token" } })).status, 403);
      }
      const result = await client(`/admin/users/${created.id}`, { ...patch, headers: { "X-CSRF-Token": actorToken } });
      assert.equal(result.status, actor.id === administrator.id ? 200 : 403);
      assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: created.id } })).isActive, actor.id === administrator.id);
    }
    assert.equal((await post("/auth/login", { email: input.email, password: input.password })).status, 200);
    assert.equal((await (await student("/auth/me")).json()).data.viewRole, "Student");
    // Re-registering an approved address must neither deactivate it nor reset its password.
    const currentToken = (await (await student("/auth/csrf")).json()).data.csrfToken as string;
    assert.deepEqual(await (await post("/auth/register", input, currentToken)).json(), receipt);
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: created.id } })).isActive, true);
    assert.equal(await prisma.notification.count(), 2);
    const rejectedDomain = "invalid.example";
    const denied = browser();
    const deniedToken = (await (await denied("/auth/csrf")).json()).data.csrfToken as string;
    assert.equal((await denied("/auth/login", { method: "POST", headers: { "X-CSRF-Token": deniedToken }, body: JSON.stringify({ email: `admin@${rejectedDomain}`, password: "Staff-password-test-2026" }) })).status, 401);

    // A real database write failure must roll back account creation with its notifications.
    const faultConnection = new Client({ connectionString: databaseUrl.toString() });
    await faultConnection.connect();
    try {
      await faultConnection.query("CREATE FUNCTION reject_registration_notice() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'Synthetic notification write failure'; END $$");
      await faultConnection.query("CREATE TRIGGER reject_registration_notice BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION reject_registration_notice()");
      await assert.rejects(registerStudentAccount({ ...input, email: "c999999@ugrad.iiuc.ac.bd" }));
      assert.equal(await prisma.user.count({ where: { email: "c999999@ugrad.iiuc.ac.bd" } }), 0);
      assert.equal(await prisma.notification.count(), 2);
    } finally {
      await faultConnection.query("DROP TRIGGER IF EXISTS reject_registration_notice ON notifications");
      await faultConnection.query("DROP FUNCTION IF EXISTS reject_registration_notice()");
      await faultConnection.end();
    }
    // A deployment without an active Admin can still retain registrations awaiting later review.
    await prisma.user.updateMany({ where: { systemRole: "admin" }, data: { isActive: false } });
    await registerStudentAccount({ ...input, email: "c000001@ugrad.iiuc.ac.bd" });
    assert.equal((await prisma.user.findUniqueOrThrow({ where: { email: "c000001@ugrad.iiuc.ac.bd" } })).isActive, false);
    assert.equal(await prisma.notification.count(), 2);
  } finally {
    await closeApplication();
    await adminConnection.query(`DROP DATABASE IF EXISTS "${databaseName}" WITH (FORCE)`);
    await adminConnection.end();
  }
});
