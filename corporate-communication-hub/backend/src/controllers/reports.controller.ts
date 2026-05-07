import type { Request, Response } from "express";
import { ReportPeriod } from "@prisma/client";
import { z } from "zod";
import { generateReport, listReports } from "../services/reports.service.js";

const genSchema = z.object({
  period: z.nativeEnum(ReportPeriod),
  title: z.string().min(3),
});

export async function getReports(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const rows = await listReports(orgId);
  res.json(rows);
}

export async function postGenerate(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = genSchema.parse(req.body);
  const report = await generateReport(orgId, body.period, body.title);
  res.status(201).json(report);
}
