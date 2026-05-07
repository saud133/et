import type { Request, Response } from "express";
import { z } from "zod";
import { runAiTask } from "../services/ai.service.js";

const schema = z.object({
  task: z.enum([
    "summarize_message",
    "suggest_reply",
    "draft_email",
    "campaign_copy",
    "event_ideas",
    "classify_message",
    "extract_contacts",
  ]),
  payload: z.string().min(1),
});

export async function postAi(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = schema.parse(req.body);
  const result = await runAiTask({
    organizationId: orgId,
    userId: req.session.userId!,
    task: body.task,
    payload: body.payload,
  });
  res.json(result);
}
