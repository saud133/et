import type { Request, Response } from "express";
import { CampaignStatus } from "@prisma/client";
import { z } from "zod";
import { createCampaign, listCampaigns, updateCampaign } from "../services/campaigns.service.js";
import { singleParam } from "../utils/routeParams.js";

const listSchema = z.object({
  status: z.nativeEnum(CampaignStatus).optional(),
  skip: z.coerce.number().optional(),
  take: z.coerce.number().optional(),
});

const createSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  eventKind: z.string().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
  targetAudience: z.record(z.unknown()).optional(),
  messageDraft: z.string().optional(),
  status: z.nativeEnum(CampaignStatus).optional(),
});

const patchSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().nullable().optional(),
    status: z.nativeEnum(CampaignStatus).optional(),
    performanceStats: z.record(z.unknown()).optional(),
    archived: z.boolean().optional(),
  })
  .strict();

export async function getCampaigns(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const query = listSchema.parse(req.query);
  const data = await listCampaigns(orgId, query);
  res.json(data);
}

export async function postCampaign(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = createSchema.parse(req.body);
  const created = await createCampaign(orgId, {
    ...body,
    startDate: new Date(body.startDate),
    endDate: new Date(body.endDate),
  });
  res.status(201).json(created);
}

export async function patchCampaign(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = patchSchema.parse(req.body);
  const updated = await updateCampaign(orgId, singleParam(req, "id"), {
    name: body.name,
    description: body.description,
    status: body.status,
    performanceStats: body.performanceStats,
    archivedAt: body.archived === true ? new Date() : body.archived === false ? null : undefined,
  });
  res.json(updated);
}
