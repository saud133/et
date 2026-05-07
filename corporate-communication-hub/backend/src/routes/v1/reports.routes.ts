import { Router } from "express";
import { getReports, postGenerate } from "../../controllers/reports.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const reportsRouter = Router();

reportsRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.reports.view),
  getReports,
);
reportsRouter.post(
  "/generate",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.reports.generate),
  verifyCsrf,
  postGenerate,
);
