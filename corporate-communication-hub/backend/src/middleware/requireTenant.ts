import type { Request, Response, NextFunction } from "express";
import { HttpError } from "../utils/HttpError.js";

export function requireTenant(req: Request, _res: Response, next: NextFunction) {
  if (!req.session.organizationId) {
    next(new HttpError(400, "يجب اختيار المؤسسة"));
    return;
  }
  next();
}
