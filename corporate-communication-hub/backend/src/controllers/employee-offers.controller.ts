import type { Request, Response } from "express";
import {
  EmployeeOfferCategory,
  EmployeeOfferContactMethod,
  EmployeeOfferLeadStatus,
  EmployeeOfferNegotiationPriority,
  EmployeeOfferReportType,
  EmployeeOfferSourceType,
} from "@prisma/client";
import { z } from "zod";
import {
  addEmployeeOfferContactLog,
  createEmployeeOfferLead,
  getEmployeeOfferById,
  listEmployeeOffers,
  patchEmployeeOfferLead,
} from "../services/employee-offers.service.js";
import {
  generateEmployeeOfferReport,
  listEmployeeOfferReports,
} from "../services/employee-offers-reports.service.js";
import {
  runManualEmployeeOfferScan,
  saveExtractedEmployeeOffers,
} from "../services/employee-offers-scan.service.js";
import {
  listRecentScanResults,
  runEmployeeOffersWebScan,
} from "../services/employee-offers-autoscan.service.js";
import {
  createEmployeeOfferSource,
  deleteEmployeeOfferSource,
  getEmployeeOfferSource,
  listEmployeeOfferSources,
  patchEmployeeOfferSource as updateEmployeeOfferSourceRow,
} from "../services/employee-offers-source.service.js";
import type { ExtractedEmployeeOffer } from "../services/employee-offers-fallback-parser.js";
import { singleParam } from "../utils/routeParams.js";

const listQuerySchema = z.object({
  category: z.nativeEnum(EmployeeOfferCategory).optional(),
  status: z.nativeEnum(EmployeeOfferLeadStatus).optional(),
  city: z.string().optional(),
  priority: z.nativeEnum(EmployeeOfferNegotiationPriority).optional(),
  q: z.string().optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  skip: z.coerce.number().optional(),
  take: z.coerce.number().optional(),
});

const createSchema = z.object({
  category: z.nativeEnum(EmployeeOfferCategory),
  providerName: z.string().min(1).max(200),
  providerType: z.string().max(100).optional(),
  offerTitle: z.string().min(1).max(300),
  description: z.string().min(1).max(5000),
  discountPercent: z.number().optional().nullable(),
  discountText: z.string().max(200).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  region: z.string().max(100).optional().nullable(),
  contactName: z.string().max(120).optional().nullable(),
  contactPhone: z.string().max(40).optional().nullable(),
  contactEmail: z.string().max(200).optional().nullable(),
  websiteUrl: z.string().max(500).optional().nullable(),
  socialUrl: z.string().max(500).optional().nullable(),
  sourceUrl: z.string().max(500).optional().nullable(),
  sourceName: z.string().max(200).optional().nullable(),
  confidenceScore: z.number().min(0).max(1).optional().nullable(),
  negotiationPriority: z.nativeEnum(EmployeeOfferNegotiationPriority).optional(),
  status: z.nativeEnum(EmployeeOfferLeadStatus).optional(),
  validFrom: z.string().optional().nullable(),
  validUntil: z.string().optional().nullable(),
  notes: z.string().max(3000).optional().nullable(),
});

const patchSchema = createSchema.partial();

const contactLogSchema = z.object({
  contactMethod: z.nativeEnum(EmployeeOfferContactMethod),
  contactDate: z.string(),
  contactPerson: z.string().max(120).optional().nullable(),
  summary: z.string().min(1).max(3000),
  nextAction: z.string().max(500).optional().nullable(),
  nextActionDate: z.string().optional().nullable(),
});

const scanSchema = z.object({
  text: z.string().min(10).max(50000),
  sourceName: z.string().max(200).optional(),
  saveAll: z.boolean().optional(),
  selectedIndexes: z.array(z.number().int().min(0)).optional(),
});

const saveExtractedSchema = z.object({
  items: z.array(z.record(z.unknown())).min(1).max(50),
  sourceName: z.string().max(200).optional(),
});

const reportSchema = z.object({
  reportType: z.enum(["daily", "weekly"]),
});

const sourceCreateSchema = z.object({
  name: z.string().min(1).max(200),
  url: z.string().url().max(2000),
  sourceType: z.nativeEnum(EmployeeOfferSourceType),
  defaultCategory: z.nativeEnum(EmployeeOfferCategory).optional(),
  city: z.string().max(100).optional().nullable(),
  enabled: z.boolean().optional(),
});

const sourcePatchSchema = sourceCreateSchema.partial();

export async function getEmployeeOffers(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const query = listQuerySchema.parse(req.query);
    const data = await listEmployeeOffers(orgId, query);
    res.json({ success: true, ...data });
  } catch (e) {
    res.status(400).json({ success: false, error: e instanceof Error ? e.message : "خطأ في القائمة" });
  }
}

export async function postEmployeeOffer(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = createSchema.parse(req.body);
    const row = await createEmployeeOfferLead(orgId, req.session.userId, {
      ...body,
      negotiationPriority: body.negotiationPriority ?? "medium",
    });
    res.status(201).json({ success: true, item: row });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة", details: e.flatten() });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في الإنشاء" });
  }
}

export async function getEmployeeOffer(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const row = await getEmployeeOfferById(orgId, singleParam(req, "id"));
    if (!row) {
      res.status(404).json({ success: false, error: "العرض غير موجود" });
      return;
    }
    res.json({ success: true, item: row });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}

export async function patchEmployeeOffer(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = patchSchema.parse(req.body);
    const row = await patchEmployeeOfferLead(orgId, singleParam(req, "id"), {
      ...body,
      validFrom: body.validFrom ? new Date(body.validFrom) : undefined,
      validUntil: body.validUntil ? new Date(body.validUntil) : undefined,
    });
    if (!row) {
      res.status(404).json({ success: false, error: "العرض غير موجود" });
      return;
    }
    res.json({ success: true, item: row });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في التحديث" });
  }
}

export async function postEmployeeOfferContactLog(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = contactLogSchema.parse(req.body);
    const log = await addEmployeeOfferContactLog(orgId, singleParam(req, "id"), req.session.userId, body);
    if (!log) {
      res.status(404).json({ success: false, error: "العرض غير موجود" });
      return;
    }
    res.status(201).json({ success: true, log });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}

export async function postManualScan(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = scanSchema.parse(req.body);
    const result = await runManualEmployeeOfferScan({
      organizationId: orgId,
      userId: req.session.userId ?? "system",
      text: body.text,
      sourceName: body.sourceName,
      saveAll: body.saveAll,
      saveIds: body.selectedIndexes,
    });
    res.status(200).json(result);
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(200).json({
      success: false,
      message: e instanceof Error ? e.message : "خطأ في التحليل",
      extracted: [],
      savedIds: [],
      provider: "fallback",
    });
  }
}

export async function postSaveExtractedOffers(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = saveExtractedSchema.parse(req.body);
    const items = body.items as ExtractedEmployeeOffer[];
    const { savedIds } = await saveExtractedEmployeeOffers({
      organizationId: orgId,
      userId: req.session.userId ?? undefined,
      items,
      sourceName: body.sourceName,
    });
    res.status(201).json({ success: true, savedIds });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في الحفظ" });
  }
}

export async function postGenerateReport(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = reportSchema.parse(req.body);
    const result = await generateEmployeeOfferReport({
      organizationId: orgId,
      userId: req.session.userId,
      reportType: body.reportType === "daily" ? EmployeeOfferReportType.daily : EmployeeOfferReportType.weekly,
    });
    res.status(201).json({
      success: true,
      report: result.report,
      generatedJson: result.generatedJson,
    });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(200).json({
      success: false,
      error: e instanceof Error ? e.message : "تعذر إنشاء التقرير",
    });
  }
}

export async function getEmployeeOfferReports(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const items = await listEmployeeOfferReports(orgId);
    res.json({ success: true, items });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}

export async function getEmployeeOfferSources(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const items = await listEmployeeOfferSources(orgId);
    res.json({ success: true, items });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}

export async function postEmployeeOfferSource(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = sourceCreateSchema.parse(req.body);
    const item = await createEmployeeOfferSource(orgId, body);
    res.status(201).json({ success: true, item });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة", details: e.flatten() });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في الإنشاء" });
  }
}

export async function getEmployeeOfferSourceById(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const item = await getEmployeeOfferSource(orgId, singleParam(req, "sourceId"));
    if (!item) {
      res.status(404).json({ success: false, error: "المصدر غير موجود" });
      return;
    }
    res.json({ success: true, item });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}

export async function patchEmployeeOfferSource(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const body = sourcePatchSchema.parse(req.body);
    const item = await updateEmployeeOfferSourceRow(orgId, singleParam(req, "sourceId"), body);
    if (!item) {
      res.status(404).json({ success: false, error: "المصدر غير موجود" });
      return;
    }
    res.json({ success: true, item });
  } catch (e) {
    if (e instanceof z.ZodError) {
      res.status(400).json({ success: false, error: "بيانات غير صالحة" });
      return;
    }
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في التحديث" });
  }
}

export async function deleteEmployeeOfferSourceHandler(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const ok = await deleteEmployeeOfferSource(orgId, singleParam(req, "sourceId"));
    if (!ok) {
      res.status(404).json({ success: false, error: "المصدر غير موجود" });
      return;
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ في الحذف" });
  }
}

export async function postEmployeeOffersWebScanRun(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const result = await runEmployeeOffersWebScan({
      organizationId: orgId,
      userId: req.session.userId,
      triggerMode: "manual_run",
    });
    res.status(200).json(result);
  } catch (e) {
    console.error("[employee-offers] scan/run error contained:", e instanceof Error ? e.message : e);
    res.status(200).json({
      success: false,
      error: e instanceof Error ? e.message : "فشل تشغيل الرصد",
    });
  }
}

export async function getEmployeeOffersScanResults(req: Request, res: Response): Promise<void> {
  try {
    const orgId = req.session.organizationId!;
    const take = Math.min(Number(req.query.take) || 20, 50);
    const items = await listRecentScanResults(orgId, take);
    res.json({ success: true, items });
  } catch (e) {
    res.status(500).json({ success: false, error: e instanceof Error ? e.message : "خطأ" });
  }
}
