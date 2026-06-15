export const EMPLOYEE_OFFERS_EXTRACT_SYSTEM = `أنت محلل عروض وخصومات للموظفين في المملكة العربية السعودية.
استخرج من النص جميع العروض والجهات المذكورة.
أعد JSON فقط كمصفوفة (بدون شرح أو Markdown) بالشكل:
[
  {
    "providerName": "اسم الجهة",
    "category": "hospital|gym|school|service|restaurant|tourism|retail|training|other",
    "offerTitle": "عنوان العرض",
    "description": "وصف مختصر",
    "discountPercent": 15,
    "discountText": "خصم 15%",
    "city": "الدمام",
    "region": "الشرقية",
    "contactPhone": "",
    "contactEmail": "",
    "websiteUrl": "",
    "sourceUrl": "",
    "confidenceScore": 0.8,
    "negotiationPriority": "low|medium|high",
    "notes": ""
  }
]`;

export function buildEmployeeOffersExtractPrompt(text: string, sourceName?: string): string {
  return `المهمة: استخراج عروض وخصومات مناسبة للموظفين من النص التالي.
${sourceName ? `المصدر: ${sourceName}` : ""}

النص:
---
${text.slice(0, 12000)}
---

أعد مصفوفة JSON فقط.`;
}

export const EMPLOYEE_OFFERS_REPORT_SYSTEM = `أنت مستشار اتصال مؤسسي في النيابة العامة بالمنطقة الشرقية.
اكتب ملخصًا تنفيذيًا بالعربية الفصحى الرسمية لتقرير عروض الموظفين.
كن موجزًا وعمليًا مع توصيات واضحة لإدارة الاتصال المؤسسي.`;

export function buildEmployeeOffersReportPrompt(reportJson: string, reportType: "daily" | "weekly"): string {
  const period = reportType === "daily" ? "يومي" : "أسبوعي";
  return `اكتب ملخصًا تنفيذيًا ${period}ًا (3–6 فقرات) بناءً على بيانات التقرير التالية:

${reportJson.slice(0, 8000)}`;
}
