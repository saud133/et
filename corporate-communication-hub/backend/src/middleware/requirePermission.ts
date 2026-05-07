import type { Request, Response, NextFunction } from "express";
import type { RoleCode } from "@prisma/client";
import { getEffectivePermissions, hasPermission } from "../services/permission.service.js";
import { HttpError } from "../utils/HttpError.js";

declare global {
  namespace Express {
    interface Request {
      permissions?: Set<string>;
    }
  }
}

export async function loadPermissions(req: Request, _res: Response, next: NextFunction) {
  try {
    const userId = req.session.userId;
    const orgId = req.session.organizationId;
    const role = req.session.role as RoleCode | undefined;
    if (!userId || !orgId || !role) {
      req.permissions = new Set();
      next();
      return;
    }
    req.permissions = await getEffectivePermissions(userId, orgId, role);
    next();
  } catch (e) {
    next(e);
  }
}

export function requirePermissionKey(key: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const granted = req.permissions ?? new Set<string>();
    if (!hasPermission(granted, key)) {
      next(new HttpError(403, "ليس لديك صلاحية لتنفيذ هذا الإجراء"));
      return;
    }
    next();
  };
}
