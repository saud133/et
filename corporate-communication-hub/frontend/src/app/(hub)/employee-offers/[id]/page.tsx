"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";
import {
  CONTACT_METHOD_LABELS,
  OFFER_CATEGORY_LABELS,
  OFFER_PRIORITY_LABELS,
  OFFER_STATUS_LABELS,
} from "@/lib/employee-offers-labels";

type ContactLog = {
  id: string;
  contactMethod: string;
  contactDate: string;
  summary: string;
  nextAction?: string | null;
  nextActionDate?: string | null;
};

type OfferDetail = {
  id: string;
  providerName: string;
  offerTitle: string;
  description: string;
  category: string;
  status: string;
  negotiationPriority: string;
  discountText?: string | null;
  discountPercent?: number | null;
  city?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
  websiteUrl?: string | null;
  notes?: string | null;
  contactLogs: ContactLog[];
};

export default function EmployeeOfferDetailPage() {
  const params = useParams();
  const id = String(params.id ?? "");
  const [item, setItem] = useState<OfferDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [logForm, setLogForm] = useState({
    contactMethod: "phone",
    contactDate: new Date().toISOString().slice(0, 16),
    summary: "",
    nextAction: "",
    nextActionDate: "",
  });

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/v1/employee-offers/${id}`);
    const body = await parseJson<{ success?: boolean; item?: OfferDetail; error?: string }>(res);
    if (!res.ok || !body.item) {
      setError(body.error ?? "غير موجود");
      return;
    }
    setItem(body.item);
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  async function updateStatus(status: string) {
    await apiFetch(`/api/v1/employee-offers/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    void load();
  }

  async function addLog(e: React.FormEvent) {
    e.preventDefault();
    await apiFetch(`/api/v1/employee-offers/${id}/contact-logs`, {
      method: "POST",
      body: JSON.stringify(logForm),
    });
    setLogForm({ ...logForm, summary: "", nextAction: "" });
    void load();
  }

  if (error) {
    return <p className="text-red-600">{error}</p>;
  }
  if (!item) {
    return <p className="text-muted">جارٍ التحميل...</p>;
  }

  return (
    <div className="space-y-6" dir="rtl">
      <Link href="/employee-offers" className="text-sm text-brand hover:underline">
        ← العودة للقائمة
      </Link>
      <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
        <h2 className="text-2xl font-bold">{item.providerName}</h2>
        <p className="mt-1 text-lg text-muted">{item.offerTitle}</p>
        <p className="mt-4 whitespace-pre-wrap text-sm">{item.description}</p>
        <dl className="mt-6 grid gap-2 text-sm md:grid-cols-2">
          <div>
            <dt className="text-muted">التصنيف</dt>
            <dd>{OFFER_CATEGORY_LABELS[item.category]}</dd>
          </div>
          <div>
            <dt className="text-muted">الحالة</dt>
            <dd>{OFFER_STATUS_LABELS[item.status]}</dd>
          </div>
          <div>
            <dt className="text-muted">الأولوية</dt>
            <dd>{OFFER_PRIORITY_LABELS[item.negotiationPriority]}</dd>
          </div>
          {item.city && (
            <div>
              <dt className="text-muted">المدينة</dt>
              <dd>{item.city}</dd>
            </div>
          )}
          {item.discountText && (
            <div>
              <dt className="text-muted">الخصم</dt>
              <dd>{item.discountText}</dd>
            </div>
          )}
          {item.contactPhone && (
            <div>
              <dt className="text-muted">هاتف</dt>
              <dd dir="ltr">{item.contactPhone}</dd>
            </div>
          )}
          {item.contactEmail && (
            <div>
              <dt className="text-muted">بريد</dt>
              <dd dir="ltr">{item.contactEmail}</dd>
            </div>
          )}
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {["contacted", "negotiating", "approved", "rejected"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => void updateStatus(s)}
              className="rounded-lg border border-border px-3 py-1 text-xs"
            >
              {OFFER_STATUS_LABELS[s]}
            </button>
          ))}
        </div>
        {item.notes && (
          <p className="mt-4 rounded-lg bg-muted/20 p-3 text-sm">
            <strong>ملاحظات:</strong> {item.notes}
          </p>
        )}
      </div>

      <div className="rounded-2xl border border-border bg-card p-6">
        <h3 className="mb-4 font-semibold">سجل التواصل</h3>
        <ul className="mb-6 space-y-3">
          {item.contactLogs.map((log) => (
            <li key={log.id} className="rounded-lg border border-border/60 p-3 text-sm">
              <div className="text-xs text-muted">
                {CONTACT_METHOD_LABELS[log.contactMethod]} —{" "}
                {new Date(log.contactDate).toLocaleString("ar-SA")}
              </div>
              <p className="mt-1">{log.summary}</p>
              {log.nextAction && (
                <p className="mt-1 text-brand">
                  التالي: {log.nextAction}
                  {log.nextActionDate
                    ? ` (${new Date(log.nextActionDate).toLocaleDateString("ar-SA")})`
                    : ""}
                </p>
              )}
            </li>
          ))}
          {!item.contactLogs.length && <li className="text-muted">لا سجلات بعد</li>}
        </ul>
        <form onSubmit={(e) => void addLog(e)} className="space-y-3 border-t border-border pt-4">
          <h4 className="text-sm font-medium">إضافة سجل</h4>
          <select
            value={logForm.contactMethod}
            onChange={(e) => setLogForm({ ...logForm, contactMethod: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {Object.entries(CONTACT_METHOD_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
          <input
            type="datetime-local"
            value={logForm.contactDate}
            onChange={(e) => setLogForm({ ...logForm, contactDate: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <textarea
            required
            placeholder="ملخص التواصل"
            value={logForm.summary}
            onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
            rows={3}
          />
          <input
            placeholder="الإجراء التالي"
            value={logForm.nextAction}
            onChange={(e) => setLogForm({ ...logForm, nextAction: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
          />
          <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm text-white">
            حفظ السجل
          </button>
        </form>
      </div>
    </div>
  );
}
