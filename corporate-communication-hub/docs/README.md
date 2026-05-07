# مركز الاتصال المؤسسي بالنيابة العامة بالمنطقة الشرقية

منصة **SaaS** متعددة المستأجرين لإدارة الاتصال المؤسسي والعلاقات العامة: الوارد، الصادر، الحملات، التقارير، الأرشفة، والمساعد الذكي — مع **RBAC** و**أرشفة** و**تتبع تدقيق** و**تكاملات جاهزة** (SMTP / Microsoft 365 / واتساب / SMS) و**طابور إرسال** (BullMQ + Redis اختياري).

## المكوّنات

- `frontend/`: **Next.js 14 (App Router)** + **TypeScript** + **Tailwind** + **RTL** عربي كامل + **Dark mode**.
- `backend/`: **Express** + **Prisma** + **PostgreSQL** + **جلسات HttpOnly** + **CSRF** + **Rate limiting** + **سجلات تدقيق** + **رفع ملفات آمن**.

## التشغيل السريع

1) انسخ `ENV.EXAMPLE` إلى:

- `backend/.env` (قيم `DATABASE_URL` و`SESSION_SECRET` و`CSRF_SECRET` و`FRONTEND_URL`).

2) ارفع قاعدة البيانات:

```bash
docker compose up -d postgres redis
cd backend
npx prisma migrate dev
npm run prisma:seed
```

3) شغّل التطوير (من جذر المشروع):

```bash
npm install
npm run dev
```

- الواجهة: `http://localhost:3000` (بروكسي داخلي لـ API عبر `next.config.mjs`).
- الـ API مباشرة: `http://localhost:4000/health`.

## بيانات الدخول التجريبية (بعد `db:seed`)

- مسؤول مؤسسة: `admin@al-afaq.local` / `Password123!`
- مدير منصة: `super@cch.local` / `Password123!` (يحتاج اختيار مؤسسة عند تعدد المؤسسات)

## التوثيق التفصيلي

راجع `docs/architecture.md` لفهم الطبقات والمسارات والأمان.
