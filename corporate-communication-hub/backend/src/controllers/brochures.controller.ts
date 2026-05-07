import type { Request, Response } from "express";
import { BrochureTemplate } from "@prisma/client";
import { z } from "zod";
import { archiveBrochure, createBrochure, listBrochures } from "../services/brochures.service.js";
import { singleParam } from "../utils/routeParams.js";

const createSchema = z.object({
  templateKind: z.nativeEnum(BrochureTemplate),
  title: z.string().min(2),
  description: z.string().optional(),
  logoUrl: z.string().url().optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

export async function getBrochures(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const rows = await listBrochures(orgId);
  res.json(rows);
}

export async function postBrochure(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = createSchema.parse(req.body);
  const created = await createBrochure(orgId, body);
  res.status(201).json(created);
}

export async function postArchiveBrochure(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const archived = req.query.archived !== "false";
  const updated = await archiveBrochure(orgId, singleParam(req, "id"), archived);
  res.json(updated);
}
