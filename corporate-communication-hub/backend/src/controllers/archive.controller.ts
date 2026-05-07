import type { Request, Response } from "express";
import { MessageCategory } from "@prisma/client";
import { z } from "zod";
import { searchArchive } from "../services/archive.service.js";

const schema = z.object({
  q: z.string().optional(),
  tag: z.string().optional(),
  category: z.nativeEnum(MessageCategory).optional(),
  kind: z.enum(["message", "campaign", "report", "brochure"]).optional(),
  skip: z.coerce.number().optional(),
  take: z.coerce.number().optional(),
});

export async function getArchive(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const query = schema.parse(req.query);
  const data = await searchArchive(orgId, query);
  res.json(data);
}
