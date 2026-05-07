import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import type { BrochureTemplate } from "@prisma/client";
import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { HttpError } from "../utils/HttpError.js";

const prisma = getPrisma();

export async function listBrochures(organizationId: string) {
  return prisma.brochureDesign.findMany({
    where: { organizationId },
    orderBy: { updatedAt: "desc" },
    take: 50,
  });
}

export async function createBrochure(
  organizationId: string,
  input: {
    templateKind: BrochureTemplate;
    title: string;
    description?: string;
    logoUrl?: string;
    primaryColor: string;
    secondaryColor: string;
  },
) {
  const env = getEnv();
  const dir = path.resolve(env.UPLOAD_DIR, "brochures");
  fs.mkdirSync(dir, { recursive: true });
  const pdfName = `${Date.now()}-${organizationId.slice(0, 8)}.pdf`;
  const pdfPath = path.join(dir, pdfName);

  await renderBrochurePdf(pdfPath, input);

  return prisma.brochureDesign.create({
    data: {
      organizationId,
      templateKind: input.templateKind,
      title: input.title,
      description: input.description,
      logoUrl: input.logoUrl,
      primaryColor: input.primaryColor,
      secondaryColor: input.secondaryColor,
      pdfPath,
    },
  });
}

async function renderBrochurePdf(
  filePath: string,
  input: {
    templateKind: BrochureTemplate;
    title: string;
    description?: string;
    primaryColor: string;
    secondaryColor: string;
  },
): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ size: "A4", margin: 40 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.rect(0, 0, doc.page.width, 120).fill(input.primaryColor);
    doc.fillColor("#ffffff").fontSize(22).text(input.title, 40, 40, { width: doc.page.width - 80, align: "right" });
    doc.fillColor("#111827").fontSize(12).text(`القالب: ${input.templateKind}`, 40, 140, {
      align: "right",
      width: doc.page.width - 80,
    });
    if (input.description) {
      doc.text(input.description, { align: "right", width: doc.page.width - 80 });
    }
    doc.rect(40, doc.page.height - 80, doc.page.width - 80, 6).fill(input.secondaryColor);
    doc.end();
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });
}

export async function archiveBrochure(organizationId: string, id: string, archived: boolean) {
  const row = await prisma.brochureDesign.findFirst({ where: { id, organizationId } });
  if (!row) throw new HttpError(404, "التصميم غير موجود");
  return prisma.brochureDesign.update({
    where: { id },
    data: { archivedAt: archived ? new Date() : null },
  });
}
