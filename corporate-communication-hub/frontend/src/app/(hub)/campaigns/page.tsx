"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

type Campaign = {
  id: string;
  name: string;
  status: string;
  startDate: string;
  endDate: string;
};

export default function CampaignsPage() {
  const router = useRouter();
  const [items, setItems] = useState<Campaign[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch("/api/v1/campaigns");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) {
        const body = await parseJson<{ error?: string }>(res);
        setError(body.error ?? "تعذر تحميل الحملات");
        return;
      }
      const data = await parseJson<{ items: Campaign[] }>(res);
      setItems(data.items);
    })();
  }, [router]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">الحملات والمناسبات</h2>
        <p className="text-sm text-muted">
          خطط لرمضان والعيد واليوم الوطني وإطلاق الخدمات — مع متابعة الأداء وحالة الحملة.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {items.map((c) => (
          <div key={c.id} className="rounded-2xl border border-border bg-card p-6 shadow-card">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-lg font-semibold text-foreground">{c.name}</div>
                <div className="mt-2 text-xs text-muted">
                  من {new Date(c.startDate).toLocaleDateString("ar-SA")} إلى{" "}
                  {new Date(c.endDate).toLocaleDateString("ar-SA")}
                </div>
              </div>
              <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-semibold text-brand">{c.status}</span>
            </div>
          </div>
        ))}
      </div>

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted">
          لا توجد حملات بعد — أنشئ حملة من واجهة API أو عبر الإدارة القادمة.
        </div>
      ) : null}
    </div>
  );
}
