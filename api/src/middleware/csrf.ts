import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { AppError } from "./errors.js";

export const requireCsrfToken: RequestHandler = (request, _response, next) => {
  const expected = request.session.csrfToken;
  const supplied = request.get("x-csrf-token");

  if (!expected || !supplied) {
    next(new AppError(403, "CSRF_INVALID", "Request could not be verified"));
    return;
  }

  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  if (expectedBytes.length !== suppliedBytes.length || !timingSafeEqual(expectedBytes, suppliedBytes)) {
    next(new AppError(403, "CSRF_INVALID", "Request could not be verified"));
    return;
  }

  next();
};
