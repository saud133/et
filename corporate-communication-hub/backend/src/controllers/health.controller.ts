import type { Request, Response } from "express";
import { getHealthStatus } from "../services/health.service.js";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  const payload = await getHealthStatus();
  const httpStatus = payload.database === "ok" ? 200 : 503;
  res.status(httpStatus).json(payload);
}
