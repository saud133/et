import { Router } from "express";
import { getArchive } from "../../controllers/archive.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const archiveRouter = Router();

archiveRouter.get(
  "/search",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.archive.search),
  getArchive,
);
