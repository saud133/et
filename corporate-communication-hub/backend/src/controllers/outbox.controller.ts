import type { Request, Response } from "express";
import { ChannelType, DeliveryStatus } from "@prisma/client";
import { z } from "zod";
import { createOutbound, listOutbound, retryOutbound } from "../services/outbox.service.js";
import { recordActivity } from "../services/activity.service.js";
import { singleParam } from "../utils/routeParams.js";

const listSchema = z.object({
  deliveryStatus: z.nativeEnum(DeliveryStatus).optional(),
  skip: z.coerce.number().optional(),
  take: z.coerce.number().optional(),
});

const createSchema = z.object({
  channel: z.nativeEnum(ChannelType),
  subject: z.string().optional(),
  body: z.string().min(1),
  recipients: z.array(z.union([z.string().email(), z.object({ email: z.string().email() })])),
  scheduledAt: z.string().datetime().optional().nullable(),
  queueSend: z.boolean().optional(),
});

export async function getOutboxList(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const query = listSchema.parse(req.query);
  const data = await listOutbound(orgId, query);
  res.json(data);
}

export async function postOutbox(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = createSchema.parse(req.body);
  const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
  const created = await createOutbound({
    organizationId: orgId,
    userId: req.session.userId!,
    channel: body.channel,
    subject: body.subject,
    body: body.body,
    recipients: body.recipients,
    scheduledAt,
    queueSend: body.queueSend,
  });
  await recordActivity({
    organizationId: orgId,
    userId: req.session.userId,
    action: "outbound.create",
    entityType: "OutboundMessage",
    entityId: created.id,
  });
  res.status(201).json(created);
}

export async function postRetry(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const updated = await retryOutbound(orgId, singleParam(req, "id"));
  res.json(updated);
}
