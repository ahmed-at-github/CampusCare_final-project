import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import { publicRouter } from "./public.js";
import { errorHandler } from "../middleware/errors.js";

test("public complaint reads reject requests without a login session", async () => {
  const app = express();
  app.use((request, _response, next) => {
    (request as unknown as { isAuthenticated: () => boolean }).isAuthenticated = () => false;
    next();
  });
  app.use("/api/public", publicRouter);
  app.use(errorHandler);

  const server = app.listen(0);
  try {
    await new Promise<void>((resolve) => server.once("listening", resolve));
    const address = server.address();
    assert.ok(address && typeof address !== "string");
    const response = await fetch(`http://127.0.0.1:${address.port}/api/public/complaints`);
    assert.equal(response.status, 401);
    assert.equal((await response.json() as { error?: { code?: string } }).error?.code, "UNAUTHENTICATED");
  } finally {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});
