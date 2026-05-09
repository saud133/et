"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiFetch, parseJson, onLogoutCleanup } from "@/lib/api";
import { setCsrfToken } from "@/lib/csrf";

type LoginResponse =
  | {
      ok: true;
      csrfToken: string;
      user: unknown;
    }
  | {
      needsOrganizationPick: true;
      organizations: { id: string; name: string }[];
      csrfToken: string;
    }
  | { error?: string };

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@al-afaq.local");
  const [password, setPassword] = useState("Password123!");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    onLogoutCleanup();

    try {
      const res = await apiFetch("/api/v1/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      const data = await parseJson<LoginResponse>(res);
      if (!res.ok) {
        setError((data as { error?: string }).error ?? "فشل تسجيل الدخول");
        return;
      }

      if ("needsOrganizationPick" in data && data.needsOrganizationPick) {
        setCsrfToken(data.csrfToken);
        sessionStorage.setItem(
          "cch.orgs",
          JSON.stringify(data.organizations ?? []),
        );
        router.push("/select-organization");
        return;
      }

      if ("csrfToken" in data && typeof data.csrfToken === "string") {
        setCsrfToken(data.csrfToken);
      }
      router.push("/dashboard");
    } catch {
      setError("حدث خطأ غير متوقع");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-b from-background via-background to-brand/10 px-4">
      <div className="w-full max-w-md rounded-[28px] border border-border bg-card p-8 shadow-card">
        <div className="mb-8 space-y-2 text-center">
          <div className="mx-auto mb-4 h-12 w-12 rounded-2xl bg-gradient-to-br from-brand to-brand-2 shadow-card" />
          <h1 className="text-2xl font-bold text-foreground">تسجيل الدخول</h1>
          <p className="text-sm text-muted">مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية</p>
        </div>

        <form className="space-y-4" onSubmit={onSubmit}>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground" htmlFor="email">
              البريد الإلكتروني
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none ring-brand/30 focus:ring-2"
              required
            />
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-foreground" htmlFor="password">
              كلمة المرور
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none ring-brand/30 focus:ring-2"
              required
            />
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center rounded-xl bg-gradient-to-l from-brand to-brand-2 px-4 py-3 text-sm font-semibold text-white shadow-card transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "جارٍ الدخول..." : "دخول"}
          </button>
        </form>

        <div className="mt-6 text-center text-sm text-muted">
          <Link href="/" className="text-brand hover:underline">
            العودة للصفحة الرئيسية
          </Link>
        </div>
      </div>
    </div>
  );
}
