import { Router } from "express";
import {
  publicComplaintsResponseSchema,
  publicComplaintQuerySchema,
} from "@cmp3/shared";
import { requireAuthenticated } from "../middleware/auth.js";
import { AppError } from "../middleware/errors.js";
import { listPublicComplaints } from "../services/publicComplaints.js";

export const publicRouter = Router();
publicRouter.use(requireAuthenticated);

publicRouter.get("/complaints", async (request, response) => {
  const query = publicComplaintQuerySchema.safeParse(request.query);
  if (!query.success)
    throw new AppError(
      400,
      "INVALID_PUBLIC_FILTERS",
      "Public complaint filters are invalid",
    );
  const data = publicComplaintsResponseSchema.parse(
    await listPublicComplaints(request.user!, query.data),
  );
  response.setHeader("Cache-Control", "no-store");
  response.json({ data });
});
