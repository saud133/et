import type { Request, Response, NextFunction } from "express";
import { HttpError } from "../utils/HttpError.js";

export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.session.userId) {
    next(new HttpError(401, "يجب تسجيل الدخول"));
    return;
  }
  next();
}
