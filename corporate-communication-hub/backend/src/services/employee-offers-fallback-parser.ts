import type {
  EmployeeOfferCategory,
  EmployeeOfferNegotiationPriority,
} from "@prisma/client";

export type ExtractedEmployeeOffer = {
  providerName: string;
  category: EmployeeOfferCategory;
  offerTitle: string;
  description: string;
  discountPercent?: number | null;
  discountText?: string | null;
  city?: string | null;
  region?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  sourceUrl?: string | null;
  confidenceScore?: number | null;
  negotiationPriority: EmployeeOfferNegotiationPriority;
  notes?: string | null;
};

const PHONE_RE = /(?:\+966|0)?5\d{8}/g;
const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_RE = /https?:\/\/[^\s<>"']+/gi;
const DISCOUNT_RE = /(?:خصم|تخفيض)\s*(\d{1,2})\s*%?|(\d{1,2})\s*%/gi;

const CATEGORY_HINTS: { cat: EmployeeOfferCategory; words: string[] }[] = [
  { cat: "hospital", words: ["مستشفى", "طبي", "عيادة", "صح"] },
  { cat: "gym", words: ["نادي", "رياض", "لياقة", "جيم"] },
  { cat: "school", words: ["مدرس", "تعليم", "أكاديم"] },
  { cat: "restaurant", words: ["مطعم", "مقهى", "كافيه"] },
  { cat: "tourism", words: ["سياح", "فندق", "سفر"] },
  { cat: "retail", words: ["متجر", "تسوق"] },
  { cat: "training", words: ["تدريب", "دورة"] },
];

function guessCategory(line: string): EmployeeOfferCategory {
  const lower = line.toLowerCase();
  for (const { cat, words } of CATEGORY_HINTS) {
    if (words.some((w) => lower.includes(w) || line.includes(w))) return cat;
  }
  return "other";
}

function inferPriority(
  discountPercent: number | null,
  hasContact: boolean,
  line: string,
): EmployeeOfferNegotiationPriority {
  if (discountPercent && discountPercent >= 20 && hasContact) return "high";
  if (hasContact || (discountPercent && discountPercent >= 10)) return "medium";
  if (/مستشفى|نيابة|حكوم|كبر/i.test(line)) return "high";
  return "low";
}

/** parser احتياطي عند فشل Ollama */
export function parseEmployeeOffersFromTextFallback(text: string): ExtractedEmployeeOffer[] {
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 12);

  const phones = [...text.matchAll(PHONE_RE)].map((m) => m[0]);
  const emails = [...text.matchAll(EMAIL_RE)].map((m) => m[0]);
  const urls = [...text.matchAll(URL_RE)].map((m) => m[0]);

  if (!lines.length) {
    const discountMatch = DISCOUNT_RE.exec(text);
    const discountPercent = discountMatch
      ? Number(discountMatch[1] ?? discountMatch[2]) || null
      : null;
    return [
      {
        providerName: "جهة غير محددة",
        category: guessCategory(text),
        offerTitle: text.slice(0, 80),
        description: text.slice(0, 500),
        discountPercent,
        discountText: discountPercent ? `خصم ${discountPercent}%` : null,
        contactPhone: phones[0] ?? null,
        contactEmail: emails[0] ?? null,
        websiteUrl: urls[0] ?? null,
        sourceUrl: urls[0] ?? null,
        confidenceScore: 0.35,
        negotiationPriority: inferPriority(discountPercent, !!(phones[0] || emails[0]), text),
        notes: "استخراج احتياطي",
      },
    ];
  }

  return lines.slice(0, 20).map((line, i) => {
    const discountMatch = /(\d{1,2})\s*%/.exec(line);
    const discountPercent = discountMatch ? Number(discountMatch[1]) : null;
    const hasContact = !!(phones[i] || emails[i]);
    const title = line.length > 60 ? `${line.slice(0, 57)}…` : line;
    return {
      providerName: line.split(/[:\-–]/)[0]?.trim().slice(0, 80) || `جهة ${i + 1}`,
      category: guessCategory(line),
      offerTitle: title,
      description: line,
      discountPercent,
      discountText: discountPercent ? `خصم ${discountPercent}%` : null,
      contactPhone: phones[i] ?? phones[0] ?? null,
      contactEmail: emails[i] ?? emails[0] ?? null,
      websiteUrl: urls[i] ?? urls[0] ?? null,
      sourceUrl: urls[i] ?? null,
      confidenceScore: 0.4,
      negotiationPriority: inferPriority(discountPercent, hasContact, line),
      notes: "استخراج احتياطي",
    };
  });
}

export function parseOffersFromOllamaJson(raw: string): ExtractedEmployeeOffer[] | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1]?.trim();
  const sources = [fenced, trimmed].filter(Boolean) as string[];

  for (const source of sources) {
    const start = source.indexOf("[");
    const end = source.lastIndexOf("]");
    if (start >= 0 && end > start) {
      try {
        const arr = JSON.parse(source.slice(start, end + 1)) as unknown[];
        if (!Array.isArray(arr)) continue;
        return arr.map(normalizeExtracted).filter(Boolean) as ExtractedEmployeeOffer[];
      } catch {
        /* try next */
      }
    }
  }
  return null;
}

const VALID_CATEGORIES = new Set([
  "hospital",
  "gym",
  "school",
  "service",
  "restaurant",
  "tourism",
  "retail",
  "training",
  "other",
]);

const VALID_PRIORITIES = new Set(["low", "medium", "high"]);

function normalizeExtracted(obj: unknown): ExtractedEmployeeOffer | null {
  if (!obj || typeof obj !== "object") return null;
  const o = obj as Record<string, unknown>;
  const providerName = String(o.providerName ?? o.provider ?? "").trim();
  if (!providerName) return null;

  let category = String(o.category ?? "other").toLowerCase() as EmployeeOfferCategory;
  if (!VALID_CATEGORIES.has(category)) category = "other";

  let priority = String(o.negotiationPriority ?? "medium").toLowerCase() as EmployeeOfferNegotiationPriority;
  if (!VALID_PRIORITIES.has(priority)) priority = "medium";

  const discountPercent =
    typeof o.discountPercent === "number"
      ? o.discountPercent
      : typeof o.discountPercent === "string"
        ? Number(o.discountPercent) || null
        : null;

  return {
    providerName,
    category,
    offerTitle: String(o.offerTitle ?? o.title ?? providerName).trim(),
    description: String(o.description ?? o.offerTitle ?? "").trim() || providerName,
    discountPercent,
    discountText: o.discountText != null ? String(o.discountText) : null,
    city: o.city != null ? String(o.city) : null,
    region: o.region != null ? String(o.region) : null,
    contactPhone: o.contactPhone != null ? String(o.contactPhone) : null,
    contactEmail: o.contactEmail != null ? String(o.contactEmail) : null,
    websiteUrl: o.websiteUrl != null ? String(o.websiteUrl) : null,
    sourceUrl: o.sourceUrl != null ? String(o.sourceUrl) : null,
    confidenceScore:
      typeof o.confidenceScore === "number"
        ? o.confidenceScore
        : Number(o.confidenceScore) || null,
    negotiationPriority: priority,
    notes: o.notes != null ? String(o.notes) : null,
  };
}

export function dedupeExtractedOffers(offers: ExtractedEmployeeOffer[]): ExtractedEmployeeOffer[] {
  const seen = new Set<string>();
  const out: ExtractedEmployeeOffer[] = [];
  for (const o of offers) {
    const key = [
      o.providerName.toLowerCase().trim(),
      o.offerTitle.toLowerCase().trim(),
      (o.sourceUrl ?? "").toLowerCase().trim(),
    ].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(o);
  }
  return out;
}
