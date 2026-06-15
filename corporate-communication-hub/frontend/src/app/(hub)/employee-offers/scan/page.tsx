"use client";

import Link from "next/link";
import { useState } from "react";
import { apiFetch, LONG_REQUEST_TIMEOUT_MS, parseJson } from "@/lib/api";
import { OFFER_CATEGORY_LABELS, OFFER_PRIORITY_LABELS } from "@/lib/employee-offers-labels";

type Extracted = {
  providerName: string;
  category: string;
  offerTitle: string;
  description: string;
  negotiationPriority: string;
  discountText?: string | null;
  contactPhone?: string | null;
};

export default function EmployeeOffersScanPage() {
  const [text, setText] = useState("");
  const [sourceName, setSourceName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<Extracted[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [provider, setProvider] = useState<string | null>(null);

  async function onAnalyze() {
    setBusy(true);
    setError(null);
    setExtracted([]);
    setSelected(new Set());
    try {
      const res = await apiFetch("/api/v1/employee-offers/scan/manual", {
        method: "POST",
        body: JSON.stringify({ text, sourceName: sourceName || undefined }),
        timeoutMs: LONG_REQUEST_TIMEOUT_MS,
      });
      const body = await parseJson<{
        success?: boolean;
        extracted?: Extracted[];
        message?: string;
        provider?: string;
      }>(res);
      if (!body.extracted?.length) {
        setError(body.message ?? "لم يُستخرج أي عرض — جرّب نصًا أوضح");
      }
      setExtracted(body.extracted ?? []);
      setProvider(body.provider ?? null);
      setSelected(new Set(body.extracted?.map((_, i) => i) ?? []));
    } catch {
      setError("تعذر التحليل — تحقق من Ollama أو أعد المحاولة");
    } finally {
      setBusy(false);
    }
  }

  async function onSaveSelected() {
    const items = [...selected].map((i) => extracted[i]).filter(Boolean);
    if (!items.length) return;
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers/scan/save", {
      method: "POST",
      body: JSON.stringify({ items, sourceName: sourceName || undefined }),
    });
    const body = await parseJson<{ success?: boolean; savedIds?: string[]; error?: string }>(res);
    setBusy(false);
    if (!res.ok || !body.success) {
      setError(body.error ?? "تعذر الحفظ");
      return;
    }
    window.location.href = "/employee-offers";
  }

  function toggle(i: number) {
    const next = new Set(selected);
    if (next.has(i)) next.delete(i);
    else next.add(i);
    setSelected(next);
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <Link href="/employee-offers" className="text-sm text-brand hover:underline">
          ← العودة
        </Link>
        <h2 className="mt-2 text-2xl font-bold">رصد العروض</h2>
        <p className="text-sm text-muted">الصق نتائج بحث أو رسائل أو عروض — التحليل عبر Ollama محلي</p>
      </div>

      <div className="space-y-3 rounded-2xl border border-border bg-card p-6">
        <label className="block text-sm font-medium">مصدر النص (اختياري)</label>
        <input
          value={sourceName}
          onChange={(e) => setSourceName(e.target.value)}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          dir="rtl"
        />
        <label className="block text-sm font-medium">النص</label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={10}
          className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          dir="rtl"
          placeholder="الصق هنا عروض الموظفين، أرقام التواصل، نسب الخصم..."
        />
        <button
          type="button"
          disabled={busy || text.length < 10}
          onClick={() => void onAnalyze()}
          className="rounded-xl bg-brand px-6 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "جارٍ التحليل..." : "تحليل واستخراج العروض"}
        </button>
      </div>

      {provider && (
        <p className="text-xs text-muted">
          المحرك: {provider === "ollama" ? "Ollama محلي" : "وضع بديل"}
        </p>
      )}

      {error && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm">{error}</div>
      )}

      {extracted.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">نتائج الاستخراج ({extracted.length})</h3>
            <button
              type="button"
              disabled={busy || selected.size === 0}
              onClick={() => void onSaveSelected()}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm text-white disabled:opacity-60"
            >
              حفظ المحدد ({selected.size})
            </button>
          </div>
          {extracted.map((item, i) => (
            <label
              key={`${item.providerName}-${i}`}
              className="flex cursor-pointer gap-3 rounded-xl border border-border bg-card p-4"
            >
              <input type="checkbox" checked={selected.has(i)} onChange={() => toggle(i)} className="mt-1" />
              <div className="flex-1 text-sm">
                <div className="font-bold text-foreground">{item.providerName}</div>
                <div className="text-muted">{item.offerTitle}</div>
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  <span>{OFFER_CATEGORY_LABELS[item.category] ?? item.category}</span>
                  <span>{OFFER_PRIORITY_LABELS[item.negotiationPriority] ?? item.negotiationPriority}</span>
                  {item.discountText && <span>{item.discountText}</span>}
                  {item.contactPhone && <span dir="ltr">{item.contactPhone}</span>}
                </div>
              </div>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
