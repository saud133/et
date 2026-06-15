import type { AiTask } from "./ai-prompts.js";

/** أسماء المهام المدعومة في API والواجهة. */
const CANONICAL_TASKS: AiTask[] = [
  "summarize_message",
  "suggest_reply",
  "draft_email",
  "campaign_copy",
  "event_ideas",
  "classify_message",
  "extract_contacts",
  "extract_tasks",
];

const ALIASES: Record<string, AiTask> = {
  summarize_message: "summarize_message",
  summarize: "summarize_message",
  summary: "summarize_message",
  "تلخيص رسالة": "summarize_message",
  "تلخيص": "summarize_message",

  suggest_reply: "suggest_reply",
  reply: "suggest_reply",
  respond: "suggest_reply",
  "اقتراح رد": "suggest_reply",
  "صياغة رد": "suggest_reply",

  draft_email: "draft_email",
  email: "draft_email",
  mail: "draft_email",
  "صياغة بريد": "draft_email",
  "بريد رسمي": "draft_email",

  campaign_copy: "campaign_copy",
  campaign: "campaign_copy",
  "نص حملة": "campaign_copy",
  حملة: "campaign_copy",

  event_ideas: "event_ideas",
  ideas_for_events: "event_ideas",
  events: "event_ideas",
  "أفكار مناسبات": "event_ideas",
  مناسبات: "event_ideas",

  classify_message: "classify_message",
  classify: "classify_message",
  "تصنيف تلقائي": "classify_message",

  extract_contacts: "extract_contacts",
  contacts: "extract_contacts",
  "استخراج بيانات التواصل": "extract_contacts",

  extract_tasks: "extract_tasks",
  tasks: "extract_tasks",
  "استخراج مهام": "extract_tasks",
};

export function resolveAiTask(raw: unknown, options?: { defaultOnUnknown?: AiTask }): AiTask {
  const key = normalizeTaskKey(raw);
  if (key && ALIASES[key]) return ALIASES[key];
  if (key && (CANONICAL_TASKS as string[]).includes(key)) return key as AiTask;
  return options?.defaultOnUnknown ?? "campaign_copy";
}

export function isKnownAiTask(raw: unknown): boolean {
  const key = normalizeTaskKey(raw);
  if (!key) return false;
  return Boolean(ALIASES[key]) || (CANONICAL_TASKS as string[]).includes(key);
}

function normalizeTaskKey(raw: unknown): string {
  if (raw === null || raw === undefined) return "";
  return String(raw).trim().toLowerCase().replace(/\s+/g, "_");
}
