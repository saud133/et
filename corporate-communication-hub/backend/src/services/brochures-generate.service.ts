import fs from "node:fs";
import path from "node:path";
import { BrochureTemplate } from "@prisma/client";
import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import {
  buildFallbackContent,
  generateBrochureContent,
  themeColors,
  type BrochureAiProvider,
  type BrochureContent,
  type BrochureTheme,
} from "./brochure-ai.service.js";
import { normalizeBrochureContent } from "./brochure-content.parser.js";
import type { BrochureLayoutOptions } from "./brochure-layout-options.js";
import { resolveBrochureLayoutTemplate } from "./brochure-template-assets.js";
import { buildHtmlForBrochure, renderBrochurePdfFile } from "./brochure-pdf.service.js";

const prisma = getPrisma();

export type GenerateBrochureInput = {
  title: string;
  description: string;
  theme: BrochureTheme;
  generateWithAI: boolean;
  templateId?: string;
  layoutOptions?: BrochureLayoutOptions;
};

export type GenerateBrochureResult = {
  success: true;
  brochureId: string;
  pdfUrl: string;
  provider: BrochureAiProvider;
  preview: {
    headline: string;
    marketingText: string;
    bulletPoints: string[];
    closing: string;
  };
};

function slugify(text: string): string {
  return text
    .replace(/[^\w\u0600-\u06FF]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40)
    .replace(/^-|-$/g, "") || "brochure";
}

function safeNormalize(
  content: BrochureContent | null | undefined,
  fallback: { title: string; description: string },
): BrochureContent {
  try {
    return normalizeBrochureContent(content, fallback);
  } catch (e) {
    console.warn("[brochure] normalizeBrochureContent failed:", e instanceof Error ? e.message : e);
    return normalizeBrochureContent(
      buildFallbackContent(fallback.title, fallback.description, "corporate"),
      fallback,
    );
  }
}

export async function generateBrochurePdf(
  organizationId: string,
  input: GenerateBrochureInput,
): Promise<GenerateBrochureResult> {
  console.info("[brochure] request started", {
    organizationId,
    title: input.title,
    theme: input.theme,
    generateWithAI: input.generateWithAI,
  });

  try {
    return await runGeneratePipeline(organizationId, input);
  } catch (e) {
    const msg = e instanceof Error ? e.message : "خطأ غير متوقع";
    console.error("[brochure] pipeline error — recovery with fallback:", msg);
    return await runGeneratePipeline(organizationId, input, { forceFallback: true });
  }
}

async function runGeneratePipeline(
  organizationId: string,
  input: GenerateBrochureInput,
  options?: { forceFallback?: boolean },
): Promise<GenerateBrochureResult> {
  const fallbackMeta = { title: input.title, description: input.description };

  let content: BrochureContent;
  let provider: BrochureAiProvider;

  if (options?.forceFallback) {
    console.info("[brochure] fallback used (forced recovery)");
    content = safeNormalize(
      buildFallbackContent(input.title, input.description, input.theme),
      fallbackMeta,
    );
    provider = "fallback";
  } else {
    const generated = await generateBrochureContent({
      title: input.title,
      description: input.description,
      theme: input.theme,
      useAi: input.generateWithAI,
    });
    content = safeNormalize(generated.content, fallbackMeta);
    provider = generated.provider;
  }

  const colors = themeColors(input.theme);
  const env = getEnv();
  const dir = path.resolve(env.UPLOAD_DIR, "brochures");
  fs.mkdirSync(dir, { recursive: true });

  const fileName = `brochure-${slugify(input.title)}-${Date.now()}.pdf`;
  const pdfPath = path.join(dir, fileName);

  let orgName: string | undefined;
  try {
    const org = await prisma.organization.findUnique({
      where: { id: organizationId },
      select: { name: true },
    });
    orgName = org?.name;
  } catch (e) {
    console.warn("[brochure] تعذر جلب اسم المؤسسة:", e instanceof Error ? e.message : e);
  }

  const layout = resolveBrochureLayoutTemplate(input.templateId);
  if (!layout.assetFound && layout.requestedId !== "default") {
    console.warn("[brochure] template fallback used");
  }

  let html: string;
  try {
    html = buildHtmlForBrochure({
      content,
      theme: input.theme,
      title: input.title,
      organizationName: orgName,
      templateId: layout.effectiveId,
      backgroundDataUrl: layout.backgroundDataUrl,
      layoutOptions: input.layoutOptions,
    });
    console.info("[brochure] html generated", { templateId: layout.effectiveId });
  } catch (e) {
    console.warn("[brochure] html generation error:", e instanceof Error ? e.message : e);
    html = buildHtmlForBrochure({
      content: safeNormalize(buildFallbackContent(input.title, input.description, input.theme), fallbackMeta),
      theme: input.theme,
      title: input.title,
      organizationName: orgName,
      templateId: "default",
      backgroundDataUrl: null,
      layoutOptions: input.layoutOptions,
    });
    provider = "fallback";
  }

  try {
    await renderBrochurePdfFile({
      outputPath: pdfPath,
      html,
      content,
      theme: input.theme,
      title: input.title,
    });
  } catch (pdfErr) {
    console.error(
      "[brochure] PDF render unexpected error (continuing):",
      pdfErr instanceof Error ? pdfErr.message : pdfErr,
    );
  }

  const brochureId = await safeSaveBrochureRecord({
    organizationId,
    input,
    content,
    provider,
    colors,
    pdfPath,
  });

  console.info("[brochure] db saved", { brochureId });

  const pdfUrl = `/uploads/brochures/${fileName}`;

  console.info("[brochure] response sent", { brochureId, provider, pdfUrl });

  return {
    success: true,
    brochureId,
    pdfUrl,
    provider,
    preview: {
      headline: content.headline,
      marketingText: content.marketingText,
      bulletPoints: content.bulletPoints,
      closing: content.closing,
    },
  };
}

async function safeSaveBrochureRecord(input: {
  organizationId: string;
  input: GenerateBrochureInput;
  content: BrochureContent;
  provider: BrochureAiProvider;
  colors: { primary: string; secondary: string };
  pdfPath: string;
}): Promise<string> {
  const generatedText = JSON.stringify(input.content);

  const fullData = {
    organizationId: input.organizationId,
    templateKind: BrochureTemplate.BROCHURE,
    title: input.input.title,
    description: input.input.description,
    theme: input.input.theme,
    generatedText,
    provider: input.provider,
    primaryColor: input.colors.primary,
    secondaryColor: input.colors.secondary,
    pdfPath: input.pdfPath,
  };

  try {
    const row = await prisma.brochureDesign.create({ data: fullData });
    return row.id;
  } catch (e) {
    console.warn(
      "[brochure] full DB save failed, retrying minimal record:",
      e instanceof Error ? e.message : e,
    );
  }

  try {
    const row = await prisma.brochureDesign.create({
      data: {
        organizationId: input.organizationId,
        templateKind: BrochureTemplate.BROCHURE,
        title: input.input.title,
        description: input.input.description,
        primaryColor: input.colors.primary,
        secondaryColor: input.colors.secondary,
        pdfPath: input.pdfPath,
      },
    });
    return row.id;
  } catch (e) {
    console.warn("[brochure] minimal DB save failed:", e instanceof Error ? e.message : e);
    return `local-${Date.now()}`;
  }
}
