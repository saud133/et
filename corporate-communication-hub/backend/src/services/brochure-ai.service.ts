import {
  callOllamaGenerateSafeWithRetry,
  OLLAMA_TIMEOUT_BROCHURE_MS,
} from "../lib/ollama.client.js";
import {
  normalizeBrochureContent,
  parseBrochureFromText,
  parseBrochurePlainText,
  type BrochureContent,
} from "./brochure-content.parser.js";

export type { BrochureContent };

export type BrochureTheme = "formal" | "modern" | "corporate";

export type BrochureAiProvider = "ollama" | "fallback";

const BROCHURE_OLLAMA_SYSTEM = `أنت كاتب محتوى بروشورات مؤسسية في المملكة العربية السعودية.
أعد الإجابة بصيغة JSON فقط (بدون شرح أو Markdown) بالمفاتيح:
headline, marketingText, bulletPoints (مصفوفة نصوص), closingText
استخدم العربية الفصحى الرسمية.`;

const THEME_LABELS: Record<BrochureTheme, string> = {
  formal: "رسمي",
  modern: "عصري",
  corporate: "مؤسسي",
};

export async function generateBrochureContent(input: {
  title: string;
  description: string;
  theme: BrochureTheme;
  useAi: boolean;
}): Promise<{ content: BrochureContent; provider: BrochureAiProvider }> {
  const fallbackInput = { title: input.title, description: input.description };

  console.info("[brochure] content generation started", {
    title: input.title,
    theme: input.theme,
    useAi: input.useAi,
  });

  if (!input.useAi) {
    const content = buildFallbackContent(input.title, input.description, input.theme);
    console.info("[brochure] fallback used (AI disabled)");
    return {
      content: normalizeBrochureContent(content, fallbackInput),
      provider: "fallback",
    };
  }

  try {
    const prompt = buildBrochurePrompt(input);
    const ollama = await callOllamaGenerateSafeWithRetry(prompt, {
      system: BROCHURE_OLLAMA_SYSTEM,
      timeoutMs: OLLAMA_TIMEOUT_BROCHURE_MS,
      label: "brochure",
    });

    if (!ollama.ok) {
      console.warn("[brochure] fallback used (Ollama failed):", ollama.error);
      return fallbackPackage(input);
    }

    console.info("[brochure] ollama response received", { length: ollama.text.length });

    const parsed = parseBrochureFromText(ollama.text, input.title);
    if (parsed) {
      console.info("[brochure] parser success");
      return {
        content: normalizeBrochureContent(parsed, fallbackInput),
        provider: "ollama",
      };
    }

    console.warn("[brochure] parser failure — using plain-text extraction");
    const plain = parseBrochurePlainText(ollama.text, input.title);
    return {
      content: normalizeBrochureContent(plain, fallbackInput),
      provider: "ollama",
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطأ غير معروف";
    console.warn("[brochure] fallback used (exception):", msg);
    return fallbackPackage(input);
  }
}

function fallbackPackage(input: {
  title: string;
  description: string;
  theme: BrochureTheme;
}): { content: BrochureContent; provider: BrochureAiProvider } {
  const content = buildFallbackContent(input.title, input.description, input.theme);
  return {
    content: normalizeBrochureContent(content, {
      title: input.title,
      description: input.description,
    }),
    provider: "fallback",
  };
}

function buildBrochurePrompt(input: {
  title: string;
  description: string;
  theme: BrochureTheme;
}): string {
  return `المهمة: إنشاء محتوى بروشور مطبوع بالعربية لجهة مؤسسية.
النمط البصري: ${THEME_LABELS[input.theme]}.
العنوان المبدئي: ${input.title}
الوصف: ${input.description}

أعد JSON فقط بهذا الشكل:
{"headline":"...","marketingText":"...","bulletPoints":["...","..."],"closingText":"..."}`;
}

export function buildFallbackContent(
  title: string,
  description: string,
  theme: BrochureTheme,
): BrochureContent {
  const themeNote =
    theme === "formal"
      ? "نقدّم لكم خدماتنا بأعلى معايير الجودة والمهنية."
      : theme === "modern"
        ? "حلول مبتكرة تلائم تطلعاتكم المستقبلية."
        : "شريككم الموثوق في التواصل المؤسسي.";

  const sentences = (description ?? "")
    .split(/[.،\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  return {
    headline: title || "بروشور مؤسسي",
    marketingText: description || themeNote,
    bulletPoints:
      sentences.length >= 2
        ? sentences.slice(0, 4)
        : ["تغطية شاملة لاحتياجاتكم", "فريق متخصص ومعتمد", "متابعة مستمرة ودعم فني"],
    closing: "نتشرف بخدمتكم ونتطلع إلى شراكتكم المثمرة.",
  };
}

export function themeColors(theme: BrochureTheme): { primary: string; secondary: string } {
  switch (theme) {
    case "formal":
      return { primary: "#1e3a5f", secondary: "#b8860b" };
    case "modern":
      return { primary: "#0f766e", secondary: "#6366f1" };
    case "corporate":
    default:
      return { primary: "#1e40af", secondary: "#475569" };
  }
}
