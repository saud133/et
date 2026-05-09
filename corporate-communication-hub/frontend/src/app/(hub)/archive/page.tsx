"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { apiFetch, parseJson } from "@/lib/api";

export default function ArchivePage() {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [data, setData] = useState<unknown>(null);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    setError(null);
    const params = new URLSearchParams();
    if (q.trim()) params.set("q", q.trim());
    const res = await apiFetch(`/api/v1/archive/search?${params.toString()}`);
    if (res.status === 401) {
      router.replace("/login");
      return;
    }
    if (!res.ok) {
      const body = await parseJson<{ error?: string }>(res);
      setError(body.error ?? "تعذر البحث في الأرشيف");
      return;
    }
    setData(await parseJson(res));
  }

  useEffect(() => {
    void search();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold text-foreground">الأرشيف</h2>
        <p className="text-sm text-muted">بحث متقدم مع فلاتر ووسوم للرسائل والحملات والتقارير والتصاميم.</p>
      </div>

      <div className="flex flex-wrap gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="ابحث في الأرشيف..."
          className="min-w-[240px] flex-1 rounded-xl border border-border bg-card px-4 py-3 text-sm text-foreground"
        />
        <button
          type="button"
          onClick={() => void search()}
          className="rounded-xl border border-border bg-card px-5 py-3 text-sm font-semibold text-foreground hover:bg-foreground/5"
        >
          بحث
        </button>
      </div>

      {error && (
        <div className="rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <pre className="overflow-auto rounded-2xl border border-border bg-card p-4 text-xs text-muted">{JSON.stringify(data, null, 2)}</pre>
    </div>
  );
}
