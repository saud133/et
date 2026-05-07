import type { Request, Response, NextFunction } from "express";
import Tokens from "csrf";
import { HttpError } from "../utils/HttpError.js";

const tokens = new Tokens();

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function ensureCsrfSecret(req: Request, _res: Response, next: NextFunction) {
  if (!req.session.csrfSecret) {
    req.session.csrfSecret = tokens.secretSync();
  }
  next();
}

export function issueCsrfToken(req: Request): string {
  if (!req.session.csrfSecret) {
    req.session.csrfSecret = tokens.secretSync();
  }
  return tokens.create(req.session.csrfSecret);
}

export function verifyCsrf(req: Request, _res: Response, next: NextFunction) {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }
  const secret = req.session.csrfSecret;
  const token = req.get("x-csrf-token") ?? (typeof req.body?.csrfToken === "string" ? req.body.csrfToken : undefined);
  if (!secret || !token || !tokens.verify(secret, token)) {
    next(new HttpError(403, "رمز الحماية غير صالح"));
    return;
  }
  next();
}
