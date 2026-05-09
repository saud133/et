"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

type OutRow = {
  id: string;
  channel: string;
  subject?: string | null;
  deliveryStatus: string;
  createdAt: string;
};

type ListResponse = { items: OutRow[]; total: number };

export default function OutboxPage() {
  const router = useRouter();
  const [rows, setRows] = useState<OutRow[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [channel, setChannel] = useState("EMAIL");
  const [subject, setSubject] = useState("تحية وتنسيق موعد");
  const [body, setBody] = useState("تحية طيبة،\nنود تنسيق موعدًا للمتابعة خلال الأسبوع الحالي.\nمع الشكر.");
  const [recipients, setRecipients] = useState("partner@example.com");

  const refresh = useCallback(async () => {
    const res = await apiFetch("/api/v1/outbox");
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (!res.ok) {
      const body = await parseJson<{ error?: string }>(res);
      setError(body.error ?? "تعذر تحميل الصادر");
      return;
    }
    const data = await parseJson<ListResponse>(res);
    setRows(data.items);
    setTotal(data.total);
  }, [router]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const recipientList = useMemo(
    () =>
      recipients
        .split(/[\n,;]/g)
        .map((s) => s.trim())
        .filter(Boolean),
    [recipients],
  );

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch("/api/v1/outbox", {
        method: "POST",
        body: JSON.stringify({
          channel,
          subject,
          body,
          recipients: recipientList,
        }),
      });
      if (!res.ok) {
        const body = await parseJson<{ error?: string }>(res);
        setError(body.error ?? "تعذر إنشاء المراسلة");
        return;
      }
      setSubject("تحية وتنسيق موعد");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-foreground">الصادر</h2>
        <p className="text-sm text-muted">
          إنشاء مراسلات عبر قنوات متعددة مع قوالب وسجل إرسال وحالات تسليم — يتطلب ضبط التكاملات للقنوات الخارجية.
        </p>
      </div>

      <form onSubmit={send} className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-foreground">القناة</label>
            <select
              value={channel}
              onChange={(e) => setChannel(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            >
              <option value="EMAIL">بريد إلكتروني</option>
              <option value="SMS">رسائل SMS</option>
              <option value="WHATSAPP">واتساب</option>
              <option value="OFFICIAL_LETTER">خطاب رسمي</option>
              <option value="INVITATION">دعوة</option>
              <option value="INTERNAL_BULLETIN">نشرة داخلية</option>
            </select>
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-foreground">العنوان</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-foreground">المستلمون (افصل بينهم بفاصلة أو سطر جديد)</label>
            <textarea
              value={recipients}
              onChange={(e) => setRecipients(e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            />
          </div>
          <div className="space-y-2 md:col-span-2">
            <label className="text-sm font-medium text-foreground">المحتوى</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={8}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground"
            />
          </div>
        </div>
        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        <div className="mt-6 flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-gradient-to-l from-brand to-brand-2 px-6 py-3 text-sm font-semibold text-white shadow-card disabled:opacity-60"
          >
            {busy ? "جارٍ الإرسال..." : "إرسال عبر الطابور"}
          </button>
          <div className="text-xs text-muted">
            للبريد الفعلي عبر SMTP، اضبط تكامل Gmail أو Microsoft 365 من لوحة الإدارة.
          </div>
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-card">
        <div className="border-b border-border px-4 py-3 text-sm font-semibold text-foreground">سجل الإرسال</div>
        <table className="w-full text-right text-sm">
          <thead className="bg-foreground/5 text-xs text-muted">
            <tr>
              <th className="px-4 py-3 font-medium">القناة</th>
              <th className="px-4 py-3 font-medium">العنوان</th>
              <th className="px-4 py-3 font-medium">الحالة</th>
              <th className="px-4 py-3 font-medium">التاريخ</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="border-t border-border hover:bg-foreground/5">
                <td className="px-4 py-3 text-muted">{r.channel}</td>
                <td className="px-4 py-3 font-medium text-foreground">{r.subject ?? "—"}</td>
                <td className="px-4 py-3 text-muted">{r.deliveryStatus}</td>
                <td className="px-4 py-3 text-muted">{new Date(r.createdAt).toLocaleString("ar-SA")}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="border-t border-border px-4 py-3 text-xs text-muted">إجمالي السجلات: {total}</div>
      </div>
    </div>
  );
}
