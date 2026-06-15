/** كلمات بحث مقترحة — للاستخدام لاحقًا مع cron أو web search API. */
export const EMPLOYEE_OFFER_SEARCH_QUERIES = [
  "عروض موظفين مستشفيات الشرقية",
  "خصومات موظفين أندية رياضية الدمام",
  "عروض مدارس للموظفين",
  "خصومات مطاعم للشركات",
  "عروض سياحية للموظفين",
  "corporate employee discounts Saudi Arabia",
  "خصومات موظفين الخبر الدمام",
  "عروض شركات تدريب للموظفين",
] as const;

export type EmployeeOfferSourceKind = "manual" | "web_search" | "imported" | "api";

export const EMPLOYEE_OFFER_SOURCE_LABELS: Record<EmployeeOfferSourceKind, string> = {
  manual: "إدخال يدوي",
  web_search: "بحث ويب (لاحقًا)",
  imported: "استيراد",
  api: "واجهة برمجية (لاحقًا)",
};
