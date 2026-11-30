import { Router } from "express";
import { z } from "zod";
import { notificationReadResponseSchema, notificationUnreadCountResponseSchema, notificationsResponseSchema } from "@cmp3/shared";
import { requireAuthenticated } from "../middleware/auth.js";
import { requireCsrfToken } from "../middleware/csrf.js";
import { AppError } from "../middleware/errors.js";
import { getUnreadNotificationCount, listNotifications, markAllNotificationsRead, markNotificationRead } from "../services/notifications.js";

export const notificationsRouter = Router();
notificationsRouter.use(requireAuthenticated);

notificationsRouter.get("/", async (request, response) => {
  const data = notificationsResponseSchema.parse(await listNotifications(request.user!.id));
  response.json({ data });
});

notificationsRouter.get("/unread-count", async (request, response) => {
  const data = notificationUnreadCountResponseSchema.parse(await getUnreadNotificationCount(request.user!.id));
  response.json({ data });
});

notificationsRouter.patch("/:id/read", requireCsrfToken, async (request, response) => {
  const params = z.object({ id: z.string().uuid() }).strict().safeParse(request.params);
  if (!params.success) throw new AppError(400, "INVALID_NOTIFICATION", "Invalid notification");
  const data = notificationReadResponseSchema.parse(await markNotificationRead(request.user!.id, params.data.id));
  response.json({ data });
});

notificationsRouter.post("/read-all", requireCsrfToken, async (request, response) => {
  const data = notificationReadResponseSchema.parse(await markAllNotificationsRead(request.user!.id));
  response.json({ data });
});
