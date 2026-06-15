"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";
import { OFFER_CATEGORY_LABELS, OFFER_PRIORITY_LABELS } from "@/lib/employee-offers-labels";

export default function NewEmployeeOfferPage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    providerName: "",
    category: "other",
    offerTitle: "",
    description: "",
    discountPercent: "",
    discountText: "",
    city: "",
    contactPhone: "",
    contactEmail: "",
    negotiationPriority: "medium",
    notes: "",
  });

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await apiFetch("/api/v1/employee-offers", {
      method: "POST",
      body: JSON.stringify({
        ...form,
        discountPercent: form.discountPercent ? Number(form.discountPercent) : null,
      }),
    });
    const body = await parseJson<{ success?: boolean; error?: string; item?: { id: string } }>(res);
    setBusy(false);
    if (!res.ok || !body.success) {
      setError(body.error ?? "تعذر الحفظ");
      return;
    }
    if (body.item?.id) router.push(`/employee-offers/${body.item.id}`);
    else router.push("/employee-offers");
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6" dir="rtl">
      <div>
        <Link href="/employee-offers" className="text-sm text-brand hover:underline">
          ← العودة
        </Link>
        <h2 className="mt-2 text-2xl font-bold">إضافة عرض يدوي</h2>
      </div>
      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4 rounded-2xl border border-border bg-card p-6">
        <Field label="اسم الجهة" required>
          <input
            required
            value={form.providerName}
            onChange={(e) => setForm({ ...form, providerName: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
          />
        </Field>
        <Field label="التصنيف">
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
          >
            {Object.entries(OFFER_CATEGORY_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>
        <Field label="عنوان العرض" required>
          <input
            required
            value={form.offerTitle}
            onChange={(e) => setForm({ ...form, offerTitle: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
          />
        </Field>
        <Field label="الوصف" required>
          <textarea
            required
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
          />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="نسبة الخصم %">
            <input
              type="number"
              value={form.discountPercent}
              onChange={(e) => setForm({ ...form, discountPercent: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </Field>
          <Field label="نص الخصم">
            <input
              value={form.discountText}
              onChange={(e) => setForm({ ...form, discountText: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              dir="rtl"
            />
          </Field>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="المدينة">
            <input
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
              dir="rtl"
            />
          </Field>
          <Field label="الأولوية">
            <select
              value={form.negotiationPriority}
              onChange={(e) => setForm({ ...form, negotiationPriority: e.target.value })}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {Object.entries(OFFER_PRIORITY_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field label="هاتف التواصل">
          <input
            value={form.contactPhone}
            onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="ltr"
          />
        </Field>
        <Field label="البريد">
          <input
            value={form.contactEmail}
            onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="ltr"
          />
        </Field>
        <Field label="ملاحظات">
          <textarea
            rows={2}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            dir="rtl"
          />
        </Field>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-gradient-to-l from-brand to-brand-2 py-3 text-sm font-semibold text-white disabled:opacity-60"
        >
          {busy ? "جارٍ الحفظ..." : "حفظ العرض"}
        </button>
      </form>
    </div>
  );
}

function Field({
  label,
  children,
  required,
}: {
  label: string;
  children: React.ReactNode;
  required?: boolean;
}) {
  return (
    <label className="block space-y-1 text-sm">
      <span className="font-medium text-foreground">
        {label}
        {required ? " *" : ""}
      </span>
      {children}
    </label>
  );
}
