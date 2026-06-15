import type { Request, Response } from "express";
import { BrochureTemplate } from "@prisma/client";
import { z } from "zod";
import { generateBrochurePdf } from "../services/brochures-generate.service.js";
import { archiveBrochure, createBrochure, listBrochures } from "../services/brochures.service.js";
import { singleParam } from "../utils/routeParams.js";

const createSchema = z.object({
  templateKind: z.nativeEnum(BrochureTemplate),
  title: z.string().min(2),
  description: z.string().optional(),
  logoUrl: z.string().url().optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  secondaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const generateSchema = z.object({
  title: z.string().min(2).max(200),
  description: z.string().min(1).max(5000),
  theme: z.enum(["formal", "modern", "corporate"]),
  generateWithAI: z.boolean().default(true),
  templateId: z
    .enum(["default", "public_prosecution_static", "public_prosecution_gradient"])
    .optional()
    .default("default"),
  eventDate: z.string().max(120).optional(),
  eventTime: z.string().max(80).optional(),
  footerText: z.string().max(400).optional(),
  subtitle: z.string().max(300).optional(),
  imageUrl: z.string().max(2000).optional(),
});

export async function getBrochures(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const rows = await listBrochures(orgId);
  res.json(rows);
}

export async function postBrochure(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const body = createSchema.parse(req.body);
  const created = await createBrochure(orgId, body);
  res.status(201).json(created);
}

export async function postGenerateBrochure(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId;

  if (!orgId) {
    res.status(400).json({
      success: false,
      error: "يجب اختيار المؤسسة قبل إنشاء البروشور",
    });
    return;
  }

  try {
    let body: z.infer<typeof generateSchema>;
    try {
      body = generateSchema.parse(req.body);
    } catch (parseErr) {
      if (parseErr instanceof z.ZodError) {
        res.status(400).json({
          success: false,
          error: "بيانات غير صالحة",
          details: parseErr.flatten(),
        });
        return;
      }
      throw parseErr;
    }

    console.info("[brochure] POST /generate", {
      title: body.title,
      theme: body.theme,
      generateWithAI: body.generateWithAI,
      templateId: body.templateId,
    });

    const result = await generateBrochurePdf(orgId, {
      title: body.title,
      description: body.description,
      theme: body.theme,
      generateWithAI: body.generateWithAI,
      templateId: body.templateId,
      layoutOptions: {
        eventDate: body.eventDate,
        eventTime: body.eventTime,
        footerText: body.footerText,
        subtitle: body.subtitle,
        imageUrl: body.imageUrl,
      },
    });

    res.status(201).json(result);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطأ غير متوقع";
    console.error("[brochure] controller error (should not crash server):", msg, e);

    try {
      const body = generateSchema.safeParse(req.body);
      if (!body.success) {
        res.status(400).json({ success: false, error: "بيانات غير صالحة" });
        return;
      }

      const recovered = await generateBrochurePdf(orgId, {
        title: body.data.title,
        description: body.data.description,
        theme: body.data.theme,
        generateWithAI: false,
        templateId: body.data.templateId,
        layoutOptions: {
          eventDate: body.data.eventDate,
          eventTime: body.data.eventTime,
          footerText: body.data.footerText,
          subtitle: body.data.subtitle,
          imageUrl: body.data.imageUrl,
        },
      });
      res.status(201).json(recovered);
    } catch {
      res.status(200).json({
        success: true,
        brochureId: `error-${Date.now()}`,
        pdfUrl: "",
        provider: "fallback",
        preview: {
          headline: "تعذر إنشاء البروشور",
          marketingText: "حدث خطأ أثناء المعالجة. أعد المحاولة لاحقًا.",
          bulletPoints: ["تحقق من تشغيل Ollama", "تحقق من قاعدة البيانات"],
          closing: "نعتذر عن الإزعاج.",
        },
      });
    }
  }
}

export async function postArchiveBrochure(req: Request, res: Response): Promise<void> {
  const orgId = req.session.organizationId!;
  const archived = req.query.archived !== "false";
  const updated = await archiveBrochure(orgId, singleParam(req, "id"), archived);
  res.json(updated);
}
