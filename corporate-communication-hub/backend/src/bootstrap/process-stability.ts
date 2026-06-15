/** يمنع إنهاء العملية بسبب أخطاء غير ملتقطة في التطوير المحلي. */
export function registerProcessStabilityHandlers(): void {
  process.on("unhandledRejection", (reason) => {
    console.error("[process] unhandledRejection — الخادم يستمر:", reason);
  });

  process.on("uncaughtException", (err) => {
    console.error("[process] uncaughtException:", err);
  });
}
