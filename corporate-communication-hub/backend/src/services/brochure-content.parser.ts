/** أنواع محتوى البروشور — مستقلة عن المساعد الذكي /ai. */
export type BrochureContent = {
  headline: string;
  marketingText: string;
  bulletPoints: string[];
  closing: string;
};

/** يستخرج كل كائنات JSON المتتوازنة من النص. */
export function extractJsonCandidates(text: string): string[] {
  const candidates: string[] = [];
  let depth = 0;
  let start = -1;
  let inString = false;
  let escape = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escape) {
        escape = false;
        continue;
      }
      if (ch === "\\") {
        escape = true;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      continue;
    }
    if (ch === "{") {
      if (depth === 0) start = i;
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0 && start >= 0) {
        candidates.push(text.slice(start, i + 1));
        start = -1;
      }
    }
  }
  return candidates;
}

function looksLikeRawJson(text: string): boolean {
  if (!text) return false;
  const t = text.trim();
  if (!t.startsWith("{")) return false;
  return /"headline"|"marketingText"|"bulletPoints"|"bullet_points"|"closingText"/i.test(t);
}

function coerceBulletPoints(value: unknown, marketingText: string): string[] {
  if (Array.isArray(value)) {
    return value.map((b) => String(b).trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return value
      .split(/\n|؛|;/)
      .map((s) => s.replace(/^[-•*\d.)\s]+/, "").trim())
      .filter((s) => s.length > 1);
  }
  const fromText = (marketingText ?? "")
    .split(/\n/)
    .map((l) => l.trim())
    .filter((l) => /^[-•*\d]/.test(l) || l.startsWith("•"))
    .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim())
    .filter(Boolean);
  if (fromText.length) return fromText.slice(0, 8);
  return [];
}

function objectToContent(obj: Record<string, unknown>, fallbackTitle: string): BrochureContent | null {
  const headline = pickString(obj, ["headline", "title", "عنوان"]) || fallbackTitle;
  let marketingText = pickString(obj, [
    "marketingText",
    "marketing_text",
    "body",
    "description",
    "text",
    "content",
    "نص",
  ]);
  const closing = pickString(obj, ["closing", "closingText", "closing_text", "footer", "خاتمة"]) ?? "";
  let bullets = coerceBulletPoints(obj.bulletPoints ?? obj.bullet_points ?? obj.points, marketingText);

  if (!marketingText && typeof obj.marketingText === "object") {
    marketingText = JSON.stringify(obj.marketingText);
  }

  if (looksLikeRawJson(marketingText)) {
    const nested = parseBrochureFromText(marketingText, fallbackTitle);
    if (nested) return nested;
    marketingText = "";
  }

  if (looksLikeRawJson(headline)) {
    const nested = parseBrochureFromText(headline, fallbackTitle);
    if (nested) return nested;
  }

  marketingText = stripJsonArtifacts(marketingText);
  const cleanHeadline = stripJsonArtifacts(headline);
  if (!cleanHeadline) return null;

  if (!marketingText) {
    marketingText = pickString(obj, ["subtitle", "summary"]) || cleanHeadline;
  }

  if (!bullets.length) {
    bullets = ["خدمات متميزة", "فريق متخصص", "التزام بالجودة"];
  }

  return {
    headline: cleanHeadline,
    marketingText: marketingText || cleanHeadline,
    bulletPoints: bullets.map(stripJsonArtifacts),
    closing: stripJsonArtifacts(closing) || "نتشرف بخدمتكم ونتطلع إلى تواصلكم.",
  };
}

function pickString(obj: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
  }
  return "";
}

function stripJsonArtifacts(text: string): string {
  if (!text) return "";
  return text
    .replace(/^\s*[\[{]/, "")
    .replace(/[\]}]\s*$/, "")
    .replace(/"(\w+)":\s*/g, "")
    .replace(/\\n/g, "\n")
    .replace(/\\"/g, '"')
    .trim();
}

/** يحاول استخراج أول JSON صالح من رد Ollama (خاص بالبروشورات فقط). */
export function parseBrochureFromText(
  raw: string | null | undefined,
  fallbackTitle: string,
): BrochureContent | null {
  if (raw == null || !String(raw).trim()) return null;

  const trimmed = String(raw).trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  const sources = [fenced, trimmed].filter(Boolean) as string[];

  for (const source of sources) {
    const candidates = extractJsonCandidates(source);
    for (const candidate of candidates) {
      try {
        const obj = JSON.parse(candidate) as Record<string, unknown>;
        const content = objectToContent(obj, fallbackTitle);
        if (content) return content;
      } catch {
        /* مرشح تالٍ */
      }
    }
    try {
      const obj = JSON.parse(source) as Record<string, unknown>;
      const content = objectToContent(obj, fallbackTitle);
      if (content) return content;
    } catch {
      /* تجربة المصدر التالي */
    }
  }
  return null;
}

/** تطبيع نهائي قبل HTML/PDF — يمنع ظهور JSON خام. */
export function normalizeBrochureContent(
  content: BrochureContent | null | undefined,
  fallback: { title: string; description: string },
): BrochureContent {
  if (!content) {
    return defaultFromFallback(fallback);
  }

  const fields = [
    content.headline ?? "",
    content.marketingText ?? "",
    content.closing ?? "",
    ...(Array.isArray(content.bulletPoints) ? content.bulletPoints : []),
  ];
  const combined = fields.join("\n");

  if (
    looksLikeRawJson(combined) ||
    looksLikeRawJson(content.headline ?? "") ||
    looksLikeRawJson(content.marketingText ?? "")
  ) {
    const reparsed = parseBrochureFromText(combined, fallback.title);
    if (reparsed) return reparsed;
  }

  let headline = cleanDisplayText(content.headline) || fallback.title;
  let marketingText = cleanDisplayText(content.marketingText) || fallback.description;
  let closing = cleanDisplayText(content.closing);
  let bulletPoints = Array.isArray(content.bulletPoints)
    ? content.bulletPoints.map((b) => cleanDisplayText(String(b))).filter(Boolean)
    : [];

  if (bulletPoints.length === 1 && looksLikeRawJson(bulletPoints[0]!)) {
    const reparsed = parseBrochureFromText(bulletPoints[0]!, fallback.title);
    if (reparsed) return reparsed;
  }

  if (!bulletPoints.length) {
    bulletPoints = coerceBulletPoints([], marketingText);
  }
  if (!bulletPoints.length) {
    bulletPoints = fallback.description
      .split(/[.،\n]/)
      .map((s) => s.trim())
      .filter((s) => s.length > 8)
      .slice(0, 4);
  }
  if (!bulletPoints.length) {
    bulletPoints = ["جودة عالية", "فريق متخصص", "دعم مستمر"];
  }

  if (!marketingText || marketingText === headline) {
    marketingText = fallback.description || marketingText;
  }

  return {
    headline,
    marketingText,
    bulletPoints,
    closing: closing || "نتشرف بخدمتكم ونتطلع إلى تواصلكم.",
  };
}

function defaultFromFallback(fallback: { title: string; description: string }): BrochureContent {
  return {
    headline: fallback.title || "بروشور مؤسسي",
    marketingText: fallback.description || "محتوى تواصل مؤسسي.",
    bulletPoints: ["جودة عالية", "فريق متخصص", "دعم مستمر"],
    closing: "نتشرف بخدمتكم ونتطلع إلى تواصلكم.",
  };
}

function cleanDisplayText(text: string | null | undefined): string {
  if (text == null) return "";
  const t = String(text).trim();
  if (looksLikeRawJson(t)) return "";
  return t
    .replace(/^["']|["']$/g, "")
    .replace(/\\n/g, "\n")
    .trim();
}

/** fallback عند فشل JSON — أسطر عربية وليس JSON. */
export function parseBrochurePlainText(
  raw: string | null | undefined,
  fallbackTitle: string,
): BrochureContent {
  if (raw == null || !String(raw).trim()) {
    return defaultFromFallback({ title: fallbackTitle, description: "" });
  }

  const fromJson = parseBrochureFromText(raw, fallbackTitle);
  if (fromJson) return fromJson;

  const lines = String(raw)
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !looksLikeRawJson(l));

  const bulletLines = lines
    .filter((l) => /^[-•*\d]/.test(l))
    .map((l) => l.replace(/^[-•*\d.)\s]+/, "").trim());
  const proseLines = lines.filter((l) => !/^[-•*\d]/.test(l));

  return {
    headline: proseLines[0] ?? fallbackTitle,
    marketingText: proseLines.slice(1, 4).join("\n") || proseLines[0] || fallbackTitle,
    bulletPoints: bulletLines.length
      ? bulletLines.slice(0, 8)
      : ["التزام بالجودة", "فريق محترف", "متابعة مستمرة"],
    closing: proseLines[proseLines.length - 1] ?? "مع أطيب التحيات.",
  };
}
