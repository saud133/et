import fs from "node:fs";
import PDFDocument from "pdfkit";
import { withTimeout } from "../utils/with-timeout.js";
import type { BrochureContent } from "./brochure-content.parser.js";
import { themeColors, type BrochureTheme } from "./brochure-ai.service.js";
import { buildBrochureHtml, type BuildBrochureHtmlInput } from "./brochure-html.template.js";

const PUPPETEER_TIMEOUT_MS = 45_000;
const PDFKIT_TIMEOUT_MS = 30_000;

function safeStr(value: unknown, fallback = ""): string {
  if (value == null) return fallback;
  const s = String(value).trim();
  return s || fallback;
}

/** لا يرمي استثناء — يُنشئ ملف PDF دائماً إن أمكن. */
export async function renderBrochurePdfFile(input: {
  outputPath: string;
  html: string;
  content: BrochureContent;
  theme: BrochureTheme;
  title: string;
}): Promise<void> {
  const safeContent: BrochureContent = {
    headline: safeStr(input.content.headline, input.title),
    marketingText: safeStr(input.content.marketingText, input.title),
    bulletPoints: Array.isArray(input.content.bulletPoints)
      ? input.content.bulletPoints.map((b) => safeStr(b)).filter(Boolean)
      : ["جودة عالية", "فريق متخصص"],
    closing: safeStr(input.content.closing, "نتشرف بخدمتكم."),
  };

  try {
    await withTimeout(
      renderWithPuppeteer(input.html, input.outputPath),
      PUPPETEER_TIMEOUT_MS,
      "puppeteer",
    );
    if (fileLooksValid(input.outputPath)) {
      console.info("[brochure] pdf generated (puppeteer)");
      return;
    }
  } catch (e) {
    console.warn(
      "[brochure] Puppeteer غير متاح أو تجاوز المهلة:",
      e instanceof Error ? e.message : e,
    );
  }

  try {
    await withTimeout(
      renderWithPdfKit(input.outputPath, safeContent, input.theme, input.title),
      PDFKIT_TIMEOUT_MS,
      "pdfkit",
    );
    if (fileLooksValid(input.outputPath)) {
      console.info("[brochure] pdf generated (pdfkit)");
      return;
    }
  } catch (pdfErr) {
    console.error("[brochure] pdfkit failed:", pdfErr instanceof Error ? pdfErr.message : pdfErr);
  }

  await renderMinimalPdf(input.outputPath, safeContent, input.theme, input.title);
  console.info("[brochure] pdf generated (minimal fallback)");
}

function fileLooksValid(filePath: string): boolean {
  try {
    return fs.existsSync(filePath) && fs.statSync(filePath).size > 100;
  } catch {
    return false;
  }
}

async function renderWithPuppeteer(html: string, outputPath: string): Promise<void> {
  const puppeteer = await import("puppeteer");
  const browser = await puppeteer.default.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load", timeout: 25_000 });
    await page.pdf({
      path: outputPath,
      format: "A4",
      printBackground: true,
      preferCSSPageSize: true,
    });
  } finally {
    await browser.close().catch(() => undefined);
  }
}

async function renderWithPdfKit(
  filePath: string,
  content: BrochureContent,
  theme: BrochureTheme,
  title: string,
): Promise<void> {
  const { primary, secondary } = themeColors(theme);
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);

    doc.rect(0, 0, doc.page.width, 110).fill(primary);
    doc.fillColor("#ffffff").fontSize(20).text(safeStr(content.headline, title), 40, 36, {
      width: doc.page.width - 80,
      align: "right",
    });
    doc.fillColor("#111827").fontSize(11).text(safeStr(title), 40, 130, {
      width: doc.page.width - 80,
      align: "right",
    });
    doc.moveDown(0.5);
    doc
      .fontSize(10)
      .text(safeStr(content.marketingText, title), { align: "right", width: doc.page.width - 80 });
    doc.moveDown(0.5);
    for (const point of content.bulletPoints) {
      doc.text(`• ${safeStr(point)}`, { align: "right", width: doc.page.width - 80 });
    }
    doc.moveDown(0.5);
    doc
      .fillColor(primary)
      .text(safeStr(content.closing, "نتشرف بخدمتكم."), {
        align: "right",
        width: doc.page.width - 80,
      });
    doc.rect(40, doc.page.height - 60, doc.page.width - 80, 5).fill(secondary);
    doc.end();
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });
}

async function renderMinimalPdf(
  filePath: string,
  content: BrochureContent,
  theme: BrochureTheme,
  title: string,
): Promise<void> {
  await renderWithPdfKit(
    filePath,
    {
      headline: safeStr(content.headline, title),
      marketingText: safeStr(content.marketingText, "محتوى بروشور مؤسسي."),
      bulletPoints: content.bulletPoints.length ? content.bulletPoints : ["خدمة متميزة"],
      closing: safeStr(content.closing, "نتشرف بخدمتكم."),
    },
    theme,
    title,
  );
}

export function buildHtmlForBrochure(input: BuildBrochureHtmlInput): string {
  try {
    return buildBrochureHtml(input);
  } catch (e) {
    console.warn("[brochure] HTML template error:", e instanceof Error ? e.message : e);
    const c = input.content;
    return buildBrochureHtml({
      ...input,
      content: {
        headline: safeStr(c.headline, input.title),
        marketingText: safeStr(c.marketingText, input.title),
        bulletPoints: c.bulletPoints?.length ? c.bulletPoints : ["جودة عالية"],
        closing: safeStr(c.closing, "نتشرف بخدمتكم."),
      },
    });
  }
}
