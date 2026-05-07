import type { Request, Response, NextFunction } from "express";
import { ZodError } from "zod";
import { HttpError } from "../utils/HttpError.js";

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }
  if (err instanceof ZodError) {
    res.status(400).json({ error: "بيانات غير صالحة", details: err.flatten() });
    return;
  }
  const message = err instanceof Error ? err.message : "خطأ غير متوقع";
  const status = message === "نوع الملف غير مسموح" ? 400 : 500;
  if (status === 500) {
    console.error(err);
  }
  res.status(status).json({ error: message });
}
