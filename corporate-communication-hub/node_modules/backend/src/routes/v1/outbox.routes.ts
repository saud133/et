import { Router } from "express";
import { getOutboxList, postOutbox, postRetry } from "../../controllers/outbox.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const outboxRouter = Router();

outboxRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.outbox.view),
  getOutboxList,
);
outboxRouter.post(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.outbox.send),
  verifyCsrf,
  postOutbox,
);
outboxRouter.post(
  "/:id/retry",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.outbox.send),
  verifyCsrf,
  postRetry,
);
