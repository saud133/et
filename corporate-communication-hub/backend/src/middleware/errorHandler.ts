import type { Request, Response, NextFunction } from "express";
import { Prisma } from "@prisma/client";
import { ZodError } from "zod";
import { HttpError } from "../utils/HttpError.js";

function databaseErrorMessage(err: unknown): string | null {
  if (err instanceof Prisma.PrismaClientInitializationError) {
    return "قاعدة البيانات غير متاحة. تأكد من تشغيل PostgreSQL وتطابق DATABASE_URL مع docker-compose ثم نفّذ migrations.";
  }
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === "P1000") {
      return "فشل مصادقة PostgreSQL — تحقق من اسم المستخدم وكلمة المرور في DATABASE_URL.";
    }
    if (err.code === "P1001" || err.code === "P1002") {
      return "تعذر الاتصال بقاعدة البيانات. تأكد من تشغيل Docker/PostgreSQL على المنفذ 5432.";
    }
  }
  return null;
}

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, code: err.code });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({ error: "بيانات غير صالحة", details: err.flatten() });
    return;
  }

  const dbMessage = databaseErrorMessage(err);
  if (dbMessage) {
    console.error(err);
    res.status(503).json({ error: dbMessage });
    return;
  }

  const message = err instanceof Error ? err.message : "خطأ غير متوقع";
  const status = message === "نوع الملف غير مسموح" ? 400 : 500;
  if (status === 500) {
    console.error(err);
  }
  res.status(status).json({ error: message });
}
