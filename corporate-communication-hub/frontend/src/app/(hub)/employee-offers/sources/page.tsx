"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";
import {
  OFFER_CATEGORY_LABELS,
  SOURCE_TYPE_LABELS,
} from "@/lib/employee-offers-labels";

type Source = {
  id: string;
  name: string;
  url: string;
  sourceType: string;
  defaultCategory: string;
  city?: string | null;
  enabled: boolean;
  lastScannedAt?: string | null;
  lastScanStatus?: string | null;
  lastScanError?: string | null;
  lastFoundCount: number;
};

const SOURCE_TYPES = Object.keys(SOURCE_TYPE_LABELS);
const CATEGORIES = Object.keys(OFFER_CATEGORY_LABELS);

export default function EmployeeOfferSourcesPage() {
  const [items, setItems] = useState<Source[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    url: "",
    sourceType: "website",
    defaultCategory: "other",
    city: "",
    enabled: true,
  });

  const load = useCallback(async () => {
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers/sources");
    const body = await parseJson<{ success?: boolean; items?: Source[]; error?: string }>(res);
    if (!res.ok) {
      setError(body.error ?? "تعذر تحميل المصادر");
      return;
    }
    setItems(body.items ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers/sources", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        city: form.city.trim() || null,
      }),
    });
    const body = await parseJson<{ error?: string }>(res);
    setSaving(false);
    if (!res.ok) {
      setError(body.error ?? "تعذر إضافة المصدر");
      return;
    }
    setForm({
      name: "",
      url: "",
      sourceType: "website",
      defaultCategory: "other",
      city: "",
      enabled: true,
    });
    await load();
  }

  async function toggleEnabled(source: Source) {
    await apiFetch(`/api/v1/employee-offers/sources/${source.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !source.enabled }),
    });
    await load();
  }

  async function removeSource(id: string) {
    if (!confirm("حذف هذا المصدر؟")) return;
    await apiFetch(`/api/v1/employee-offers/sources/${id}`, { method: "DELETE" });
    await load();
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">مصادر الرصد</h2>
          <p className="text-sm text-muted">إدارة مواقع وصفحات يُرصد منها العروض تلقائيًا</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/employee-offers/scan-results"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            نتائج الرصد
          </Link>
          <Link href="/employee-offers" className="text-sm text-brand hover:underline self-center">
            ← العودة للعروض
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-2xl border border-border bg-card p-6 space-y-4"
      >
        <h3 className="font-semibold text-foreground">إضافة مصدر</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm">
            <span className="text-muted">اسم المصدر</span>
            <input
              required
              className="mt-1 w-full rounded-lg border border-border px-3 py-2"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted">الرابط URL</span>
            <input
              required
              type="url"
              className="mt-1 w-full rounded-lg border border-border px-3 py-2"
              value={form.url}
              onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))}
            />
          </label>
          <label className="block text-sm">
            <span className="text-muted">نوع المصدر</span>
            <select
              className="mt-1 w-full rounded-lg border border-border px-3 py-2"
              value={form.sourceType}
              onChange={(e) => setForm((f) => ({ ...f, sourceType: e.target.value }))}
            >
              {SOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {SOURCE_TYPE_LABELS[t]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-muted">التصنيف الافتراضي</span>
            <select
              className="mt-1 w-full rounded-lg border border-border px-3 py-2"
              value={form.defaultCategory}
              onChange={(e) => setForm((f) => ({ ...f, defaultCategory: e.target.value }))}
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {OFFER_CATEGORY_LABELS[c]}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm">
            <span className="text-muted">المدينة (اختياري)</span>
            <input
              className="mt-1 w-full rounded-lg border border-border px-3 py-2"
              value={form.city}
              onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))}
            />
          </label>
          <label className="flex items-center gap-2 text-sm self-end pb-2">
            <input
              type="checkbox"
              checked={form.enabled}
              onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
            />
            مفعّل للرصد
          </label>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          {saving ? "جاري الحفظ…" : "إضافة المصدر"}
        </button>
      </form>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="p-3 text-right">المصدر</th>
              <th className="p-3 text-right">النوع</th>
              <th className="p-3 text-right">آخر رصد</th>
              <th className="p-3 text-right">الحالة</th>
              <th className="p-3 text-right">عروض</th>
              <th className="p-3 text-right">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id} className="border-b border-border/60">
                <td className="p-3">
                  <div className="font-medium">{row.name}</div>
                  <a
                    href={row.url}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-brand hover:underline break-all"
                  >
                    {row.url}
                  </a>
                </td>
                <td className="p-3">{SOURCE_TYPE_LABELS[row.sourceType] ?? row.sourceType}</td>
                <td className="p-3 text-muted">
                  {row.lastScannedAt
                    ? new Date(row.lastScannedAt).toLocaleString("ar-SA")
                    : "—"}
                </td>
                <td className="p-3">
                  {row.enabled ? (
                    <span
                      className={
                        row.lastScanStatus === "ok"
                          ? "text-green-700"
                          : row.lastScanStatus === "failed"
                            ? "text-red-700"
                            : "text-muted"
                      }
                    >
                      {row.lastScanStatus ?? "لم يُرصد بعد"}
                    </span>
                  ) : (
                    <span className="text-muted">معطّل</span>
                  )}
                  {row.lastScanError && (
                    <p
                      className="text-xs text-red-600 mt-1 max-w-xs truncate"
                      title={row.lastScanError}
                    >
                      {row.lastScanError}
                    </p>
                  )}
                </td>
                <td className="p-3">{row.lastFoundCount}</td>
                <td className="p-3 space-x-2 space-x-reverse">
                  <button
                    type="button"
                    className="text-brand hover:underline"
                    onClick={() => void toggleEnabled(row)}
                  >
                    {row.enabled ? "تعطيل" : "تفعيل"}
                  </button>
                  <button
                    type="button"
                    className="text-red-600 hover:underline mr-2"
                    onClick={() => void removeSource(row.id)}
                  >
                    حذف
                  </button>
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted">
                  لا توجد مصادر بعد — أضف رابطًا للبدء
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
