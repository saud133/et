"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";
import {
  OFFER_CATEGORY_LABELS,
  OFFER_PRIORITY_LABELS,
  OFFER_STATUS_LABELS,
} from "@/lib/employee-offers-labels";

type OfferLead = {
  id: string;
  providerName: string;
  offerTitle: string;
  category: string;
  status: string;
  negotiationPriority: string;
  city?: string | null;
  discountText?: string | null;
  contactPhone?: string | null;
  createdAt: string;
};

type ListResponse = {
  success?: boolean;
  items: OfferLead[];
  total: number;
  stats: {
    new: number;
    highPriority: number;
    negotiating: number;
    approved: number;
  };
};

export default function EmployeeOffersPage() {
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");

  const load = useCallback(async () => {
    setError(null);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (category) params.set("category", category);
    if (status) params.set("status", status);
    if (priority) params.set("priority", priority);
    const res = await apiFetch(`/api/v1/employee-offers?${params.toString()}`);
    const body = await parseJson<ListResponse & { error?: string }>(res);
    if (!res.ok) {
      setError(body.error ?? "تعذر تحميل العروض");
      return;
    }
    setData(body);
  }, [q, category, status, priority]);

  useEffect(() => {
    void load();
  }, [load]);

  const stats = data?.stats;

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">عروض الموظفين</h2>
          <p className="text-sm text-muted">
            رصد العروض والخصومات وإدارة التفاوض مع الجهات
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/employee-offers/sources"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            مصادر الرصد
          </Link>
          <Link
            href="/employee-offers/scan-results"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            نتائج الرصد
          </Link>
          <Link
            href="/employee-offers/scan"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            رصد يدوي
          </Link>
          <Link
            href="/employee-offers/new"
            className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-4 py-2 text-sm font-semibold text-white"
          >
            إضافة عرض
          </Link>
          <Link
            href="/employee-offers/reports"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium"
          >
            التقارير
          </Link>
        </div>
      </div>

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "عروض جديدة", value: stats.new },
            { label: "أولوية عالية", value: stats.highPriority },
            { label: "جاري التفاوض", value: stats.negotiating },
            { label: "معتمدة", value: stats.approved },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl border border-border bg-card p-5 shadow-card">
              <div className="text-2xl font-bold text-brand">{c.value}</div>
              <div className="text-sm text-muted">{c.label}</div>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-3 rounded-2xl border border-border bg-card p-4 md:grid-cols-4">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="بحث..."
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2"
          dir="rtl"
        />
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">كل التصنيفات</option>
          {Object.entries(OFFER_CATEGORY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm"
        >
          <option value="">كل الحالات</option>
          {Object.entries(OFFER_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
          className="rounded-lg border border-border bg-background px-3 py-2 text-sm md:col-span-2"
        >
          <option value="">كل الأولويات</option>
          {Object.entries(OFFER_PRIORITY_LABELS).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg bg-brand/10 px-4 py-2 text-sm font-medium text-brand md:col-span-2"
        >
          تطبيق الفلاتر
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-card">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="p-3 text-right font-medium">الجهة</th>
              <th className="p-3 text-right font-medium">العرض</th>
              <th className="p-3 text-right font-medium">التصنيف</th>
              <th className="p-3 text-right font-medium">الأولوية</th>
              <th className="p-3 text-right font-medium">الحالة</th>
              <th className="p-3 text-right font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {(data?.items ?? []).map((row) => (
              <tr key={row.id} className="border-b border-border/60 hover:bg-foreground/5">
                <td className="p-3 font-medium">{row.providerName}</td>
                <td className="p-3 text-muted">{row.offerTitle}</td>
                <td className="p-3">{OFFER_CATEGORY_LABELS[row.category] ?? row.category}</td>
                <td className="p-3">
                  {OFFER_PRIORITY_LABELS[row.negotiationPriority] ?? row.negotiationPriority}
                </td>
                <td className="p-3">{OFFER_STATUS_LABELS[row.status] ?? row.status}</td>
                <td className="p-3">
                  <Link href={`/employee-offers/${row.id}`} className="text-brand hover:underline">
                    تفاصيل
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!data?.items?.length && !error && (
          <p className="p-8 text-center text-sm text-muted">لا توجد عروض — أضف يدويًا أو استخدم الرصد.</p>
        )}
      </div>
    </div>
  );
}
