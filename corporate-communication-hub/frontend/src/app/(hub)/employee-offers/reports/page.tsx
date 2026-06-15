"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiFetch, LONG_REQUEST_TIMEOUT_MS, parseJson } from "@/lib/api";

type Report = {
  id: string;
  reportType: string;
  periodStart: string;
  periodEnd: string;
  summary: string;
  createdAt: string;
};

export default function EmployeeOffersReportsPage() {
  const [items, setItems] = useState<Report[]>([]);
  const [busy, setBusy] = useState(false);
  const [lastReport, setLastReport] = useState<{ summary: string; generatedJson?: unknown } | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch("/api/v1/employee-offers/reports");
      const body = await parseJson<{ items?: Report[] }>(res);
      setItems(body.items ?? []);
    })();
  }, []);

  async function generate(reportType: "daily" | "weekly") {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch("/api/v1/employee-offers/reports/generate", {
        method: "POST",
        body: JSON.stringify({ reportType }),
        timeoutMs: LONG_REQUEST_TIMEOUT_MS,
      });
      const body = await parseJson<{
        success?: boolean;
        report?: Report & { generatedJson?: unknown };
        generatedJson?: unknown;
        error?: string;
      }>(res);
      if (!body.success) {
        setError(body.error ?? "تعذر إنشاء التقرير");
        return;
      }
      setLastReport({
        summary: body.report?.summary ?? "",
        generatedJson: body.generatedJson ?? body.report?.generatedJson,
      });
      const listRes = await apiFetch("/api/v1/employee-offers/reports");
      const listBody = await parseJson<{ items?: Report[] }>(listRes);
      setItems(listBody.items ?? []);
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6" dir="rtl">
      <div>
        <Link href="/employee-offers" className="text-sm text-brand hover:underline">
          ← العودة
        </Link>
        <h2 className="mt-2 text-2xl font-bold">تقارير عروض الموظفين</h2>
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => void generate("daily")}
          className="rounded-xl bg-brand px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
        >
          تقرير يومي
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void generate("weekly")}
          className="rounded-xl border border-border bg-card px-5 py-2 text-sm font-medium disabled:opacity-60"
        >
          تقرير أسبوعي
        </button>
      </div>

      {error && <p className="text-sm text-red-600">{error}</p>}

      {lastReport && (
        <div className="rounded-2xl border border-border bg-card p-6">
          <h3 className="mb-3 font-semibold">آخر تقرير مُنشأ</h3>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">{lastReport.summary}</p>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="font-semibold">التقارير السابقة</h3>
        {items.map((r) => (
          <article key={r.id} className="rounded-xl border border-border bg-card p-4 text-sm">
            <div className="flex justify-between text-xs text-muted">
              <span>{r.reportType === "daily" ? "يومي" : "أسبوعي"}</span>
              <span>{new Date(r.createdAt).toLocaleString("ar-SA")}</span>
            </div>
            <p className="mt-2 line-clamp-4 whitespace-pre-wrap">{r.summary}</p>
          </article>
        ))}
        {!items.length && <p className="text-muted">لا تقارير بعد</p>}
      </div>
    </div>
  );
}
