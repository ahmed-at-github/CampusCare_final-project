import assert from "node:assert/strict";
import test from "node:test";
import { createAiService } from "./ai.js";

const body = "The examination schedule was changed without notice and several students could not attend their assigned papers.";

test("AI assistance sends only the complaint body and writing feature to the Gemini boundary", async () => {
  let captured: Record<string, unknown> | undefined;
  const service = createAiService({
    generate: async (input) => {
      captured = input;
      return { text: JSON.stringify({ suggestion: "The exam schedule changed without notice, preventing several students from attending their assigned papers.", items: [] }), model: "test-model", totalTokenCount: 42 };
    },
    recordEvent: async () => undefined,
    log: () => undefined,
  });

  const result = await service.assist("user-id-is-only-for-limits", body, "rewrite");

  assert.deepEqual(Object.keys(captured ?? {}).sort(), ["complaintBody", "signal", "systemInstruction"]);
  assert.equal(captured?.complaintBody, body);
  assert.equal(result.available, true);
  assert.match(result.suggestion ?? "", /exam schedule changed/);
});

test("provider and malformed-output failures leave complaint content unchanged and return unavailable", async () => {
  const service = createAiService({ generate: async () => { throw new Error("provider failure"); }, recordEvent: async () => undefined, log: () => undefined });
  assert.deepEqual(await service.assist("student", body, "missing_info"), {
    available: false,
    feature: "missing_info",
    suggestion: null,
    items: [],
  });

  const malformed = createAiService({ generate: async () => ({ text: "not json", model: "test-model", totalTokenCount: null }), recordEvent: async () => undefined, log: () => undefined });
  assert.equal((await malformed.assist("student", body, "rewrite")).available, false);
});

test("suggestion action analytics contain only the feature and action", async () => {
  const events: Array<{ name: string; properties: Record<string, unknown> }> = [];
  const service = createAiService({ generate: async () => ({ text: "{}", model: "test-model", totalTokenCount: null }), recordEvent: async (name, properties) => { events.push({ name, properties }); }, log: () => undefined });
  await service.recordSuggestionAction("rewrite", "edited");
  assert.deepEqual(events, [{ name: "ai_suggestion_resolved", properties: { feature: "rewrite", action: "edited" } }]);
});

test("provider errors log HTTP status without provider messages or complaint text", async () => {
  const logs: Record<string, unknown>[] = [];
  const service = createAiService({
    generate: async (_input, onAttempt) => {
      for (let attemptCount = 1; attemptCount <= 3; attemptCount += 1) onAttempt?.({ model: "test-model", attemptCount });
      throw Object.assign(new Error(`Sensitive provider detail: ${body}`), { status: 503 });
    },
    recordEvent: async () => undefined,
    log: (metadata) => logs.push(metadata),
  });
  assert.equal((await service.assist("student", body, "rewrite")).available, false);
  assert.equal(logs[0]?.error_code, "provider_error");
  assert.equal(logs[0]?.provider_status, 503);
  assert.equal(logs[0]?.model, "test-model");
  assert.equal(logs[0]?.attempt_count, 3);
  assert.deepEqual(Object.keys(logs[0] ?? {}).sort(), ["attempt_count", "error_code", "feature", "latency_ms", "model", "outcome", "provider_status"]);
  assert.equal(JSON.stringify(logs).includes(body), false);
});

test("AI requests stay active past 12 seconds and abort at 30 seconds", async (context) => {
  context.mock.timers.enable({ apis: ["setTimeout"] });
  const logs: Record<string, unknown>[] = [];
  let signal: AbortSignal | undefined;
  const service = createAiService({
    generate: async (input, onAttempt) => {
      onAttempt?.({ model: "test-model", attemptCount: 2 });
      signal = input.signal;
      return new Promise((_, reject) => input.signal.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")), { once: true }));
    },
    recordEvent: async () => undefined,
    log: (metadata) => logs.push(metadata),
  });
  const pending = service.assist("student", body, "rewrite");
  context.mock.timers.tick(12_000);
  assert.equal(signal?.aborted, false);
  context.mock.timers.tick(18_000);
  assert.equal((await pending).available, false);
  assert.equal(signal?.aborted, true);
  assert.equal(logs[0]?.error_code, "timeout");
  assert.equal(logs[0]?.provider_status, undefined);
  assert.equal(logs[0]?.model, "test-model");
  assert.equal(logs[0]?.attempt_count, 2);
});

test("a successful retry records its model and attempt count without logging output", async () => {
  const logs: Record<string, unknown>[] = [];
  const service = createAiService({
    generate: async (_input, onAttempt) => {
      onAttempt?.({ model: "test-model", attemptCount: 1 });
      onAttempt?.({ model: "test-model", attemptCount: 2 });
      return { text: JSON.stringify({ suggestion: body, items: [] }), model: "test-model", totalTokenCount: 42 };
    },
    recordEvent: async () => undefined,
    log: (metadata) => logs.push(metadata),
  });
  assert.equal((await service.assist("student", body, "rewrite")).available, true);
  assert.equal(logs[0]?.outcome, "success");
  assert.equal(logs[0]?.model, "test-model");
  assert.equal(logs[0]?.attempt_count, 2);
  assert.equal(JSON.stringify(logs).includes(body), false);
});
