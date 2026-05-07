import { Router } from "express";
import {
  getInboxList,
  getInboxOne,
  patchInboxMessage,
  postArchive,
  postAttachment,
  postComment,
  postInboxMessage,
} from "../../controllers/inbox.controller.js";
import { requireAuth } from "../../middleware/requireAuth.js";
import { requireTenant } from "../../middleware/requireTenant.js";
import { loadPermissions, requirePermissionKey } from "../../middleware/requirePermission.js";
import { verifyCsrf } from "../../middleware/csrfMiddleware.js";
import { createUploadMiddleware } from "../../middleware/uploadMiddleware.js";
import { PERMISSIONS } from "../../constants/permissions.js";

const upload = createUploadMiddleware("messages");

export const inboxRouter = Router();

inboxRouter.get(
  "/messages",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.view),
  getInboxList,
);
inboxRouter.post(
  "/messages",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.manage),
  verifyCsrf,
  postInboxMessage,
);
inboxRouter.get(
  "/messages/:id",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.view),
  getInboxOne,
);
inboxRouter.patch(
  "/messages/:id",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.manage),
  verifyCsrf,
  patchInboxMessage,
);
inboxRouter.post(
  "/messages/:id/archive",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.archive),
  verifyCsrf,
  postArchive,
);
inboxRouter.post(
  "/messages/:id/comments",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.comment),
  verifyCsrf,
  postComment,
);
inboxRouter.post(
  "/messages/:id/attachments",
  requireAuth,
  requireTenant,
  loadPermissions,
  requirePermissionKey(PERMISSIONS.inbox.manage),
  verifyCsrf,
  upload.single("file"),
  postAttachment,
);
