"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

type MessageRow = {
  id: string;
  subject: string;
  category: string;
  status: string;
  priority: string;
  createdAt: string;
};

type ListResponse = { items: MessageRow[]; total: number };

const categoryLabel: Record<string, string> = {
  COMPANY_OFFER: "عرض شركة",
  COOPERATION_REQUEST: "طلب تعاون",
  CUSTOMER_MESSAGE: "رسالة عميل",
  EVENT_INVITATION: "دعوة مناسبة",
  COMPLAINT: "شكوى",
  MEDIA_REQUEST: "طلب إعلامي",
  OTHER: "أخرى",
};

export default function InboxPage() {
  const router = useRouter();
  const [data, setData] = useState<ListResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch("/api/v1/inbox/messages");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      if (!res.ok) {
        const body = await parseJson<{ error?: string }>(res);
        setError(body.error ?? "تعذر تحميل الوارد");
        return;
      }
      setData(await parseJson<ListResponse>(res));
    })();
  }, [router]);

  if (error) {
    return (
      <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
        {error}
      </div>
    );
  }

  if (!data) return <div className="text-sm text-muted">جارٍ تحميل الرسائل...</div>;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-foreground">الوارد</h2>
          <p className="text-sm text-muted">إدارة العروض والطلبات والشكاوى والدعوات — مع أولوية وتعيين وأرشفة.</p>
        </div>
        <Link
          href="/outbox"
          className="rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-foreground hover:bg-foreground/5"
        >
          الانتقال للصادر
        </Link>
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <table className="w-full text-right text-sm">
          <thead className="bg-foreground/5 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">الموضوع</th>
              <th className="px-4 py-3 font-medium">التصنيف</th>
              <th className="px-4 py-3 font-medium">الحالة</th>
              <th className="px-4 py-3 font-medium">الأولوية</th>
              <th className="px-4 py-3 font-medium">التاريخ</th>
            </tr>
          </thead>
          <tbody>
            {data.items.map((m) => (
              <tr key={m.id} className="border-t border-border hover:bg-foreground/5">
                <td className="px-4 py-3 font-medium text-foreground">{m.subject}</td>
                <td className="px-4 py-3 text-muted">{categoryLabel[m.category] ?? m.category}</td>
                <td className="px-4 py-3 text-muted">{m.status}</td>
                <td className="px-4 py-3 text-muted">{m.priority}</td>
                <td className="px-4 py-3 text-muted">{new Date(m.createdAt).toLocaleString("ar-SA")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-border px-4 py-3 text-xs text-muted">إجمالي النتائج: {data.total}</div>
      </div>
    </div>
  );
}
