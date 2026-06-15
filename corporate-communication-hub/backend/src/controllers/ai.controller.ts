import type { Request, Response } from "express";
import { getEnv } from "../config/env.js";
import { isKnownAiTask, resolveAiTask } from "../services/ai-task-map.js";
import {
  buildHeuristicResponse,
  getAiHealthStatus,
  runAiTask,
  toAiRunApiResponse,
} from "../services/ai.service.js";
import type { AiTask } from "../services/ai-prompts.js";

function readPayload(body: Record<string, unknown>): string {
  const raw = body.payload ?? body.text ?? body.content ?? body.message ?? "";
  return String(raw).trim();
}

export async function getAiHealth(_req: Request, res: Response): Promise<void> {
  const status = await getAiHealthStatus();
  res.json(status);
}

export async function postAi(req: Request, res: Response): Promise<void> {
  const env = getEnv();
  const body = (req.body ?? {}) as Record<string, unknown>;
  const payload = readPayload(body);
  const rawTask = body.task;
  const taskMapped = resolveAiTask(rawTask, { defaultOnUnknown: "campaign_copy" });

  console.info("[ai] POST /run", {
    task: taskMapped,
    rawTask: rawTask ?? null,
    textLength: payload.length,
    provider: env.AI_PROVIDER,
    model: env.OLLAMA_MODEL,
  });

  if (!payload) {
    res.status(400).json({
      success: false,
      message: "النص مطلوب — أدخل محتوى الرسالة أو الوصف.",
      output: "",
      result: "",
      provider: "fallback" as const,
    });
    return;
  }

  if (rawTask != null && String(rawTask).trim() !== "" && !isKnownAiTask(rawTask)) {
    console.warn("[ai] مهمة غير معروفة، استخدام campaign_copy:", rawTask);
  }

  const orgId = req.session.organizationId;
  const userId = req.session.userId;

  if (!userId) {
    res.status(401).json({
      success: false,
      message: "يجب تسجيل الدخول",
      output: "",
      result: "",
      provider: "fallback",
    });
    return;
  }

  if (!orgId) {
    res.status(400).json({
      success: false,
      message: "يجب اختيار المؤسسة قبل استخدام المساعد الذكي",
      output: "",
      result: "",
      provider: "fallback",
    });
    return;
  }

  try {
    const result = await runAiTask({
      organizationId: orgId,
      userId,
      task: taskMapped as AiTask,
      payload,
    });
    res.status(200).json(toAiRunApiResponse(result));
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "خطأ غير متوقع";
    console.error("[ai] خطأ غير متوقع في controller:", errMsg, e);
    const fallbackText = buildHeuristicResponse(taskMapped as AiTask, payload, true);
    res.status(200).json({
      success: false,
      message: "تعذر تنفيذ المهمة",
      output: fallbackText,
      result: fallbackText,
      provider: "fallback" as const,
    });
  }
}
