/** يحوّل القيم الفارغة في متغيرات البيئة إلى undefined (مثل REDIS_URL= أو OPENAI_BASE_URL=). */
export function emptyToUndefined(value: unknown): unknown {
  if (value === undefined || value === null) return undefined;
  if (typeof value === "string" && value.trim() === "") return undefined;
  return value;
}
