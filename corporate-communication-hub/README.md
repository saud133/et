# مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية

مستودع أحادي يضم واجهة **Next.js** وخادم **Express** مع **PostgreSQL** عبر **Prisma** (مشروع Corporate Communication Hub).

## البنية السريعة

- `frontend/` — الواجهة العربية RTL + الوضع الداكن + لوحة تشغيل احترافية.
- `backend/` — API منظم (خدمات/مسارات/وسطاء أمان) مع جلسات وجداول أرشيف وتكاملات إرسال.
- `docker-compose.yml` — Postgres + Redis للطابور.

## التشغيل

راجع **[docs/LOCAL_DEVELOPMENT_GUIDE.md](docs/LOCAL_DEVELOPMENT_GUIDE.md)** للخطوات الكاملة (Windows، Codespaces، Docker، migrations، seed).

## ملاحظة مهمة للجلسات محليًا

الواجهة تستخدم بروكسي داخلي (`frontend/next.config.mjs`) لتوجيه `/api/*` إلى المنفذ `4000` بحيث تظل كعكة الجلسة على أصل الواجهة أثناء التطوير.
