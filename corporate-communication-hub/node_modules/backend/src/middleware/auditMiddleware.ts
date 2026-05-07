import type { Request, Response, NextFunction } from "express";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

export function auditMiddleware(req: Request, res: Response, next: NextFunction) {
  const start = Date.now();
  res.on("finish", () => {
    void (async () => {
      try {
        const durationMs = Date.now() - start;
        if (durationMs > 60000) return;
        const isMutation = !["GET", "HEAD", "OPTIONS"].includes(req.method);
        const isFailure = res.statusCode >= 400;
        if (!isMutation && !isFailure) return;
        await prisma.auditLog.create({
          data: {
            organizationId: req.session.organizationId ?? undefined,
            userId: req.session.userId ?? undefined,
            ip: req.ip,
            userAgent: req.get("user-agent") ?? undefined,
            method: req.method,
            path: req.originalUrl.split("?")[0]?.slice(0, 500) ?? "",
            statusCode: res.statusCode,
            message: res.statusCode >= 400 ? `HTTP ${res.statusCode}` : undefined,
          },
        });
      } catch {
        // تجاهل فشل التسجيل لتجنب كسر الطلبات
      }
    })();
  });
  next();
}
