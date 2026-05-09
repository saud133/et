"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { setCsrfToken } from "@/lib/csrf";

type Org = { id: string; name: string };

export default function SelectOrganizationPage() {
  const router = useRouter();
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem("cch.orgs");
    if (!raw) {
      router.replace("/login");
      return;
    }
    try {
      setOrgs(JSON.parse(raw) as Org[]);
    } catch {
      router.replace("/login");
    }
  }, [router]);

  async function pick(id: string) {
    setLoadingId(id);
    setError(null);
    try {
      const res = await apiFetch("/api/v1/auth/select-organization", {
        method: "POST",
        body: JSON.stringify({ organizationId: id }),
      });
      const data = (await res.json()) as { csrfToken?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "تعذر اختيار المؤسسة");
        return;
      }
      if (data.csrfToken) setCsrfToken(data.csrfToken);
      sessionStorage.removeItem("cch.orgs");
      router.replace("/dashboard");
    } catch {
      setError("حدث خطأ غير متوقع");
    } finally {
      setLoadingId(null);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-lg rounded-[28px] border border-border bg-card p-8 shadow-card">
        <h1 className="text-xl font-bold text-foreground">اختر المؤسسة</h1>
        <p className="mt-2 text-sm text-muted">لديك أكثر من مؤسسة مرتبطة بحسابك.</p>
        <div className="mt-6 space-y-3">
          {orgs.map((o) => (
            <button
              key={o.id}
              type="button"
              onClick={() => void pick(o.id)}
              disabled={loadingId !== null}
              className="flex w-full items-center justify-between rounded-xl border border-border bg-background px-4 py-3 text-right text-sm font-medium text-foreground transition hover:bg-foreground/5 disabled:opacity-60"
            >
              <span>{o.name}</span>
              {loadingId === o.id ? <span className="text-xs text-muted">جارٍ التحميل...</span> : null}
            </button>
          ))}
        </div>
        {error && (
          <div className="mt-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
