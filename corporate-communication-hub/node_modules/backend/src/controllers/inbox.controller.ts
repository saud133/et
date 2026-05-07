import type { Request, Response } from "express";
import { MessageCategory, MessageStatus } from "@prisma/client";
import { z } from "zod";
import {
  addComment,
  archiveMessage,
  attachFile,
  createMessage,
  getMessage,
  listMessages,
  updateMessage,
} from "../services/inbox.service.js";
import { recordActivity } from "../services/activity.service.js";
import { singleParam } from "../utils/routeParams.js";

const listSchema = z.object({
  search: z.string().optional(),
  status: z.nativeEnum(MessageStatus).optional(),
  category: z.nativeEnum(MessageCategory).optional(),
  archived: z.coerce.boolean().optional(),
  skip: z.coerce.number().optional(),
  take: z.coerce.number().optional(),
});

const createSchema = z.object({
  subject: z.string().min(2),
  body: z.string().min(1),
  senderName: z.string().optional(),
  senderEmail: z.string().email().optional(),
  senderPhone: z.string().optional(),
  category: z.nativeEnum(MessageCategory).optional(),
  priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
  autoClassify: z.boolean().optional(),
});

export async function getInboxList(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const query = listSchema.parse(req.query);
  const data = await listMessages(orgId, query);
  res.json(data);
}

export async function postInboxMessage(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = createSchema.parse(req.body);
  const created = await createMessage(orgId, body);
  await recordActivity({
    organizationId: orgId,
    userId: req.session.userId,
    action: "message.create",
    entityType: "Message",
    entityId: created.id,
  });
  res.status(201).json(created);
}

export async function getInboxOne(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const msg = await getMessage(orgId, singleParam(req, "id"));
  res.json(msg);
}

const patchSchema = z
  .object({
    status: z.nativeEnum(MessageStatus).optional(),
    priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).optional(),
    assignedToUserId: z.string().nullable().optional(),
    subject: z.string().optional(),
    body: z.string().optional(),
  })
  .strict();

export async function patchInboxMessage(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = patchSchema.parse(req.body);
  const updated = await updateMessage(orgId, singleParam(req, "id"), body);
  res.json(updated);
}

export async function postArchive(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const archived = req.query.archived !== "false";
  const updated = await archiveMessage(orgId, singleParam(req, "id"), archived);
  res.json(updated);
}

const commentSchema = z.object({ body: z.string().min(1) });

export async function postComment(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = commentSchema.parse(req.body);
  const comment = await addComment(orgId, singleParam(req, "id"), req.session.userId!, body.body);
  res.status(201).json(comment);
}

export async function postAttachment(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const file = req.file;
  if (!file) {
    res.status(400).json({ error: "لم يتم رفع ملف" });
    return;
  }
  const attachment = await attachFile(orgId, singleParam(req, "id"), {
    fileName: file.originalname,
    mimeType: file.mimetype,
    sizeBytes: file.size,
    storagePath: file.path,
  });
  res.status(201).json(attachment);
}
