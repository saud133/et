import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

type AiTask =
  | "summarize_message"
  | "suggest_reply"
  | "draft_email"
  | "campaign_copy"
  | "event_ideas"
  | "classify_message"
  | "extract_contacts";

export async function runAiTask(input: {
  organizationId: string;
  userId: string;
  task: AiTask;
  payload: string;
}): Promise<{ output: string }> {
  const env = getEnv();
  if (!env.OPENAI_API_KEY) {
    const fallback = buildHeuristicResponse(input.task, input.payload);
    await prisma.aiLog.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        operation: input.task,
        inputSummary: input.payload.slice(0, 500),
        outputSummary: fallback.slice(0, 500),
      },
    });
    return { output: fallback };
  }

  const baseUrl = env.OPENAI_BASE_URL ?? "https://api.openai.com/v1";
  const body = {
    model: "gpt-4o-mini",
    messages: [
      {
        role: "system",
        content:
          "أنت مساعد اتصال مؤسسي محترف. أجب بالعربية الفصحى الواضحة وباختصار عملي.",
      },
      {
        role: "user",
        content: buildPrompt(input.task, input.payload),
      },
    ],
    temperature: 0.4,
  };

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`فشل طلب الذكاء الاصطناعي: ${text}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { total_tokens?: number };
  };
  const output = json.choices?.[0]?.message?.content ?? "";

  await prisma.aiLog.create({
    data: {
      organizationId: input.organizationId,
      userId: input.userId,
      operation: input.task,
      inputSummary: input.payload.slice(0, 500),
      outputSummary: output.slice(0, 500),
      tokensUsed: json.usage?.total_tokens,
    },
  });

  return { output };
}

function buildPrompt(task: AiTask, payload: string): string {
  switch (task) {
    case "summarize_message":
      return `لخص الرسالة التالية في 5 نقاط على الأكثر:\n\n${payload}`;
    case "suggest_reply":
      return `اقترح ردًا مهنيًا قصيرًا على الرسالة التالية:\n\n${payload}`;
    case "draft_email":
      return `اكتب بريدًا رسميًا بالعربية وفق المتطلبات:\n\n${payload}`;
    case "campaign_copy":
      return `اكتب نصًا قصيرًا لحملة تواصل وفق الوصف:\n\n${payload}`;
    case "event_ideas":
      return `اقترح 5 أفكار مناسبات إثراء مجتمع الموظفين بناءً على:\n\n${payload}`;
    case "classify_message":
      return `صنّف الرسالة إلى واحدة من: عرض، تعاون، عميل، مناسبة، شكوى، إعلام، أخرى — وأعطِ سببًا في سطر واحد:\n\n${payload}`;
    case "extract_contacts":
      return `استخرج أي إيميلات أو أرقام هواتف ظاهرة كنص منظم:\n\n${payload}`;
    default:
      return payload;
  }
}

function buildHeuristicResponse(task: AiTask, payload: string): string {
  if (task === "summarize_message") {
    return `ملخص سريع (بدون نموذج خارجي): تم استلام نص طوله ${payload.length} حرفًا. يُنصح بمراجعة الخلفية والجهة المرسلة قبل الرد.`;
  }
  if (task === "classify_message") {
    const lower = payload.toLowerCase();
    if (lower.includes("شكوى")) return "التصنيف المقترح: شكوى";
    if (lower.includes("دعوة")) return "التصنيف المقترح: مناسبة/دعوة";
    return "التصنيف المقترح: عام / متنوع — يحتاج مراجعة بشرية.";
  }
  return "لم يتم ضبط مفتاح OPENAI_API_KEY — هذا رد بديل قصير للاختبار المحلي.";
}
