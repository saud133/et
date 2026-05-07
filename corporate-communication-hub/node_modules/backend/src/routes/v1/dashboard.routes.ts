import { Router } from "express";
import { getDashboard } from "../../controllers/dashboard.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.dashboard.view),
  getDashboard,
);
