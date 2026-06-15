import { Router } from "express";
import { getAiHealth, postAi } from "../../controllers/ai.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const aiRouter = Router();

aiRouter.get("/health", getAiHealth);

aiRouter.post(
  "/run",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.ai.use),
  verifyCsrf,
  postAi,
);
