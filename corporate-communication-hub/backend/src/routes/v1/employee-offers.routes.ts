import { Router } from "express";
import {
  deleteEmployeeOfferSourceHandler,
  getEmployeeOffer,
  getEmployeeOfferReports,
  getEmployeeOfferSourceById,
  getEmployeeOfferSources,
  getEmployeeOffers,
  getEmployeeOffersScanResults,
  patchEmployeeOffer,
  patchEmployeeOfferSource,
  postEmployeeOffer,
  postEmployeeOfferContactLog,
  postEmployeeOfferSource,
  postEmployeeOffersWebScanRun,
  postGenerateReport,
  postManualScan,
  postSaveExtractedOffers,
} from "../../controllers/employee-offers.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

export const employeeOffersRouter = Router();

employeeOffersRouter.get(
  "/reports",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOfferReports,
);

employeeOffersRouter.post(
  "/reports/generate",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postGenerateReport,
);

employeeOffersRouter.get(
  "/sources",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOfferSources,
);

employeeOffersRouter.post(
  "/sources",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postEmployeeOfferSource,
);

employeeOffersRouter.get(
  "/sources/:sourceId",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOfferSourceById,
);

employeeOffersRouter.patch(
  "/sources/:sourceId",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  patchEmployeeOfferSource,
);

employeeOffersRouter.delete(
  "/sources/:sourceId",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  deleteEmployeeOfferSourceHandler,
);

employeeOffersRouter.post(
  "/scan/run",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postEmployeeOffersWebScanRun,
);

employeeOffersRouter.get(
  "/scan/results",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOffersScanResults,
);

employeeOffersRouter.post(
  "/scan/manual",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postManualScan,
);

employeeOffersRouter.post(
  "/scan/save",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postSaveExtractedOffers,
);

employeeOffersRouter.get(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOffers,
);

employeeOffersRouter.post(
  "/",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postEmployeeOffer,
);

employeeOffersRouter.get(
  "/:id",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.view),
  getEmployeeOffer,
);

employeeOffersRouter.patch(
  "/:id",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  patchEmployeeOffer,
);

employeeOffersRouter.post(
  "/:id/contact-logs",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.employeeOffers.manage),
  verifyCsrf,
  postEmployeeOfferContactLog,
);
