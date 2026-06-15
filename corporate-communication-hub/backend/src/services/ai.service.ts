import {
  callOllamaGenerateSafeWithRetry,
  OLLAMA_TIMEOUT_AI_MS,
} from "../lib/ollama.client.js";
import { getEnv, type AiProvider } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import {
  buildUserPrompt,
  getSystemPromptForTask,
  sanitizeAiOutput,
  type AiTask,
} from "./ai-prompts.js";

export type { AiTask };

const prisma = getPrisma();

export type AiRunProvider = "ollama" | "openai" | "fallback";

export type AiRunResult = {
  output: string;
  provider: AiRunProvider;
  success: boolean;
  message?: string;
};

/** استجابة API — متوافقة مع الحقول السابقة + الحقول الجديدة. */
export type AiRunApiResponse = {
  success: boolean;
  message?: string;
  output: string;
  result: string;
  provider: AiRunProvider;
};

export function toAiRunApiResponse(result: AiRunResult): AiRunApiResponse {
  return {
    success: result.success,
    message: result.message,
    output: result.output,
    result: result.output,
    provider: result.provider,
  };
}

export type AiHealthStatus = {
  provider: AiProvider;
  ollama: "ok" | "error" | "disabled";
  model: string;
};

export async function getAiHealthStatus(): Promise<AiHealthStatus> {
  const env = getEnv();
  const model = env.OLLAMA_MODEL;

  if (env.AI_PROVIDER !== "ollama") {
    return {
      provider: env.AI_PROVIDER,
      ollama: "disabled",
      model,
    };
  }

  const ok = await probeOllama(env.OLLAMA_BASE_URL);
  return {
    provider: "ollama",
    ollama: ok ? "ok" : "error",
    model,
  };
}

async function probeOllama(baseUrl: string): Promise<boolean> {
  try {
    const res = await fetch(`${baseUrl.replace(/\/$/, "")}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function runAiTask(input: {
  organizationId: string;
  userId: string;
  task: AiTask;
  payload: string;
}): Promise<AiRunResult> {
  const env = getEnv();
  const payload = (input.payload ?? "").trim();

  console.info("[ai] بدء المهمة", {
    task: input.task,
    textLength: payload.length,
    provider: env.AI_PROVIDER,
    model: env.OLLAMA_MODEL,
  });

  try {
    const system = getSystemPromptForTask(input.task);
    const userPrompt = buildUserPrompt(input.task, payload);

    let result: AiRunResult;
    let internalError: string | undefined;

    if (env.AI_PROVIDER === "fallback") {
      result = {
        success: true,
        output: buildHeuristicResponse(input.task, payload, true),
        provider: "fallback",
      };
    } else if (env.AI_PROVIDER === "openai") {
      if (!env.OPENAI_API_KEY) {
        internalError = "OPENAI_API_KEY غير مضبوط";
        result = degradedFallbackResult(input.task, payload);
      } else {
        const openAi = await callOpenAiSafe(userPrompt, system, env.OPENAI_API_KEY, env.OPENAI_BASE_URL);
        if (openAi.ok) {
          result = {
            success: true,
            output: safeSanitize(openAi.text),
            provider: "openai",
          };
        } else {
          internalError = openAi.error;
          result = degradedFallbackResult(input.task, payload);
        }
      }
    } else {
      const ollama = await callOllamaGenerateSafeWithRetry(userPrompt, {
        system,
        timeoutMs: OLLAMA_TIMEOUT_AI_MS,
        label: "ai",
      });
      if (ollama.ok) {
        result = {
          success: true,
          output: safeSanitize(ollama.text),
          provider: "ollama",
        };
      } else {
        internalError = ollama.error;
        console.warn("[ai] fallback used:", internalError);
        result = degradedFallbackResult(input.task, payload);
      }
    }

    await safeAiLog({
      organizationId: input.organizationId,
      userId: input.userId,
      task: input.task,
      payload,
      output: result.output,
    });

    if (internalError && env.NODE_ENV === "development") {
      console.warn("[ai] تفاصيل:", internalError);
    }

    return result;
  } catch (e) {
    const errMsg = e instanceof Error ? e.message : "خطأ غير متوقع";
    console.error("[ai] فشل تنفيذ المهمة:", errMsg, e);
    return failureResult(input.task, payload, errMsg);
  }
}

function degradedFallbackResult(task: AiTask, payload: string): AiRunResult {
  return {
    success: false,
    message: "تعذر تنفيذ المهمة — نتيجة بديلة محلية",
    output: buildHeuristicResponse(task, payload, true),
    provider: "fallback",
  };
}

function failureResult(task: AiTask, payload: string, internalError: string): AiRunResult {
  if (process.env.NODE_ENV === "development") {
    console.warn("[ai] failureResult:", internalError);
  }
  const output = buildHeuristicResponse(task, payload, true);
  return {
    success: false,
    message: "تعذر تنفيذ المهمة",
    output,
    provider: "fallback",
  };
}

async function safeAiLog(input: {
  organizationId: string;
  userId: string;
  task: AiTask;
  payload: string;
  output: string;
}): Promise<void> {
  try {
    await prisma.aiLog.create({
      data: {
        organizationId: input.organizationId,
        userId: input.userId,
        operation: input.task,
        inputSummary: input.payload.slice(0, 500),
        outputSummary: (input.output ?? "").slice(0, 500),
      },
    });
  } catch (e) {
    console.warn("[ai] تعذر حفظ سجل AiLog:", e instanceof Error ? e.message : e);
  }
}

async function callOpenAiSafe(
  userPrompt: string,
  system: string,
  apiKey: string,
  baseUrl?: string,
): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const root = baseUrl ?? "https://api.openai.com/v1";
    const res = await fetch(`${root}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: system },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.35,
      }),
      signal: AbortSignal.timeout(60_000),
    });

    if (!res.ok) {
      const text = await res.text();
      return { ok: false, error: `OpenAI HTTP ${res.status}: ${text.slice(0, 200)}` };
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const content = json.choices?.[0]?.message?.content?.trim() ?? "";
    if (!content) return { ok: false, error: "استجابة OpenAI فارغة" };
    return { ok: true, text: content };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "فشل OpenAI" };
  }
}

export function buildHeuristicResponse(
  task: AiTask,
  payload: string,
  showFallbackNotice = true,
): string {
  const safePayload = payload ?? "";
  const notice = showFallbackNotice
    ? "【وضع بديل محلي — شغّل Ollama لنتائج أغنى. النص لم يُرسل لخدمة سحابية】\n\n"
    : "";

  if (task === "summarize_message") {
    return `${notice}الموضوع:
${safePayload.slice(0, 120)}${safePayload.length > 120 ? "..." : ""}

الجهة المرسلة:
غير مذكور — يُستكمل من المرسل

المطلوب:
مراجعة المحتوى والرد خلال المدة النظامية

التواريخ المهمة:
غير مذكور

الإجراءات المقترحة:
1. توثيق الرسالة في النظام
2. تحديد المسؤول عن المتابعة
3. إعداد الرد الرسمي`;
  }

  if (task === "suggest_reply") {
    return `${notice}سعادة من يلهم الأمر،

السلام عليكم ورحمة الله وبركاته،

إشارةً إلى مراسلتكم الكريمة بشأن الموضوع أعلاه، نود إفادتكم بأننا تلقينا طلبكم وجارٍ دراسته من الجهة المختصة، وسيتم الرد عليكم خلال المدة النظامية.

شاكرين لكم حسن تعاونكم،

وتفضلوا بقبول فائق الاحترام والتقدير،`;
  }

  if (task === "draft_email") {
    return `${notice}الموضوع: بخصوص مراسلتكم

سعادة من يهمه الأمر،

السلام عليكم ورحمة الله وبركاته،

نشكركم على تواصلكم، ونؤكد استلام طلبكم وجارٍ معالجته من قبل الجهة المختصة.

وتفضلوا بقبول فائق الاحترام والتقدير،`;
  }

  if (task === "campaign_copy") {
    return `${notice}العنوان: حملة تواصل مؤسسي

النص:
تُعلن الجهة عن برنامج تواصل مؤسسي يهدف إلى تعزيز الوعي والمشاركة الفاعلة، وفق الأطر التنظيمية المعتمدة.

الدعوة للإجراء:
للاطلاع على التفاصيل والمشاركة، يرجى التواصل مع إدارة الاتصال المؤسسي.`;
  }

  if (task === "event_ideas") {
    return `${notice}1) ملتقى الشركاء المؤسسي
الهدف: تعزيز التواصل مع الجهات ذات العلاقة
الفئة: الشركاء والموردون
المحتوى: جلسات تعريفية ولوحة إنجازات

2) أسبوع التوعية الداخلية
الهدف: رفع الوعي بالسياسات
الفئة: الموظفون
المحتوى: ورش ونشرات رسمية

3) يوم مفتوح للمستفيدين
الهدف: الشفافية والتواصل المجتمعي
الفئة: الجمهور
المحتوى: جولة تعريفية وقنوات استقبال الملاحظات

4) منتدى الابتكار المؤسسي
الهدف: تبادل الأفكار
الفئة: فرق العمل
المحتوى: عروض مختصرة ولجنة تحكيم

5) حفل تكريم الإنجازات
الهدف: تحفيز الكوادر
الفئة: الموظفون
المحتوى: تكريم رسمي ونشر محتوى داخلي`;
  }

  if (task === "extract_tasks") {
    return `${notice}1. مراجعة النص وتحديد المطلوب — المسؤول: غير محدد — الأولوية: عالية
2. إعداد الرد الرسمي — المسؤول: قسم الاتصال — الأولوية: متوسطة
3. أرشفة المراسلة — المسؤول: غير محدد — الأولوية: منخفضة`;
  }

  if (task === "classify_message") {
    const lower = safePayload.toLowerCase();
    if (lower.includes("شكوى")) return `${notice}التصنيف: شكوى\nالسبب: يتضمن النص إشارة إلى شكوى أو اعتراض.`;
    if (lower.includes("دعوة")) return `${notice}التصنيف: دعوة مناسبة\nالسبب: يتضمن النص دعوة لحضور أو مشاركة.`;
    return `${notice}التصنيف: أخرى\nالسبب: يحتاج مراجعة بشرية لتحديد التصنيف الدقيق.`;
  }

  if (task === "extract_contacts") {
    const emails = safePayload.match(/[\w.-]+@[\w.-]+\.\w+/g);
    const phones = safePayload.match(/(\+?\d[\d\s-]{7,}\d)/g);
    return `${notice}الأسماء: غير مذكور بوضوح
البريد الإلكتروني: ${emails?.length ? emails.join("، ") : "لم يُذكر"}
أرقام الهواتف: ${phones?.length ? phones.join("، ") : "لم يُذكر"}`;
  }

  return `${notice}الخدمة الذكية غير متصلة — راجع إعدادات Ollama.`;
}

function safeSanitize(raw: string | null | undefined): string {
  try {
    return sanitizeAiOutput(raw);
  } catch (e) {
    console.warn("[ai] sanitizeAiOutput failed:", e instanceof Error ? e.message : e);
    return String(raw ?? "").trim() || "تعذر تنسيق النتيجة.";
  }
}
