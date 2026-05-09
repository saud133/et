"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

type DashboardData = {
  inboundToday: number;
  outboundToday: number;
  offersApprox: number;
  activeCampaigns: number;
  pendingTasks: number;
  upcomingEvents: Array<{ id: string; name: string; startDate: string; status: string }>;
  recentReports: Array<{ id: string; title: string; period: string; generatedAt: string }>;
  weeklyStats: {
    inboundByDay: Array<{ date: string; count: number }>;
    outboundByDay: Array<{ date: string; count: number }>;
  };
  deliveryPending: number;
  topCategories: Array<{ category: string; count: number }>;
};

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch("/api/v1/dashboard");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) {
        const body = await parseJson<{ error?: string }>(res);
        setError(body.error ?? "تعذر تحميل لوحة التحكم");
        return;
      }
      setData(await parseJson<DashboardData>(res));
    })();
  }, [router]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data) {
    return <div className="text-sm text-muted">جارٍ تحميل البيانات...</div>;
  }

  const statCards = [
    { label: "الوارد اليوم", value: data.inboundToday, hint: "رسائل مستقبلة اليوم" },
    { label: "الصادر اليوم", value: data.outboundToday, hint: "مراسلات مرسلة اليوم" },
    { label: "عروض تقريبية", value: data.offersApprox, hint: "تصنيف عروض الشركات" },
    { label: "حملات نشطة", value: data.activeCampaigns, hint: "حملات مجدولة أو قيد التشغيل" },
    { label: "مهام معلقة", value: data.pendingTasks, hint: "رسائل تحتاج متابعة" },
    { label: "إرسال معلق", value: data.deliveryPending, hint: "في الطابور أو بانتظار الإرسال" },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-sm text-muted">نظرة عامة على أداء الاتصال المؤسسي اليوم</p>
          <h2 className="mt-1 text-2xl font-bold text-foreground">لوحة القيادة</h2>
        </div>
        <Link
          href="/inbox"
          className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-4 py-2 text-sm font-semibold text-white shadow-card"
        >
          فتح الوارد
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {statCards.map((c) => (
          <div key={c.label} className="rounded-2xl border border-border bg-card p-5 shadow-card">
            <div className="text-xs text-muted">{c.hint}</div>
            <div className="mt-3 flex items-end justify-between gap-3">
              <div>
                <div className="text-sm font-medium text-foreground">{c.label}</div>
                <div className="mt-2 text-3xl font-bold tracking-tight text-foreground">{c.value}</div>
              </div>
              <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-brand/25 to-brand-2/20" />
            </div>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">مناسبات قادمة</h3>
            <Link href="/campaigns" className="text-sm text-brand hover:underline">
              إدارة الحملات
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {data.upcomingEvents.length === 0 ? (
              <div className="text-sm text-muted">لا توجد مناسبات مسجلة خلال الفترة الحالية.</div>
            ) : (
              data.upcomingEvents.map((e) => (
                <div key={e.id} className="flex items-center justify-between rounded-xl bg-foreground/5 px-4 py-3">
                  <div>
                    <div className="font-medium text-foreground">{e.name}</div>
                    <div className="text-xs text-muted">
                      {new Date(e.startDate).toLocaleDateString("ar-SA")} — {e.status}
                    </div>
                  </div>
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">قريبًا</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold text-foreground">تقارير حديثة</h3>
            <Link href="/reports" className="text-sm text-brand hover:underline">
              مركز التقارير
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {data.recentReports.length === 0 ? (
              <div className="text-sm text-muted">لا توجد تقارير بعد — أنشئ تقريرًا أسبوعيًا أو شهريًا.</div>
            ) : (
              data.recentReports.map((r) => (
                <div key={r.id} className="rounded-xl bg-foreground/5 px-4 py-3">
                  <div className="font-medium text-foreground">{r.title}</div>
                  <div className="mt-1 text-xs text-muted">
                    {r.period} — {new Date(r.generatedAt).toLocaleString("ar-SA")}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="text-lg font-semibold text-foreground">نشاط أسبوعي — الوارد</h3>
          <div className="mt-4 flex h-40 items-end gap-2">
            {data.weeklyStats.inboundByDay.map((d) => (
              <div key={d.date} className="flex flex-1 flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-lg bg-gradient-to-t from-brand to-brand-2"
                  style={{ height: `${Math.min(100, 12 + d.count * 10)}px` }}
                />
                <div className="text-[10px] text-muted">{new Date(d.date).toLocaleDateString("ar-SA", { weekday: "short" })}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
          <h3 className="text-lg font-semibold text-foreground">أكثر التصنيفات ظهورًا</h3>
          <div className="mt-4 space-y-3">
            {data.topCategories.map((c) => (
              <div key={c.category} className="flex items-center justify-between rounded-xl bg-foreground/5 px-4 py-3">
                <div className="text-sm font-medium text-foreground">{c.category}</div>
                <div className="text-sm font-semibold text-muted">{c.count}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
