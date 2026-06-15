"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Archive,
  LayoutDashboard,
  Inbox,
  Send,
  Sparkles,
  Megaphone,
  FileBarChart,
  ImageIcon,
  Gift,
} from "lucide-react";
import clsx from "clsx";

const links = [
  { href: "/dashboard", label: "لوحة التحكم", icon: LayoutDashboard },
  { href: "/inbox", label: "الوارد", icon: Inbox },
  { href: "/outbox", label: "الصادر", icon: Send },
  { href: "/campaigns", label: "الحملات والمناسبات", icon: Megaphone },
  { href: "/brochures", label: "البروشورات", icon: ImageIcon },
  { href: "/employee-offers", label: "عروض الموظفين", icon: Gift },
  { href: "/reports", label: "التقارير", icon: FileBarChart },
  { href: "/archive", label: "الأرشيف", icon: Archive },
  { href: "/ai", label: "المساعد الذكي", icon: Sparkles },
];

export function AppSidebar() {
  const pathname = usePathname();

  return (
    <aside className="hidden min-h-screen w-64 shrink-0 border-l border-border bg-card/80 backdrop-blur lg:block">
      <div className="flex h-16 items-center gap-2 border-b border-border px-5">
        <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-brand to-brand-2 shadow-card" />
        <div className="leading-tight">
          <div className="text-sm font-semibold text-foreground leading-snug">
            مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية
          </div>
          <div className="text-xs text-muted">النيابة العامة — المنطقة الشرقية</div>
        </div>
      </div>
      <nav className="space-y-1 p-3">
        {links.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={clsx(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-sm transition-colors",
                active
                  ? "bg-gradient-to-l from-brand/15 to-brand-2/10 text-foreground"
                  : "text-muted hover:bg-foreground/5 hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4 opacity-80" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
