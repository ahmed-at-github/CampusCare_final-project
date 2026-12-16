import assert from "node:assert/strict";
import test from "node:test";
import { config } from "../config.js";
import { requestRoutingPrediction } from "./routingModel.js";

test("routing model sends only text and validates category suggestions", async (context) => {
  const oldUrl = config.ROUTING_MODEL_API_URL;
  const oldToken = config.ROUTING_MODEL_API_TOKEN;
  config.ROUTING_MODEL_API_URL = "http://127.0.0.1:8787/";
  config.ROUTING_MODEL_API_TOKEN = "a-local-test-token";
  context.after(() => { config.ROUTING_MODEL_API_URL = oldUrl; config.ROUTING_MODEL_API_TOKEN = oldToken; });
  const text = "The examination schedule changed without notice.";
  const calls: Array<{ url: string; headers: Headers; body: string }> = [];
  context.mock.method(globalThis, "fetch", async (url: RequestInfo | URL, init?: RequestInit) => {
    calls.push({ url: String(url), headers: new Headers(init?.headers), body: String(init?.body) });
    return new Response(JSON.stringify({ is_grievance: true, categories: ["Academic", "Administration"], grievance_score: 0.71, ranked_categories: [{ label: "Academic", score: 0.81 }, { label: "Administration", score: 0.63 }, { label: "Financial", score: 0.12 }] }), { status: 200 });
  });
  assert.deepEqual(await requestRoutingPrediction(text), { available: true, isGrievance: true, grievanceScore: 0.71, categories: ["Academic", "Administration"], rankedCategories: [{ label: "Academic", score: 0.81 }, { label: "Administration", score: 0.63 }, { label: "Financial", score: 0.12 }] });
  assert.equal(calls[0]?.url, "http://127.0.0.1:8787/predict");
  assert.deepEqual(JSON.parse(calls[0]?.body ?? "{}"), { text });
  assert.equal(calls[0]?.headers.get("authorization"), "Bearer a-local-test-token");
});

test("routing model gives no categories for a negative result and fails closed on malformed output", async (context) => {
  const oldUrl = config.ROUTING_MODEL_API_URL;
  config.ROUTING_MODEL_API_URL = "http://127.0.0.1:8787/";
  context.after(() => { config.ROUTING_MODEL_API_URL = oldUrl; });
  let payload: unknown = { is_grievance: false, grievance_score: 0.18, categories: [], ranked_categories: [] };
  context.mock.method(globalThis, "fetch", async () => new Response(JSON.stringify(payload), { status: 200 }));
  assert.deepEqual(await requestRoutingPrediction("A text"), { available: true, isGrievance: false, grievanceScore: 0.18, categories: [], rankedCategories: [] });
  payload = { is_grievance: false, grievance_score: 0.18, categories: ["Academic"], ranked_categories: [] };
  assert.equal((await requestRoutingPrediction("A text")).available, false);
  payload = { is_grievance: false, grievance_score: 0.18, categories: [], ranked_categories: [{ label: "Academic", score: 0.8 }] };
  assert.equal((await requestRoutingPrediction("A text")).available, false);
  payload = { is_grievance: true, grievance_score: 0.68, categories: ["Unknown office"], ranked_categories: [] };
  assert.equal((await requestRoutingPrediction("A text")).available, false);
  payload = { is_grievance: true, grievance_score: 1.4, categories: [], ranked_categories: [] };
  assert.equal((await requestRoutingPrediction("A text")).available, false);
});

test("routing model rejects oversized and failed provider responses", async (context) => {
  const oldUrl = config.ROUTING_MODEL_API_URL;
  config.ROUTING_MODEL_API_URL = "http://127.0.0.1:8787/";
  context.after(() => { config.ROUTING_MODEL_API_URL = oldUrl; });
  let response = new Response("Unavailable", { status: 503 });
  context.mock.method(globalThis, "fetch", async () => response);
  assert.equal((await requestRoutingPrediction("A text")).available, false);
  response = new Response("x".repeat(33_000), { status: 200 });
  assert.equal((await requestRoutingPrediction("A text")).available, false);
});
