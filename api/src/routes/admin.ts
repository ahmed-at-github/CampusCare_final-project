import { Router } from "express";
import { z } from "zod";
import { adminComponentRequestSchema, adminHandoverRequestSchema, adminMemberRequestSchema, adminRuleRequestSchema, adminTargetRequestSchema, adminUserRequestSchema, publicDashboardSettingSchema } from "@cmp3/shared";
import { requireAuthenticated, requireSystemRole } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import * as admin from "../services/admin.js";
import { getPublicDashboardSetting, updatePublicDashboardSetting } from "../services/publicDashboardSettings.js";

export const adminRouter = Router();
adminRouter.use(requireAuthenticated, requireSystemRole("admin"));
const uuid = z.string().uuid();

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(400, "INVALID_REQUEST", "Check the submitted fields and try again");
  return result.data;
}

adminRouter.get("/snapshot", async (request, response) => { response.json({ data: await admin.adminSnapshot(request.user!.id) }); });
adminRouter.get("/public-dashboard-setting", async (_request, response) => { response.setHeader("Cache-Control", "no-store"); response.json({ data: publicDashboardSettingSchema.parse(await getPublicDashboardSetting()) }); });
adminRouter.patch("/public-dashboard-setting", requireCsrfToken, async (request, response) => {
  const { percentage } = parse(publicDashboardSettingSchema, request.body);
  response.json({ data: publicDashboardSettingSchema.parse(await updatePublicDashboardSetting(percentage)) });
});
adminRouter.post("/components", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveComponent(request.user!.id, null, parse(adminComponentRequestSchema, request.body)) }); });
adminRouter.patch("/components/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveComponent(request.user!.id, parse(uuid, request.params.id), parse(adminComponentRequestSchema, request.body)) }); });
adminRouter.delete("/components/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.deleteComponent(request.user!.id, parse(uuid, request.params.id)) }); });
adminRouter.post("/members", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveMember(request.user!.id, null, parse(adminMemberRequestSchema, request.body)) }); });
adminRouter.patch("/members/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveMember(request.user!.id, parse(uuid, request.params.id), parse(adminMemberRequestSchema, request.body)) }); });
adminRouter.delete("/members/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.deleteMember(request.user!.id, parse(uuid, request.params.id)) }); });
adminRouter.post("/members/:id/designate-reviewer", requireCsrfToken, async (request, response) => { parse(z.object({}).strict(), request.body); response.json({ data: await admin.designateReviewer(request.user!.id, parse(uuid, request.params.id)) }); });
adminRouter.post("/members/:id/handover", requireCsrfToken, async (request, response) => { response.json({ data: await admin.handoverSeniorResolver(request.user!.id, parse(uuid, request.params.id), parse(adminHandoverRequestSchema, request.body).replacementMemberId) }); });
adminRouter.post("/rules", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveRule(request.user!.id, null, parse(adminRuleRequestSchema, request.body)) }); });
adminRouter.patch("/rules/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveRule(request.user!.id, parse(uuid, request.params.id), parse(adminRuleRequestSchema, request.body)) }); });
adminRouter.delete("/rules/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.deleteRule(request.user!.id, parse(uuid, request.params.id)) }); });
adminRouter.post("/users", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveUser(request.user!.id, null, parse(adminUserRequestSchema, request.body)) }); });
adminRouter.patch("/users/:id", requireCsrfToken, async (request, response) => { response.json({ data: await admin.saveUser(request.user!.id, parse(uuid, request.params.id), parse(adminUserRequestSchema, request.body)) }); });
adminRouter.post("/complaints/:trackingId/reassign-owner", requireCsrfToken, async (request, response) => { response.json({ data: await admin.reassignVacantOwner(request.user!.id, parse(z.string().trim().min(1).max(40), request.params.trackingId), parse(adminTargetRequestSchema, request.body).targetId) }); });
