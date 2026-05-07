import type { Request, Response } from "express";
import { getDashboardSummary } from "../services/dashboard.service.js";
import { HttpError } from "../utils/HttpError.js";

export async function getDashboard(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId;
  if (!orgId) throw new HttpError(400, "يجب اختيار المؤسسة");
  const data = await getDashboardSummary(orgId);
  res.json(data);
}
