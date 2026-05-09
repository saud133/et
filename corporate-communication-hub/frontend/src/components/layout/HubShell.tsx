"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { AppShell } from "./AppShell";

const titles: Record<string, string> = {
  "/dashboard": "لوحة التحكم",
  "/inbox": "الوارد",
  "/outbox": "الصادر",
  "/campaigns": "الحملات والمناسبات",
  "/brochures": "البروشورات والتصاميم",
  "/reports": "التقارير الذكية",
  "/archive": "الأرشيف",
  "/ai": "المساعد الذكي",
};

export function HubShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const title = titles[pathname] ?? "مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية";
  return <AppShell title={title}>{children}</AppShell>;
}
