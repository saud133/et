"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Moon, Sun, Bell, LogOut } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { apiFetch, onLogoutCleanup, parseJson } from "@/lib/api";

type NotificationItem = { id: string; title: string; body: string };

export function AppHeader({ title }: { title: string }) {
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    void (async () => {
      const res = await apiFetch("/api/v1/notifications");
      if (!res.ok) return;
      const data = await parseJson<NotificationItem[]>(res);
      setNotifications(data);
    })();
  }, []);

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/80 px-4 backdrop-blur md:px-8">
      <div>
        <div className="text-xs text-muted">مركز الاتصال المؤسسي — النيابة العامة (الشرقية)</div>
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
      </div>
      <div className="flex items-center gap-2">
        <div className="relative">
          <button
            type="button"
            className="relative rounded-xl border border-border bg-card p-2 text-foreground hover:bg-foreground/5"
            aria-label="الإشعارات"
          >
            <Bell className="h-5 w-5" />
            {notifications.length > 0 && (
              <span className="absolute -left-1 -top-1 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                {notifications.length}
              </span>
            )}
          </button>
        </div>
        {mounted && (
          <button
            type="button"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            className="rounded-xl border border-border bg-card p-2 text-foreground hover:bg-foreground/5"
            aria-label="تبديل النمط"
          >
            {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            void (async () => {
              await apiFetch("/api/v1/auth/logout", { method: "POST", body: "{}" });
              onLogoutCleanup();
              router.replace("/login");
            })()
          }
          className="rounded-xl border border-border bg-card p-2 text-foreground hover:bg-foreground/5"
          aria-label="تسجيل الخروج"
        >
          <LogOut className="h-5 w-5" />
        </button>
        <Link
          href="/dashboard"
          className="hidden rounded-xl border border-border bg-card px-3 py-2 text-xs font-semibold text-foreground hover:bg-foreground/5 md:inline-flex"
        >
          لوحة التحكم
        </Link>
      </div>
    </header>
  );
}
