export default function BrochuresPage() {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-bold text-foreground">مولد البروشورات</h2>
      <p className="text-sm text-muted">
        اختر مناسبة، أدخل عنوانًا ووصفًا، وحدد ألوانًا وشعارًا — ثم أنشئ PDF جاهز للطباعة مع حفظ التصاميم ضمن
        المؤسسة.
      </p>
      <div className="rounded-2xl border border-dashed border-border bg-card p-10 text-center text-sm text-muted">
        الواجهة التفاعلية الكاملة للمحرّك ستُربط بمسارات إنشاء التصميم في الخادم (`POST /api/v1/brochures`). البنية جاهزة
        وتولّد ملفات PDF فعلية من الطبقة الخلفية.
      </div>
    </div>
  );
}
