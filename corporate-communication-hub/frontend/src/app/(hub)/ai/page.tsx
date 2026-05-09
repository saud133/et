"use client";

import { useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

export default function AiPage() {
  const [task, setTask] = useState("summarize_message");
  const [payload, setPayload] = useState("مرحبًا، نود الاستفسار عن موعد تسليم المشروع وآلية المتابعة الأسبوعية.");
  const [output, setOutput] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setOutput(null);
    try {
      const res = await apiFetch("/api/v1/ai/run", {
        method: "POST",
        body: JSON.stringify({ task, payload }),
      });
      const body = await parseJson<{ output?: string; error?: string }>(res);
      if (!res.ok) {
        setOutput(body.error ?? "تعذر تشغيل المساعد");
        return;
      }
      setOutput(body.output ?? "");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">المساعد الذكي</h2>
        <p className="text-sm text-muted">تلخيص، اقتراح ردود، صياغة بريد رسمي، ونسخ حملات — عبر طبقة AI منفصلة.</p>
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
            <option value="suggest_reply">اقتراح رد</option>
            <option value="draft_email">صياغة بريد رسمي</option>
            <option value="campaign_copy">نص حملة</option>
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

      {output && (
        <div className="rounded-2xl border border-border bg-card p-6 text-sm leading-relaxed text-foreground shadow-card">
          {output}
        </div>
      )}
    </div>
  );
}
