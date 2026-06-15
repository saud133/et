"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, LONG_REQUEST_TIMEOUT_MS, parseJson } from "@/lib/api";

type SourceResult = {
  sourceId: string;
  sourceName: string;
  url: string;
  ok: boolean;
  found: number;
  saved: number;
  error?: string;
  fetchMethod?: string;
  provider?: string;
};

type ScanRun = {
  scanId: string;
  triggerMode: string;
  sourcesTotal: number;
  sourcesOk: number;
  sourcesFailed: number;
  totalFound: number;
  totalSaved: number;
  results: SourceResult[];
  message?: string;
};

type ScanRecord = {
  id: string;
  scanDate: string;
  status: string;
  sourceType: string;
  triggerMode?: string | null;
  totalFound: number;
  totalSaved: number;
  notes?: string | null;
  resultJson?: ScanRun | null;
};

export default function EmployeeOfferScanResultsPage() {
  const [items, setItems] = useState<ScanRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<ScanRun | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers/scan/results?take=25");
    const body = await parseJson<{ success?: boolean; items?: ScanRecord[]; error?: string }>(res);
    if (!res.ok) {
      setError(body.error ?? "تعذر تحميل النتائج");
      return;
    }
    setItems(body.items ?? []);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function runScanNow() {
    setRunning(true);
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers/scan/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      timeoutMs: LONG_REQUEST_TIMEOUT_MS,
    });
    const body = await parseJson<ScanRun & { success?: boolean; error?: string }>(res);
    setRunning(false);
    if (!body.success && body.error) {
      setError(body.error);
      return;
    }
    if (body.scanId) setLastRun(body);
    await load();
  }

  const displayRun = lastRun ?? (items[0]?.resultJson as ScanRun | undefined);

  return (
    <div className="space-y-6" dir="rtl">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">نتائج الرصد</h2>
          <p className="text-sm text-muted">سجل تشغيلات الرصد الآلي من المصادر المحفوظة</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={running}
            onClick={() => void runScanNow()}
            className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
          >
            {running ? "جاري الرصد…" : "تشغيل الرصد الآن"}
          </button>
          <Link
            href="/employee-offers/sources"
            className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-medium self-center"
          >
            المصادر
          </Link>
          <Link href="/employee-offers" className="text-sm text-brand hover:underline self-center">
            ← العودة
          </Link>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {displayRun && (
        <div className="rounded-2xl border border-border bg-card p-6 space-y-3">
          <h3 className="font-semibold">
            آخر تشغيل ({displayRun.triggerMode === "cron" ? "مجدول" : "يدوي"})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <p>
              <span className="text-muted">مصادر: </span>
              {displayRun.sourcesOk}/{displayRun.sourcesTotal} نجح
            </p>
            <p>
              <span className="text-muted">مستخرج: </span>
              {displayRun.totalFound}
            </p>
            <p>
              <span className="text-muted">محفوظ: </span>
              {displayRun.totalSaved}
            </p>
            <p>
              <span className="text-muted">فشل: </span>
              {displayRun.sourcesFailed}
            </p>
          </div>
          {displayRun.message && <p className="text-sm text-amber-700">{displayRun.message}</p>}
          {displayRun.results?.length > 0 && (
            <ul className="space-y-2 text-sm border-t border-border pt-3">
              {displayRun.results.map((r) => (
                <li key={r.sourceId} className="flex flex-wrap gap-2 justify-between">
                  <span className="font-medium">{r.sourceName}</span>
                  <span className={r.ok ? "text-green-700" : "text-red-700"}>
                    {r.ok ? `${r.found} عرض (${r.saved} حفظ)` : r.error ?? "فشل"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-muted">
              <th className="p-3 text-right">التاريخ</th>
              <th className="p-3 text-right">الحالة</th>
              <th className="p-3 text-right">النوع</th>
              <th className="p-3 text-right">مستخرج</th>
              <th className="p-3 text-right">محفوظ</th>
              <th className="p-3 text-right">ملاحظات</th>
            </tr>
          </thead>
          <tbody>
            {items.map((row) => (
              <tr key={row.id} className="border-b border-border/60">
                <td className="p-3">{new Date(row.scanDate).toLocaleString("ar-SA")}</td>
                <td className="p-3">{row.status}</td>
                <td className="p-3">
                  {row.triggerMode === "cron"
                    ? "مجدول"
                    : row.triggerMode === "manual_run"
                      ? "يدوي آلي"
                      : row.sourceType}
                </td>
                <td className="p-3">{row.totalFound}</td>
                <td className="p-3">{row.totalSaved}</td>
                <td className="p-3 text-muted max-w-xs truncate" title={row.notes ?? ""}>
                  {row.notes ?? "—"}
                </td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan={6} className="p-8 text-center text-muted">
                  لا توجد تشغيلات بعد
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
