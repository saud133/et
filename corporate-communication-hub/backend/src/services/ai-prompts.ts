export type AiTask =
  | "summarize_message"
  | "suggest_reply"
  | "draft_email"
  | "campaign_copy"
  | "event_ideas"
  | "classify_message"
  | "extract_contacts"
  | "extract_tasks";

/** تعليمات النظام المشتركة — أسلوب الجهات الحكومية والمؤسسات الرسمية في المملكة. */
export const AI_BASE_SYSTEM = `أنت مساعد اتصال مؤسسي متخصص في العمل الحكومي والمؤسسي في المملكة العربية السعودية.
التزم بالآتي دائمًا:
- اللغة: العربية الفصحى الرسمية الاحترافية.
- الأسلوب: مهني، محايد، محترم، مناسب للمراسلات والخطابات الرسمية.
- ممنوع: الإيموجي، العامية، الإنجليزية غير الضرورية، JSON، الأقواس المعقوفة { }، مفاتيح تقنية.
- أعد النتيجة كنص عربي جاهز للنسخ مباشرة دون تغليف JSON أو Markdown code blocks.
- إن وُجدت معلومة غير واردة في النص، اكتب «غير مذكور» أو «يُستكمل من المرسل» دون اختلاق.`;

const TASK_SYSTEM: Record<AiTask, string> = {
  summarize_message: `${AI_BASE_SYSTEM}
مهمتك: تحليل رسالة واردة وإعداد ملخص تنفيذي للإدارة.
قدّم الإجابة بعناوين عربية واضحة (نص عادي وليس JSON) بالترتيب:
1) الموضوع
2) الجهة المرسلة
3) المطلوب
4) التواريخ المهمة
5) الإجراءات المقترحة`,

  suggest_reply: `${AI_BASE_SYSTEM}
مهمتك: صياغة خطاب/رد رسمي جاهز للإرسال يرد على المراسلة الواردة.
يجب أن يتضمن الرد كاملًا:
- التحية الرسمية (مثل: سعادة / المعالي / السادة الأفاضل — حسب السياق)
- متن الرد بفقرات منظمة
- الخاتمة الرسمية (مثل: وتفضلوا بقبول فائق الاحترام والتقدير)
- توقيعًا نصيًا اختياريًا (الاسم/المنصب) إن وُجد في السياق`,

  draft_email: `${AI_BASE_SYSTEM}
مهمتك: صياغة بريد إلكتروني رسمي كامل.
يتضمن: سطر الموضوع، التحية، المتن، الخاتمة — بأسلوب مراسلات الجهات الرسمية.`,

  campaign_copy: `${AI_BASE_SYSTEM}
مهمتك: إعداد نص حملة تواصل مؤسسي.
يتضمن: عنوانًا رسميًا، نصًا تسويقيًا مؤسسيًا محترمًا، ودعوة للإجراء — دون أسلوب إعلاني مبالغ فيه.`,

  event_ideas: `${AI_BASE_SYSTEM}
مهمتك: اقتراح أفكار فعاليات ومحتوى تسويقي مؤسسي.
قدّم 5 أفكار مرقمة، لكل فكرة: اسم الفعالية، الهدف، الفئة المستهدفة، ومقترح محتوى/تواصل — بصياغة مناسبة للقطاع الحكومي والمؤسسي.`,

  classify_message: `${AI_BASE_SYSTEM}
مهمتك: تصنيف رسالة واردة.
أعد: التصنيف (من: عرض، تعاون، رسالة عميل، دعوة مناسبة، شكوى، طلب إعلامي، أخرى) مع سبب مختصر في سطرين كحد أقصى.`,

  extract_contacts: `${AI_BASE_SYSTEM}
مهمتك: استخراج بيانات التواصل الظاهرة في النص.
أعد قائمة منظمة: الأسماء، البريد الإلكتروني، أرقام الهواتف — أو «لم يُذكر» لكل بند غير متوفر.`,

  extract_tasks: `${AI_BASE_SYSTEM}
مهمتك: استخراج المهام والمتابعات من النص.
أعد قائمة مرقمة: المهمة، المسؤول (إن وُجد)، الموعد (إن وُجد)، الأولوية المقترحة.`,
};

export function getSystemPromptForTask(task: AiTask): string {
  return TASK_SYSTEM[task] ?? TASK_SYSTEM.campaign_copy;
}

export function buildUserPrompt(task: AiTask, payload: string): string {
  const text = (payload ?? "").trim();
  const footer = `\n\n---\nالنص المراد معالجته:\n${text}`;

  switch (task) {
    case "summarize_message":
      return `حلّل الرسالة التالية وأعد ملخصًا تنفيذيًا بالعناوين الخمسة المطلوبة (موضوع، جهة مرسلة، مطلوب، تواريخ، إجراءات).
لا تستخدم JSON. اكتب كل قسم بعنوانه ثم المحتوى.${footer}`;

    case "suggest_reply":
      return `صِغ خطاب رد رسميًا كاملًا وجاهزًا للإرسال يرد على المراسلة التالية.
استخدم تحية وخاتمة رسمية سعودية مناسبة. لا تستخدم JSON.${footer}`;

    case "draft_email":
      return `اكتب بريدًا إلكترونيًا رسميًا كاملًا (الموضوع: ... ثم المتن) وفق التفاصيل أو المسودة التالية.
لا تستخدم JSON.${footer}`;

    case "campaign_copy":
      return `أعد نص حملة تواصل مؤسسي (عنوان + متن + دعوة للإجراء) بناءً على:${footer}`;

    case "event_ideas":
      return `اقترح 5 فعاليات/مناسبات بمحتوى تسويقي مؤسسي مناسب للسياق التالي.
لا تستخدم JSON — استخدم ترقيمًا وعناوين فرعية لكل فكرة.${footer}`;

    case "classify_message":
      return `صنّف الرسالة التالية مع ذكر السبب بإيجاز.${footer}`;

    case "extract_contacts":
      return `استخرج بيانات التواصل من النص التالي.${footer}`;

    case "extract_tasks":
      return `استخرج المهام والمتابعات من النص التالي.${footer}`;

    default:
      return text;
  }
}

/** يمنع عرض JSON خام للمستخدم إن أعاد النموذج JSON بالخطأ. */
export function sanitizeAiOutput(raw: string | null | undefined): string {
  if (raw == null) return "";
  let text = String(raw).trim();
  if (!text) return "";

  text = text.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  if (!looksLikeJsonResponse(text)) {
    return text;
  }

  const parsed = tryParseJsonToReadable(text);
  if (parsed) return parsed;

  return stripJsonLikeKeys(text);
}

function looksLikeJsonResponse(text: string): boolean {
  const t = text.trim();
  if (t.startsWith("{") || t.startsWith("[")) return true;
  return /^\s*\{[\s\S]*"(headline|marketingText|bulletPoints|subject|message)"\s*:/m.test(t);
}

function tryParseJsonToReadable(text: string): string | null {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    const obj = JSON.parse(text.slice(start, end + 1)) as Record<string, unknown>;
    return formatJsonObjectAsArabic(obj);
  } catch {
    return null;
  }
}

function formatJsonObjectAsArabic(obj: Record<string, unknown>): string {
  const lines: string[] = [];
  const map: [string, string[]][] = [
    ["الموضوع", ["headline", "subject", "title", "الموضوع"]],
    ["الجهة المرسلة", ["sender", "from", "organization", "الجهة"]],
    ["المطلوب", ["required", "request", "action", "المطلوب"]],
    ["التواريخ المهمة", ["dates", "date", "deadline", "التواريخ"]],
    ["الإجراءات المقترحة", ["actions", "nextSteps", "steps", "الإجراءات"]],
    ["النص التسويقي", ["marketingText", "marketing_text", "body", "content"]],
    ["الخاتمة", ["closing", "closingText", "footer"]],
  ];

  for (const [label, keys] of map) {
    const val = pickFirst(obj, keys);
    if (val) lines.push(`${label}:\n${val}`);
  }

  const bullets = obj.bulletPoints ?? obj.bullet_points ?? obj.points;
  if (Array.isArray(bullets) && bullets.length) {
    lines.push(
      "النقاط الرئيسية:\n" + bullets.map((b, i) => `${i + 1}. ${String(b)}`).join("\n"),
    );
  }

  if (typeof obj.summary === "string") lines.unshift(`الملخص:\n${obj.summary}`);
  if (typeof obj.reply === "string") return obj.reply;
  if (typeof obj.text === "string") return obj.text;
  if (typeof obj.output === "string") return obj.output;

  if (lines.length) return lines.join("\n\n");

  return Object.entries(obj)
    .filter(([, v]) => typeof v === "string")
    .map(([k, v]) => `${k}: ${v}`)
    .join("\n");
}

function pickFirst(obj: Record<string, unknown>, keys: string[]): string | null {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === "string" && v.trim()) return v.trim();
  }
  return null;
}

function stripJsonLikeKeys(text: string): string {
  return text
    .replace(/"(\w+)":\s*/g, "")
    .replace(/[{}\[\]]/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .replace(/,\s*\n/g, "\n")
    .trim();
}
