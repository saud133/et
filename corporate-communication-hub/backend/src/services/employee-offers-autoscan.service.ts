import {
  EmployeeOfferScanSourceType,
  EmployeeOfferScanStatus,
  type EmployeeOfferCategory,
} from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { listEnabledSources } from "./employee-offers-source.service.js";
import { fetchWebPageText } from "./employee-offers-webscan.service.js";
import { dedupeExtractedOffers } from "./employee-offers-fallback-parser.js";
import { extractOffersFromText } from "./employee-offers-scan.service.js";
import { upsertEmployeeOfferLead } from "./employee-offers.service.js";

const prisma = getPrisma();

/** تأخير بين المصادر (ms) — رصد غير عدواني */
const SOURCE_DELAY_MS = Number(process.env.EMPLOYEE_OFFERS_SOURCE_DELAY_MS ?? 2500);

export type SourceScanResult = {
  sourceId: string;
  sourceName: string;
  url: string;
  ok: boolean;
  found: number;
  saved: number;
  error?: string;
  fetchMethod?: string;
  provider?: "ollama" | "fallback";
};

export type RunWebScanResult = {
  success: boolean;
  scanId: string;
  triggerMode: string;
  sourcesTotal: number;
  sourcesOk: number;
  sourcesFailed: number;
  totalFound: number;
  totalSaved: number;
  results: SourceScanResult[];
  message?: string;
};

export async function runEmployeeOffersWebScan(input: {
  organizationId: string;
  userId?: string;
  triggerMode?: "manual_run" | "cron";
}): Promise<RunWebScanResult> {
  const triggerMode = input.triggerMode ?? "manual_run";
  console.info("[employee-offers] web scan started", {
    organizationId: input.organizationId,
    triggerMode,
  });

  const scan = await prisma.employeeOfferDailyScan.create({
    data: {
      organizationId: input.organizationId,
      status: EmployeeOfferScanStatus.running,
      sourceType: EmployeeOfferScanSourceType.web_search,
      triggerMode,
      notes: "web scan run",
    },
  });

  const sources = await listEnabledSources(input.organizationId);
  const results: SourceScanResult[] = [];
  let totalFound = 0;
  let totalSaved = 0;
  let sourcesOk = 0;
  let sourcesFailed = 0;

  if (!sources.length) {
    const payload = buildFinalPayload(scan.id, triggerMode, [], 0, 0, 0, 0, 0, "لا توجد مصادر مفعّلة");
    await finalizeScan(scan.id, payload);
    return payload;
  }

  for (let i = 0; i < sources.length; i++) {
    const source = sources[i]!;
    if (i > 0) await sleep(SOURCE_DELAY_MS);

    try {
      const one = await scanOneSource(input.organizationId, input.userId, source);
      results.push(one);
      if (one.ok) {
        sourcesOk++;
        totalFound += one.found;
        totalSaved += one.saved;
      } else {
        sourcesFailed++;
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "خطأ غير متوقع";
      console.error("[employee-offers] source scan crash contained:", msg);
      sourcesFailed++;
      results.push({
        sourceId: source.id,
        sourceName: source.name,
        url: source.url,
        ok: false,
        found: 0,
        saved: 0,
        error: msg,
      });
      await updateSourceMeta(source.id, "failed", msg, 0);
    }
  }

  const payload = buildFinalPayload(
    scan.id,
    triggerMode,
    results,
    sources.length,
    sourcesOk,
    sourcesFailed,
    totalFound,
    totalSaved,
  );
  await finalizeScan(scan.id, payload);
  console.info("[employee-offers] web scan completed", {
    scanId: scan.id,
    sourcesOk,
    sourcesFailed,
    totalFound,
    totalSaved,
  });
  return payload;
}

async function scanOneSource(
  organizationId: string,
  userId: string | undefined,
  source: {
    id: string;
    name: string;
    url: string;
    defaultCategory: EmployeeOfferCategory;
    city: string | null;
  },
): Promise<SourceScanResult> {
  console.info("[employee-offers] scanning source", { id: source.id, name: source.name });

  const fetched = await fetchWebPageText(source.url);
  if (!fetched.ok || !fetched.text) {
    await updateSourceMeta(source.id, "failed", fetched.error ?? "فشل الجلب", 0);
    return {
      sourceId: source.id,
      sourceName: source.name,
      url: source.url,
      ok: false,
      found: 0,
      saved: 0,
      error: fetched.error,
      fetchMethod: fetched.method,
    };
  }

  const { extracted, provider } = await extractOffersFromText(fetched.text, source.name);
  const withDefaults = extracted.map((item) => ({
    ...item,
    category: item.category ?? source.defaultCategory,
    city: item.city ?? source.city,
    sourceUrl: item.sourceUrl ?? source.url,
    sourceName: source.name,
  }));
  const deduped = dedupeExtractedOffers(withDefaults);

  let saved = 0;
  for (const item of deduped) {
    try {
      await upsertEmployeeOfferLead(organizationId, userId, {
        ...item,
        status: "new",
      });
      saved++;
    } catch (e) {
      console.warn("[employee-offers] upsert failed:", e instanceof Error ? e.message : e);
    }
  }

  await updateSourceMeta(source.id, "ok", undefined, deduped.length);

  return {
    sourceId: source.id,
    sourceName: source.name,
    url: source.url,
    ok: true,
    found: deduped.length,
    saved,
    fetchMethod: fetched.method,
    provider,
  };
}

async function updateSourceMeta(
  sourceId: string,
  status: string,
  error: string | undefined,
  found: number,
) {
  await prisma.employeeOfferSource.update({
    where: { id: sourceId },
    data: {
      lastScannedAt: new Date(),
      lastScanStatus: status,
      lastScanError: error ?? null,
      lastFoundCount: found,
    },
  });
}

function buildFinalPayload(
  scanId: string,
  triggerMode: string,
  results: SourceScanResult[],
  sourcesTotal: number,
  sourcesOk: number,
  sourcesFailed: number,
  totalFound: number,
  totalSaved: number,
  message?: string,
): RunWebScanResult {
  return {
    success: sourcesFailed < sourcesTotal || sourcesTotal === 0,
    scanId,
    triggerMode,
    sourcesTotal,
    sourcesOk,
    sourcesFailed,
    totalFound,
    totalSaved,
    results,
    message,
  };
}

async function finalizeScan(scanId: string, payload: RunWebScanResult) {
  await prisma.employeeOfferDailyScan.update({
    where: { id: scanId },
    data: {
      status:
        payload.sourcesFailed === payload.sourcesTotal && payload.sourcesTotal > 0
          ? EmployeeOfferScanStatus.failed
          : EmployeeOfferScanStatus.completed,
      totalFound: payload.totalFound,
      totalSaved: payload.totalSaved,
      resultJson: payload as object,
      notes: `ok=${payload.sourcesOk} fail=${payload.sourcesFailed}`,
    },
  });
}

export async function listRecentScanResults(organizationId: string, take = 20) {
  return prisma.employeeOfferDailyScan.findMany({
    where: { organizationId },
    orderBy: { scanDate: "desc" },
    take,
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
