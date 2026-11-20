import type { ErrorRequestHandler } from "express";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const errorHandler: ErrorRequestHandler = (error: unknown, request, response, _next) => {
  if (error instanceof AppError) {
    response.status(error.status).json({ error: { code: error.code, message: error.message, requestId: request.requestId } });
    return;
  }

  const exception = error instanceof Error
    ? { name: error.name, message: error.message, stack: error.stack }
    : { name: "UnknownError", message: String(error) };
  console.error(JSON.stringify({
    level: "error",
    event: "unhandled_request_error",
    requestId: request.requestId,
    exception,
  }));

  response.status(500).json({ error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred", requestId: request.requestId } });
};
