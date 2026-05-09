import Link from "next/link";

export default function HomePage() {
  return (
    <div className="relative overflow-hidden bg-gradient-to-b from-background via-background to-brand/10">
      <div className="mx-auto flex min-h-screen max-w-6xl flex-col justify-center px-6 py-16">
        <div className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs text-muted">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              SaaS متعدد المستأجرين — جاهز للإنتاج
            </div>
            <h1 className="text-balance text-4xl font-bold leading-tight text-foreground md:text-5xl">
              مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية
            </h1>
            <p className="text-lg text-muted">
              نظام متكامل لإدارة الوارد والصادر والحملات والتقارير والأرشفة، مع صلاحيات دقيقة ودعم كامل
              للغة العربية واتجاه RTL.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl bg-gradient-to-l from-brand to-brand-2 px-6 py-3 text-sm font-semibold text-white shadow-card transition hover:opacity-95"
              >
                تسجيل الدخول
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center justify-center rounded-xl border border-border bg-card px-6 py-3 text-sm font-semibold text-foreground hover:bg-foreground/5"
              >
                الانتقال للوحة التحكم
              </Link>
            </div>
            <div className="grid gap-3 text-sm text-muted sm:grid-cols-3">
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="font-semibold text-foreground">أمان المؤسسة</div>
                <div className="mt-1">جلسات HttpOnly، CSRF، تحديد معدل، وسجل تدقيق.</div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="font-semibold text-foreground">أدوار وصلاحيات</div>
                <div className="mt-1">من مسؤول المنصة إلى المشاهد مع RBAC مرن.</div>
              </div>
              <div className="rounded-2xl border border-border bg-card p-4">
                <div className="font-semibold text-foreground">تكاملات جاهزة</div>
                <div className="mt-1">SMTP، Microsoft 365، واتساب، SMS مع طابور إرسال.</div>
              </div>
            </div>
          </div>
          <div className="relative">
            <div className="absolute inset-0 rounded-[32px] bg-gradient-to-br from-brand/25 via-brand-2/10 to-transparent blur-3xl" />
            <div className="relative rounded-[28px] border border-border bg-card/90 p-8 shadow-card backdrop-blur">
              <div className="space-y-4 text-sm text-muted">
                <div className="flex items-center justify-between">
                  <span>رسائل اليوم</span>
                  <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                    متابعة لحظية
                  </span>
                </div>
                <div className="h-2 rounded-full bg-foreground/10">
                  <div className="h-2 w-2/3 rounded-full bg-gradient-to-l from-brand to-brand-2" />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-foreground/5 p-4">
                    <div className="text-xs text-muted">الوارد</div>
                    <div className="mt-2 text-2xl font-bold text-foreground">٣٨</div>
                  </div>
                  <div className="rounded-2xl bg-foreground/5 p-4">
                    <div className="text-xs text-muted">الصادر</div>
                    <div className="mt-2 text-2xl font-bold text-foreground">١٢</div>
                  </div>
                </div>
                <div className="rounded-2xl border border-dashed border-border p-4 text-xs leading-relaxed">
                  البيانات المعروضة للتوضيح فقط — اللوحة الفعلية تعتمد على بيانات مؤسستك بعد الربط بقاعدة
                  PostgreSQL.
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
