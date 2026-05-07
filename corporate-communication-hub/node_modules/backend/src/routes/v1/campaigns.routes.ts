import { Router } from "express";
import { getCampaigns, patchCampaign, postCampaign } from "../../controllers/campaigns.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const campaignsRouter = Router();

campaignsRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.campaigns.view),
  getCampaigns,
);
campaignsRouter.post(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.campaigns.manage),
  verifyCsrf,
  postCampaign,
);
campaignsRouter.patch(
  "/:id",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.campaigns.manage),
  verifyCsrf,
  patchCampaign,
);
