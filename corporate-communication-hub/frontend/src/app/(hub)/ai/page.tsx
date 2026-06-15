"use client";

import { useCallback, useEffect, useState } from "react";
import { apiFetch, LONG_REQUEST_TIMEOUT_MS, parseJson } from "@/lib/api";

type AiProvider = "ollama" | "openai" | "fallback";

type AiRunResponse = {
  success?: boolean;
  message?: string;
  output?: string;
  result?: string;
  provider?: AiProvider;
  error?: string;
};

type AiHealthResponse = {
  provider: string;
  ollama: "ok" | "error" | "disabled";
  model: string;
};

const PROVIDER_LABELS: Record<AiProvider, string> = {
  ollama: "Ollama محلي",
  openai: "OpenAI",
  fallback: "وضع بديل محلي",
};

export default function AiPage() {
  const [task, setTask] = useState("summarize_message");
  const [payload, setPayload] = useState(
    "مرحبًا، نود الاستفسار عن موعد تسليم المشروع وآلية المتابعة الأسبوعية.",
  );
  const [output, setOutput] = useState<string | null>(null);
  const [provider, setProvider] = useState<AiProvider | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ollamaHealth, setOllamaHealth] = useState<AiHealthResponse | null>(null);

  const loadHealth = useCallback(async () => {
    try {
      const res = await apiFetch("/api/v1/ai/health");
      if (res.ok) {
        setOllamaHealth(await parseJson<AiHealthResponse>(res));
      }
    } catch {
      setOllamaHealth(null);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  async function run() {
    setBusy(true);
    setOutput(null);
    setProvider(null);
    setCopied(false);
    try {
      const res = await apiFetch("/api/v1/ai/run", {
        method: "POST",
        body: JSON.stringify({ task, payload }),
        timeoutMs: LONG_REQUEST_TIMEOUT_MS,
      });
      const body = await parseJson<AiRunResponse>(res);
      const text = body.result ?? body.output ?? body.error ?? "";
      if (!res.ok) {
        setOutput(body.message ?? body.error ?? "تعذر تشغيل المساعد");
        setProvider("fallback");
        return;
      }
      if (body.success === false && body.message) {
        setOutput(`${body.message}\n\n${text}`);
      } else {
        setOutput(text);
      }
      setProvider(body.provider ?? "fallback");
    } catch {
      setOutput("حدث خطأ غير متوقع أثناء الاتصال بالخادم.");
      setProvider("fallback");
    } finally {
      setBusy(false);
    }
  }

  async function copyResult() {
    if (!output) return;
    try {
      await navigator.clipboard.writeText(output);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">المساعد الذكي</h2>
        <p className="text-sm text-muted">
          تلخيص، اقتراح ردود، صياغة بريد رسمي، ونسخ حملات — عبر{" "}
          <strong className="font-medium text-foreground">Ollama محلي</strong> (النصوص لا
          تغادر جهازك).
        </p>
        {ollamaHealth && (
          <p className="mt-2 text-xs text-muted">
            المزود المضبوط: {ollamaHealth.provider}
            {ollamaHealth.ollama !== "disabled" && (
              <>
                {" "}
                — Ollama:{" "}
                <span
                  className={
                    ollamaHealth.ollama === "ok" ? "text-emerald-600" : "text-amber-600"
                  }
                >
                  {ollamaHealth.ollama === "ok" ? "متصل" : "غير متصل"}
                </span>
                {" "}
                — النموذج: {ollamaHealth.model}
              </>
            )}
          </p>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground">المهمة</label>
          <select
            value={task}
            onChange={(e) => setTask(e.target.value)}
            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
          >
            <option value="summarize_message">تلخيص رسالة</option>
            <option value="suggest_reply">اقتراح رد رسمي</option>
            <option value="draft_email">صياغة بريد رسمي</option>
            <option value="campaign_copy">نص حملة</option>
            <option value="extract_tasks">استخراج مهام</option>
            <option value="event_ideas">أفكار مناسبات</option>
            <option value="classify_message">تصنيف تلقائي</option>
            <option value="extract_contacts">استخراج بيانات التواصل</option>
          </select>
        </div>
        <div className="space-y-2 md:col-span-2">
          <label className="text-sm font-medium text-foreground">النص</label>
          <textarea
            value={payload}
            onChange={(e) => setPayload(e.target.value)}
            rows={8}
            className="w-full rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
            dir="rtl"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-6 py-3 text-sm font-semibold text-white shadow-card disabled:opacity-60"
      >
        {busy ? "جارٍ المعالجة..." : "تشغيل"}
      </button>

      {busy && (
        <div className="rounded-2xl border border-border bg-card/50 p-6 text-center text-sm text-muted">
          جارٍ إنشاء النتيجة عبر Ollama المحلي...
        </div>
      )}

      {output && !busy && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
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
            <button
              type="button"
              onClick={() => void copyResult()}
              className="rounded-lg border border-border bg-card px-4 py-2 text-xs font-medium text-foreground hover:bg-muted/30"
            >
              {copied ? "تم النسخ" : "نسخ النتيجة"}
            </button>
          </div>
          <div
            className="rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-foreground shadow-card whitespace-pre-wrap"
            dir="rtl"
          >
            {output}
          </div>
        </div>
      )}
    </div>
  );
}
