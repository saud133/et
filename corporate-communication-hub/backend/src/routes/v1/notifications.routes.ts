import { Router } from "express";
import { getNotifications, postMarkRead } from "../../controllers/notifications.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";

export const notificationsRouter = Router();

notificationsRouter.get("/", requireAuth, requireTenant, getNotifications);
notificationsRouter.post("/:id/read", requireAuth, requireTenant, verifyCsrf, postMarkRead);
