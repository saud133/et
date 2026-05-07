import type { Request, Response } from "express";
import { listUnread, markRead } from "../services/notifications.service.js";
import { singleParam } from "../utils/routeParams.js";

export async function getNotifications(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const rows = await listUnread(req.session.userId!, orgId);
  res.json(rows);
}

export async function postMarkRead(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  await markRead(req.session.userId!, orgId, singleParam(req, "id"));
  res.json({ ok: true });
}
