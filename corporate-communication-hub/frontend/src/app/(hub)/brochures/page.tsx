"use client";

import { useState } from "react";
import { apiFetch, LONG_REQUEST_TIMEOUT_MS, parseJson, resolveMediaUrl } from "@/lib/api";

type BrochureTheme = "formal" | "modern" | "corporate";
type BrochureProvider = "ollama" | "fallback";
type BrochureTemplateId =
  | "default"
  | "public_prosecution_static"
  | "public_prosecution_gradient";

const TEMPLATE_OPTIONS: { value: BrochureTemplateId; label: string; hint: string }[] = [
  { value: "default", label: "القالب الافتراضي", hint: "التصميم الحالي بألوان النمط المختار." },
  {
    value: "public_prosecution_static",
    label: "قالب النيابة الثابت",
    hint: "خلفية ثابتة مع مساحة آمنة للنص بعيدًا عن الشعار.",
  },
  {
    value: "public_prosecution_gradient",
    label: "قالب النيابة بالتدرج السفلي",
    hint: "المحتوى داخل المنطقة البيضاء مع الحفاظ على التذييل.",
  },
];

type BrochurePreview = {
  headline: string;
  marketingText: string;
  bulletPoints: string[];
  closing: string;
};

type GenerateResponse = {
  success?: boolean;
  brochureId?: string;
  pdfUrl?: string;
  provider?: BrochureProvider;
  preview?: BrochurePreview;
  error?: string;
};

const PROVIDER_LABELS: Record<BrochureProvider, string> = {
  ollama: "Ollama محلي",
  fallback: "وضع بديل محلي",
};

const DEFAULT_PP_FOOTER =
  "إدارة الاتصال المؤسسي بالنيابة العامة للمنطقة الشرقية";

export default function BrochuresPage() {
  const [title, setTitle] = useState("بروشور التواصل المؤسسي");
  const [description, setDescription] = useState(
    "نقدّم حلولًا متكاملة للعلاقات العامة والاتصال المؤسسي، مع التزام بالجودة والشفافية في جميع القنوات.",
  );
  const [theme, setTheme] = useState<BrochureTheme>("corporate");
  const [templateId, setTemplateId] = useState<BrochureTemplateId>("default");
  const [generateWithAI, setGenerateWithAI] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<BrochurePreview | null>(null);
  const [provider, setProvider] = useState<BrochureProvider | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [subtitle, setSubtitle] = useState("");
  const [eventDate, setEventDate] = useState("");
  const [eventTime, setEventTime] = useState("");
  const [footerText, setFooterText] = useState(DEFAULT_PP_FOOTER);
  const [imageUrl, setImageUrl] = useState("");

  const isPpStatic = templateId === "public_prosecution_static";

  async function onGenerate() {
    setBusy(true);
    setError(null);
    setPreview(null);
    setProvider(null);
    setPdfUrl(null);

    try {
      const res = await apiFetch("/api/v1/brochures/generate", {
        method: "POST",
        body: JSON.stringify({
          title,
          description,
          theme,
          generateWithAI,
          templateId,
          ...(isPpStatic
            ? {
                subtitle: subtitle.trim() || undefined,
                eventDate: eventDate.trim() || undefined,
                eventTime: eventTime.trim() || undefined,
                footerText: footerText.trim() || undefined,
                imageUrl: imageUrl.trim() || undefined,
              }
            : {}),
        }),
        timeoutMs: LONG_REQUEST_TIMEOUT_MS,
      });
      const body = await parseJson<GenerateResponse>(res);
      if (!res.ok) {
        setError(body.error ?? "تعذر إنشاء البروشور");
        return;
      }
      setPreview(body.preview ?? null);
      setProvider(body.provider ?? "fallback");
      setPdfUrl(body.pdfUrl ? resolveMediaUrl(body.pdfUrl) : null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "";
      if (/abort|timeout/i.test(msg)) {
        setError("انتهت مهلة الطلب — تحقق من Ollama أو أعد المحاولة.");
      } else {
        setError("حدث خطأ غير متوقع أثناء الاتصال بالخادم");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">مولد البروشورات</h2>
        <p className="text-sm text-muted">
          أنشئ بروشور PDF احترافي بالعربية — المحتوى يُولَّد عبر{" "}
          <strong className="font-medium text-foreground">Ollama محلي</strong> ولا يغادر جهازك.
        </p>
      </div>

      <div className="grid gap-4 rounded-2xl border border-border bg-card p-6 shadow-card md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground" htmlFor="brochure-title">
            العنوان
          </label>
          <input
            id="brochure-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            dir="rtl"
            required
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground" htmlFor="brochure-desc">
            الوصف
          </label>
          <textarea
            id="brochure-desc"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={5}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            dir="rtl"
            required
          />
        </div>

        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground" htmlFor="brochure-template">
            قالب البروشور
          </label>
          <select
            id="brochure-template"
            value={templateId}
            onChange={(e) => setTemplateId(e.target.value as BrochureTemplateId)}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
          >
            {TEMPLATE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted">
            {TEMPLATE_OPTIONS.find((o) => o.value === templateId)?.hint}
          </p>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-medium text-foreground" htmlFor="brochure-theme">
            نوع التصميم
          </label>
          <select
            id="brochure-theme"
            value={theme}
            onChange={(e) => setTheme(e.target.value as BrochureTheme)}
            className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
          >
            <option value="corporate">مؤسسي</option>
            <option value="formal">رسمي</option>
            <option value="modern">عصري</option>
          </select>
        </div>

        {isPpStatic && (
          <div className="md:col-span-2 space-y-4 rounded-xl border border-dashed border-brand/30 bg-brand/5 p-4">
            <p className="text-sm font-medium text-foreground">خيارات قالب النيابة الثابت (اختياري)</p>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs text-muted" htmlFor="brochure-subtitle">
                  العنوان الفرعي
                </label>
                <input
                  id="brochure-subtitle"
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  dir="rtl"
                  placeholder="يظهر تحت العنوان الرئيسي في المنتصف"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted" htmlFor="brochure-event-date">
                  التاريخ
                </label>
                <input
                  id="brochure-event-date"
                  value={eventDate}
                  onChange={(e) => setEventDate(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  dir="rtl"
                  placeholder="افتراضي: اليوم"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs text-muted" htmlFor="brochure-event-time">
                  الوقت
                </label>
                <input
                  id="brochure-event-time"
                  value={eventTime}
                  onChange={(e) => setEventTime(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  dir="rtl"
                  placeholder="افتراضي: الآن"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs text-muted" htmlFor="brochure-footer-text">
                  نص التذييل
                </label>
                <input
                  id="brochure-footer-text"
                  value={footerText}
                  onChange={(e) => setFooterText(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  dir="rtl"
                />
              </div>
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs text-muted" htmlFor="brochure-image-url">
                  رابط صورة/ملصق (لاحقًا)
                </label>
                <input
                  id="brochure-image-url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  dir="ltr"
                  placeholder="https://..."
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex items-end">
          <label className="flex cursor-pointer items-center gap-3 text-sm text-foreground">
            <input
              type="checkbox"
              checked={generateWithAI}
              onChange={(e) => setGenerateWithAI(e.target.checked)}
              className="h-4 w-4 rounded border-border"
            />
            إنشاء النص بالذكاء الاصطناعي (Ollama)
          </label>
        </div>
      </div>

      <button
        type="button"
        onClick={() => void onGenerate()}
        disabled={busy || !title.trim() || !description.trim()}
        className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-6 py-3 text-sm font-semibold text-white shadow-card disabled:opacity-60"
      >
        {busy ? "جارٍ الإنشاء..." : "إنشاء البروشور"}
      </button>

      {busy && (
        <div className="rounded-2xl border border-border bg-card/50 p-6 text-center text-sm text-muted">
          جارٍ توليد المحتوى وإنشاء ملف PDF...
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {preview && !busy && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            {provider && (
              <span
                className={`inline-flex rounded-lg px-3 py-1 text-xs font-medium ${
                  provider === "ollama"
                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                    : "bg-amber-500/15 text-amber-800 dark:text-amber-200"
                }`}
              >
                {PROVIDER_LABELS[provider]}
              </span>
            )}
            {pdfUrl && (
              <a
                href={pdfUrl}
                download
                target="_blank"
                rel="noopener noreferrer"
                className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-brand hover:underline"
              >
                تحميل PDF
              </a>
            )}
          </div>

          <div
            className="rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-foreground shadow-card"
            dir="rtl"
          >
            <h3 className="mb-3 text-lg font-bold text-foreground">{preview.headline}</h3>
            <p className="mb-4 whitespace-pre-wrap text-muted">{preview.marketingText}</p>
            <ul className="mb-4 list-disc space-y-2 pr-5">
              {preview.bulletPoints.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
            <p className="border-t border-border pt-4 font-medium text-foreground">{preview.closing}</p>
            {isPpStatic && (
              <div className="mt-4 rounded-lg bg-muted/30 p-3 text-xs text-muted">
                <p className="font-medium text-foreground">معاينة خيارات القالب</p>
                {subtitle && <p>العنوان الفرعي: {subtitle}</p>}
                <p>التذييل: {footerText || DEFAULT_PP_FOOTER}</p>
                {(eventDate || eventTime) && (
                  <p>
                    التاريخ/الوقت: {eventDate || "اليوم"} — {eventTime || "الآن"}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
