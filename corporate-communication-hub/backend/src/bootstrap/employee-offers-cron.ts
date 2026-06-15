import { getPrisma } from "../lib/prisma.js";
import { runEmployeeOffersWebScan } from "../services/employee-offers-autoscan.service.js";

const CRON_HOUR = 8;
const CHECK_MS = 60_000;

let lastRunDateKey: string | null = null;
let running = false;

function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function isCronEnabled(): boolean {
  return process.env.EMPLOYEE_OFFERS_CRON_ENABLED === "true";
}

async function runDailyScanForAllOrgs(): Promise<void> {
  if (running) {
    console.info("[employee-offers-cron] skip — previous run still active");
    return;
  }
  running = true;
  try {
    const prisma = getPrisma();
    const rows = await prisma.employeeOfferSource.findMany({
      where: { enabled: true },
      select: { organizationId: true },
      distinct: ["organizationId"],
    });
    if (!rows.length) {
      console.info("[employee-offers-cron] no enabled sources");
      return;
    }
    for (const { organizationId } of rows) {
      try {
        await runEmployeeOffersWebScan({
          organizationId,
          triggerMode: "cron",
        });
      } catch (e) {
        console.error(
          "[employee-offers-cron] org scan failed (contained):",
          organizationId,
          e instanceof Error ? e.message : e,
        );
      }
    }
  } finally {
    running = false;
  }
}

function tick(): void {
  if (!isCronEnabled()) return;
  const now = new Date();
  if (now.getHours() !== CRON_HOUR || now.getMinutes() !== 0) return;
  const key = todayKey();
  if (lastRunDateKey === key) return;
  lastRunDateKey = key;
  console.info("[employee-offers-cron] starting daily run at 08:00");
  void runDailyScanForAllOrgs().catch((e) => {
    console.error("[employee-offers-cron] fatal contained:", e instanceof Error ? e.message : e);
  });
}

/** جدولة يومية 8 ص — لا توقف السيرفر عند الفشل */
export function startEmployeeOffersCron(): void {
  if (!isCronEnabled()) {
    console.info("[employee-offers-cron] disabled (EMPLOYEE_OFFERS_CRON_ENABLED != true)");
    return;
  }
  console.info("[employee-offers-cron] scheduler active — daily 08:00");
  setInterval(tick, CHECK_MS);
  tick();
}
