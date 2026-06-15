/** حقول اختيارية لقوالب النيابة — لا تؤثر على الطلبات القديمة. */
export type BrochureLayoutOptions = {
  eventDate?: string;
  eventTime?: string;
  footerText?: string;
  subtitle?: string;
  imageUrl?: string;
};

export const DEFAULT_PP_FOOTER_TEXT =
  "إدارة الاتصال المؤسسي بالنيابة العامة للمنطقة الشرقية";

export function resolveLayoutOptions(raw?: BrochureLayoutOptions | null): BrochureLayoutOptions {
  const now = new Date();
  const defaultDate = now.toLocaleDateString("ar-SA", { dateStyle: "long" });
  const defaultTime = now.toLocaleTimeString("ar-SA", { hour: "2-digit", minute: "2-digit" });

  return {
    eventDate: raw?.eventDate?.trim() || defaultDate,
    eventTime: raw?.eventTime?.trim() || defaultTime,
    footerText: raw?.footerText?.trim() || DEFAULT_PP_FOOTER_TEXT,
    subtitle: raw?.subtitle?.trim() || "",
    imageUrl: raw?.imageUrl?.trim() || "",
  };
}
