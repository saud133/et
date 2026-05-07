import rateLimit from "express-rate-limit";

export const globalLimiter = rateLimit({
  windowMs: 60_000,
  limit: 400,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "تم تجاوز عدد الطلبات، حاول لاحقًا" },
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60_000,
  limit: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "محاولات كثيرة لتسجيل الدخول، انتظر ثم أعد المحاولة" },
});
