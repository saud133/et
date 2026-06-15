import { EmployeeOfferReportType } from "@prisma/client";
import { callOllamaGenerateSafe, OLLAMA_TIMEOUT_AI_MS } from "../lib/ollama.client.js";
import { getPrisma } from "../lib/prisma.js";
import {
  buildEmployeeOffersReportPrompt,
  EMPLOYEE_OFFERS_REPORT_SYSTEM,
} from "./employee-offers-prompts.js";

const prisma = getPrisma();

function periodBounds(reportType: EmployeeOfferReportType): { start: Date; end: Date } {
  const end = new Date();
  const start = new Date(end);
  if (reportType === EmployeeOfferReportType.daily) {
    start.setHours(0, 0, 0, 0);
  } else {
    start.setDate(start.getDate() - 7);
    start.setHours(0, 0, 0, 0);
  }
  return { start, end };
}

export async function generateEmployeeOfferReport(input: {
  organizationId: string;
  userId?: string;
  reportType: EmployeeOfferReportType;
}) {
  const { start, end } = periodBounds(input.reportType);

  const leads = await prisma.employeeOfferLead.findMany({
    where: {
      organizationId: input.organizationId,
      createdAt: { gte: start, lte: end },
    },
    orderBy: { createdAt: "desc" },
  });

  const byCategory: Record<string, number> = {};
  for (const l of leads) {
    byCategory[l.category] = (byCategory[l.category] ?? 0) + 1;
  }

  const highPriority = leads.filter(
    (l) => l.negotiationPriority === "high" && !["rejected", "archived"].includes(l.status),
  );
  const withContact = leads.filter((l) => l.contactPhone || l.contactEmail);
  const needsVerification = leads.filter(
    (l) => !l.contactPhone && !l.contactEmail && (l.confidenceScore ?? 0) < 0.6,
  );

  const table = leads.slice(0, 30).map((l) => ({
    providerName: l.providerName,
    category: l.category,
    offerTitle: l.offerTitle,
    priority: l.negotiationPriority,
    status: l.status,
    discount: l.discountText ?? l.discountPercent,
    city: l.city,
  }));

  const generatedJson = {
    period: { start: start.toISOString(), end: end.toISOString() },
    reportType: input.reportType,
    totals: {
      scanned: leads.length,
      byCategory,
      highPriority: highPriority.length,
      withClearContact: withContact.length,
      needsVerification: needsVerification.length,
    },
    topNegotiationOpportunities: highPriority.slice(0, 10).map((l) => ({
      id: l.id,
      providerName: l.providerName,
      offerTitle: l.offerTitle,
      discountText: l.discountText,
      contactPhone: l.contactPhone,
      contactEmail: l.contactEmail,
    })),
    needsVerification: needsVerification.slice(0, 10).map((l) => ({
      id: l.id,
      providerName: l.providerName,
      offerTitle: l.offerTitle,
      notes: l.notes,
    })),
    recommendations: buildStaticRecommendations(leads.length, highPriority.length, withContact.length),
    table,
  };

  let summary = buildFallbackReportSummary(input.reportType, generatedJson);
  try {
    const ollama = await callOllamaGenerateSafe(
      buildEmployeeOffersReportPrompt(JSON.stringify(generatedJson, null, 2), input.reportType),
      {
        system: EMPLOYEE_OFFERS_REPORT_SYSTEM,
        timeoutMs: OLLAMA_TIMEOUT_AI_MS,
        label: "employee-offers-report",
      },
    );
    if (ollama.ok && ollama.text.trim()) {
      summary = ollama.text.trim();
    }
  } catch (e) {
    console.warn("[employee-offers] report summary ollama failed:", e instanceof Error ? e.message : e);
  }

  const row = await prisma.employeeOfferReport.create({
    data: {
      organizationId: input.organizationId,
      reportType: input.reportType,
      periodStart: start,
      periodEnd: end,
      summary,
      generatedJson: generatedJson as object,
      createdBy: input.userId ?? null,
    },
  });

  return { report: row, generatedJson };
}

function buildStaticRecommendations(total: number, high: number, withContact: number): string[] {
  const rec: string[] = [];
  if (high > 0) rec.push(`البدء بالتفاوض مع ${high} جهة عالية الأولوية خلال 48 ساعة.`);
  if (withContact > 0) rec.push(`تواصل مباشر مع ${withContact} جهة لديها وسيلة اتصال واضحة.`);
  if (total === 0) rec.push("تشجيع الفريق على لصق نتائج البحث اليومي في صفحة الرصد.");
  rec.push("توثيق نتائج كل مكالمة في سجل التواصل داخل النظام.");
  return rec;
}

function buildFallbackReportSummary(
  reportType: EmployeeOfferReportType,
  data: {
    totals: { scanned: number; highPriority: number; withClearContact: number; needsVerification: number };
    recommendations: string[];
  },
): string {
  const label = reportType === EmployeeOfferReportType.daily ? "اليومي" : "الأسبوعي";
  return [
    `ملخص التقرير ${label} لعروض الموظفين:`,
    `تم رصد ${data.totals.scanned} عرضًا/جهة خلال الفترة.`,
    `${data.totals.highPriority} فرصة عالية الأولوية، و${data.totals.withClearContact} جهة بوسائل تواصل واضحة.`,
    `${data.totals.needsVerification} عرضًا يحتاج تحققًا إضافيًا.`,
    "التوصيات: " + data.recommendations.join(" "),
  ].join("\n");
}

export async function listEmployeeOfferReports(organizationId: string) {
  return prisma.employeeOfferReport.findMany({
    where: { organizationId },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
