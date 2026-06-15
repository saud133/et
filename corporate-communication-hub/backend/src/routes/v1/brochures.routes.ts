import { Router } from "express";
import {
  getBrochures,
  postArchiveBrochure,
  postBrochure,
  postGenerateBrochure,
} from "../../controllers/brochures.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const brochuresRouter = Router();

brochuresRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.brochures.view),
  getBrochures,
);
brochuresRouter.post(
  "/generate",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.brochures.manage),
  verifyCsrf,
  postGenerateBrochure,
);
brochuresRouter.post(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.brochures.manage),
  verifyCsrf,
  postBrochure,
);
brochuresRouter.post(
  "/:id/archive",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.brochures.manage),
  verifyCsrf,
  postArchiveBrochure,
);
