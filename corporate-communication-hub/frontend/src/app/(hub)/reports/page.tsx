"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

type ReportRow = { id: string; title: string; period: string; generatedAt: string };

export default function ReportsPage() {
  const router = useRouter();
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    const res = await apiFetch("/api/v1/reports");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (!res.ok) {
      const body = await parseJson<{ error?: string }>(res);
      setError(body.error ?? "تعذر تحميل التقارير");
      return;
    }
    setRows(await parseJson<ReportRow[]>(res));
  }, [router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  async function generate() {
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch("/api/v1/reports/generate", {
        method: "POST",
        body: JSON.stringify({
          period: "WEEKLY",
          title: `تقرير أسبوعي — ${new Date().toLocaleDateString("ar-SA")}`,
        }),
      });
      if (!res.ok) {
        const body = await parseJson<{ error?: string }>(res);
        setError(body.error ?? "تعذر إنشاء التقرير");
        return;
      }
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">التقارير الذكية</h2>
          <p className="text-sm text-muted">تقارير يومية/أسبوعية/شهرية مع تصدير PDF وExcel.</p>
        </div>
        <button
          type="button"
          onClick={() => void generate()}
          disabled={busy}
          className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-5 py-2 text-sm font-semibold text-white shadow-card disabled:opacity-60"
        >
          {busy ? "جارٍ التوليد..." : "توليد تقرير أسبوعي"}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <table className="w-full text-right text-sm">
          <thead className="bg-foreground/5 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">العنوان</th>
              <th className="px-4 py-3 font-medium">الفترة</th>
              <th className="px-4 py-3 font-medium">تاريخ الإنشاء</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-foreground/5">
                <td className="px-4 py-3 font-medium text-foreground">{r.title}</td>
                <td className="px-4 py-3 text-muted">{r.period}</td>
                <td className="px-4 py-3 text-muted">{new Date(r.generatedAt).toLocaleString("ar-SA")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
