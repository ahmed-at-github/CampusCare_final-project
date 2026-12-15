import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { execFile } from "node:child_process";
import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";
import argon2 from "argon2";
import { app } from "../app.mjs";
import { prisma } from "../db/client.js";
import { sessionPool } from "../auth/session.js";
import { config } from "../config.js";
import { submitFeedback } from "./feedback.js";
import { exportFeedbackCsv, feedbackCsvCell } from "./feedbackExport.js";

const local = ["127.0.0.1", "localhost", "::1"].includes(new URL(config.DATABASE_URL).hostname);

test("beta feedback HTTP, persistence, idempotency, identity and CSV export", { skip: local ? false : "requires a disposable local database" }, async (t) => {
  const nonce = randomUUID();
  const userIds: string[] = [];
  let componentId: string | undefined;
  let layerId: string | undefined;
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const base = `http://127.0.0.1:${address.port}/api/v1`;
  const input = { submissionId: randomUUID(), category: "bug" as const, comment: 'A "quoted", বাংলা\nfeedback comment', pagePath: "/submit" };
  const password = "Disposable-feedback-test-2026";
  const actors: Array<{ id: string; email: string; role: string }> = [];

  function browser() {
    let cookie = "";
    return async (path: string, init: RequestInit = {}): Promise<Response> => {
      const response = await fetch(base + path, { ...init, headers: { "Content-Type": "application/json", ...init.headers, ...(cookie ? { Cookie: cookie } : {}) } });
      const setCookie = response.headers.getSetCookie().find((value) => value.startsWith("cmp3.sid="));
      if (setCookie) cookie = setCookie.split(";")[0]!;
      return response;
    };
  }

  try {
    const passwordHash = await argon2.hash(password);
    const layer = await prisma.layer.create({ data: { name: `Feedback ${nonce}` } });
    layerId = layer.id;
    const component = await prisma.component.create({ data: { name: `Feedback ${nonce}`, layerId, rankLevel: 1 } });
    componentId = component.id;
    for (const role of ["Student", "Assigned Resolver", "Owner", "CCM", "Admin"]) {
      const user = await prisma.user.create({ data: { name: `Feedback ${role}`, email: `feedback-${role.replaceAll(" ", "-")}-${nonce}@ugrad.iiuc.ac.bd`.toLowerCase(), passwordHash, systemRole: role === "Admin" ? "admin" : role === "CCM" ? "ccm" : "user" } });
      userIds.push(user.id);
      actors.push({ id: user.id, email: user.email, role });
      if (role === "Assigned Resolver" || role === "Owner") await prisma.componentMember.create({ data: { userId: user.id, componentId, memberRole: role === "Owner" ? "senior_resolver" : "resolver", title: role } });
    }

    await t.test("logged-out submissions are rejected", async () => {
      assert.equal((await browser()("/feedback", { method: "POST", body: JSON.stringify(input) })).status, 401);
    });

    for (const actor of actors) {
      await t.test(`${actor.role}: session-derived email, CSRF, strict payload, no read endpoint`, async () => {
        const request = browser();
        let csrf = (await (await request("/auth/csrf")).json()).data.csrfToken;
        const login = await request("/auth/login", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: JSON.stringify({ email: actor.email, password }) });
        assert.equal(login.status, 200);
        assert.equal((await login.json()).data.viewRole, actor.role);
        csrf = (await (await request("/auth/csrf")).json()).data.csrfToken;
        assert.equal((await request("/feedback", { method: "POST", body: JSON.stringify(input) })).status, 403);
        const post = (body: unknown) => request("/feedback", { method: "POST", headers: { "X-CSRF-Token": csrf }, body: JSON.stringify(body) });
        for (const extra of [{ email: "spoof@example.test" }, { userId: actors[0]!.id }, { comment: " \n " }, { comment: "x".repeat(5001) }, { pagePath: "/submit?private=secret" }, { pagePath: "/submit#secret" }, { category: "invalid" }]) assert.equal((await post({ ...input, ...extra })).status, 400);
        const response = await post(input);
        assert.equal(response.status, 201);
        const receipt = (await response.json()).data;
        assert.deepEqual(Object.keys(receipt).sort(), ["createdAt", "id"]);
        const saved = await prisma.betaFeedback.findUniqueOrThrow({ where: { id: receipt.id } });
        assert.equal(saved.email, actor.email);
        assert.equal(saved.userId, actor.id);
        assert.equal(saved.comment, input.comment);
        assert.equal(saved.pagePath, "/submit");
        const retry = await post(input);
        assert.equal((await retry.json()).data.id, receipt.id);
        assert.equal((await post({ ...input, comment: "Changed under the same key" })).status, 409);
        assert.equal((await request("/feedback")).status, 404);
        assert.equal((await request("/feedback/export")).status, 404);
      });
    }

    await t.test("concurrent retries produce one record; deactivated users cannot submit", async () => {
      const actor = actors[0]!;
      const concurrent = { ...input, submissionId: randomUUID(), comment: "Concurrent retry" };
      const receipts = await Promise.all(Array.from({ length: 8 }, () => submitFeedback(actor.id, concurrent)));
      assert.equal(new Set(receipts.map((receipt) => receipt.id)).size, 1);
      assert.equal(await prisma.betaFeedback.count({ where: { userId: actor.id, submissionId: concurrent.submissionId } }), 1);
      await prisma.user.update({ where: { id: actor.id }, data: { isActive: false } });
      await assert.rejects(submitFeedback(actor.id, { ...input, submissionId: randomUUID() }), { code: "UNAUTHENTICATED" });
      await prisma.user.update({ where: { id: actor.id }, data: { isActive: true } });
    });

    await t.test("export pages beyond 500 records, preserves text and neutralizes formulas", async () => {
      await prisma.betaFeedback.createMany({ data: Array.from({ length: 505 }, (_, index) => ({ userId: actors[0]!.id, email: actors[0]!.email, submissionId: randomUUID(), category: "other", pagePath: "/dashboard", comment: index === 0 ? " \t=HYPERLINK(\"https://example.test\")" : `Export row ${index}` })) });
      const chunks: string[] = [];
      const count = await exportFeedbackCsv(async (chunk) => { chunks.push(chunk); });
      const expected = await prisma.betaFeedback.count();
      assert.equal(count, expected);
      assert.equal(chunks.length, count + 1);
      assert.equal(chunks[0], "id,created_at,email,category,page_path,comment\r\n");
      assert.ok(chunks.join("").includes(feedbackCsvCell(input.comment)));
      assert.ok(chunks.join("").includes(feedbackCsvCell(" \t=HYPERLINK(\"https://example.test\")")));
      assert.equal(new Set(chunks.slice(1).map((chunk) => chunk.split(",")[0])).size, count);
    });

    await t.test("private CLI export has owner-only permissions and refuses to overwrite", async () => {
      const directory = await mkdtemp(join(tmpdir(), "cmp3-feedback-export-"));
      try {
        const output = join(directory, "feedback-log.csv");
        const args = [fileURLToPath(new URL("../../scripts/export-feedback.mjs", import.meta.url)), "--output", output];
        const run = promisify(execFile);
        const result = await run(process.execPath, args);
        assert.match(result.stdout, /Exported \d+ feedback records/);
        assert.equal((await stat(output)).mode & 0o777, 0o600);
        const original = await readFile(output, "utf8");
        assert.ok(original.includes(feedbackCsvCell(input.comment)));
        await assert.rejects(run(process.execPath, args));
        assert.equal(await readFile(output, "utf8"), original);
      } finally { await rm(directory, { recursive: true, force: true }); }
    });

    await t.test("storage failures expose a safe retry error without submitted text", async () => {
      // Exercise an actual storage failure on the disposable database; Prisma delegates are proxies.
      await prisma.$executeRawUnsafe('ALTER TABLE "beta_feedback" RENAME TO "beta_feedback_unavailable"');
      try {
        await assert.rejects(submitFeedback(actors[0]!.id, { ...input, submissionId: randomUUID() }), (error: unknown) => {
          assert.ok(error instanceof Error);
          assert.equal(error.message, "Feedback could not be saved. Please try again.");
          assert.equal(error.message.includes(input.comment), false);
          return true;
        });
      } finally { await prisma.$executeRawUnsafe('ALTER TABLE "beta_feedback_unavailable" RENAME TO "beta_feedback"'); }
    });

    await t.test("database constraints reject empty comments and unsafe page paths", async () => {
      for (const extra of [{ comment: "" }, { comment: "x".repeat(5001) }, { pagePath: "/?secret" }, { pagePath: "/#secret" }, { pagePath: "//host" }, { pagePath: "/bad\\path" }]) {
        await assert.rejects(prisma.betaFeedback.create({ data: { userId: actors[0]!.id, email: actors[0]!.email, submissionId: randomUUID(), category: "other", comment: "Constraint test", pagePath: "/", ...extra } }));
      }
    });
  } finally {
    await prisma.betaFeedback.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.componentMember.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (componentId) await prisma.component.delete({ where: { id: componentId } });
    if (layerId) await prisma.layer.delete({ where: { id: layerId } });
    server.closeAllConnections();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    await sessionPool.end();
    await prisma.$disconnect();
  }
});
