import { EmployeeOfferScanSourceType, EmployeeOfferScanStatus } from "@prisma/client";
import {
  callOllamaGenerateSafeWithRetry,
  OLLAMA_TIMEOUT_AI_MS,
} from "../lib/ollama.client.js";
import { getPrisma } from "../lib/prisma.js";
import {
  dedupeExtractedOffers,
  parseEmployeeOffersFromTextFallback,
  parseOffersFromOllamaJson,
  type ExtractedEmployeeOffer,
} from "./employee-offers-fallback-parser.js";
import {
  buildEmployeeOffersExtractPrompt,
  EMPLOYEE_OFFERS_EXTRACT_SYSTEM,
} from "./employee-offers-prompts.js";
import { createEmployeeOfferLead } from "./employee-offers.service.js";

const prisma = getPrisma();

export type ManualScanResult = {
  success: boolean;
  message?: string;
  scanId: string;
  extracted: ExtractedEmployeeOffer[];
  savedIds: string[];
  provider: "ollama" | "fallback";
};

export async function runManualEmployeeOfferScan(input: {
  organizationId: string;
  userId: string;
  text: string;
  sourceName?: string;
  saveIds?: number[];
  saveAll?: boolean;
}): Promise<ManualScanResult> {
  const scan = await prisma.employeeOfferDailyScan.create({
    data: {
      organizationId: input.organizationId,
      status: EmployeeOfferScanStatus.running,
      sourceType: EmployeeOfferScanSourceType.manual,
    },
  });

  try {
    const { extracted, provider } = await extractOffersFromText(input.text, input.sourceName);
    const deduped = dedupeExtractedOffers(extracted);

    const toSave =
      input.saveAll === true
        ? deduped
        : input.saveIds?.length
          ? input.saveIds
              .map((i) => deduped[i])
              .filter((x): x is ExtractedEmployeeOffer => !!x)
          : [];

    const savedIds: string[] = [];
    for (const item of toSave) {
      try {
        const row = await createEmployeeOfferLead(input.organizationId, input.userId, {
          ...item,
          sourceName: input.sourceName ?? item.notes ?? "رصد يدوي",
          status: "new",
        });
        savedIds.push(row.id);
      } catch (e) {
        console.warn("[employee-offers] save lead failed:", e instanceof Error ? e.message : e);
      }
    }

    await prisma.employeeOfferDailyScan.update({
      where: { id: scan.id },
      data: {
        status: EmployeeOfferScanStatus.completed,
        totalFound: deduped.length,
        totalSaved: savedIds.length,
        notes: `provider=${provider}`,
      },
    });

    return {
      success: true,
      scanId: scan.id,
      extracted: deduped,
      savedIds,
      provider,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطأ في الرصد";
    await prisma.employeeOfferDailyScan.update({
      where: { id: scan.id },
      data: {
        status: EmployeeOfferScanStatus.failed,
        notes: msg,
      },
    });
    return {
      success: false,
      message: msg,
      scanId: scan.id,
      extracted: [],
      savedIds: [],
      provider: "fallback",
    };
  }
}

export async function extractOffersFromText(
  text: string,
  sourceName?: string,
): Promise<{ extracted: ExtractedEmployeeOffer[]; provider: "ollama" | "fallback" }> {
  if (!text.trim()) {
    return { extracted: [], provider: "fallback" };
  }

  const ollama = await callOllamaGenerateSafeWithRetry(
    buildEmployeeOffersExtractPrompt(text, sourceName),
    {
      system: EMPLOYEE_OFFERS_EXTRACT_SYSTEM,
      timeoutMs: OLLAMA_TIMEOUT_AI_MS,
      label: "employee-offers",
    },
  );

  if (ollama.ok) {
    const parsed = parseOffersFromOllamaJson(ollama.text);
    if (parsed?.length) {
      console.info("[employee-offers] ollama extract success", { count: parsed.length });
      return { extracted: parsed, provider: "ollama" };
    }
    console.warn("[employee-offers] ollama JSON parse failed, using fallback parser");
  } else {
    console.warn("[employee-offers] ollama failed:", ollama.error);
  }

  return {
    extracted: parseEmployeeOffersFromTextFallback(text),
    provider: "fallback",
  };
}

/** جاهز للتشغيل لاحقًا عبر cron — لا يُنفّذ scraping الآن. */
export async function runScheduledEmployeeOfferScanPlaceholder(
  organizationId: string,
): Promise<{ success: boolean; message: string }> {
  console.info("[employee-offers] scheduled scan placeholder", { organizationId });
  return {
    success: true,
    message:
      "الرصد المجدول غير مفعّل بعد — استخدم الرصد اليدوي أو أضف مصدر web_search لاحقًا.",
  };
}

export type SaveExtractedInput = {
  organizationId: string;
  userId?: string;
  items: ExtractedEmployeeOffer[];
  sourceName?: string;
};

export async function saveExtractedEmployeeOffers(
  input: SaveExtractedInput,
): Promise<{ savedIds: string[] }> {
  const savedIds: string[] = [];
  const deduped = dedupeExtractedOffers(input.items);
  for (const item of deduped) {
    try {
      const row = await createEmployeeOfferLead(input.organizationId, input.userId, {
        ...item,
        sourceName: input.sourceName ?? "رصد يدوي",
        status: "new",
      });
      savedIds.push(row.id);
    } catch (e) {
      console.warn("[employee-offers] save item failed:", e instanceof Error ? e.message : e);
    }
  }
  return { savedIds };
}
