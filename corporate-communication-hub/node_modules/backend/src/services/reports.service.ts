import fs from "node:fs";
import path from "node:path";
import ExcelJS from "exceljs";
import PDFDocument from "pdfkit";
import { Prisma, ReportPeriod } from "@prisma/client";
import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { getDashboardSummary } from "./dashboard.service.js";

const prisma = getPrisma();

export async function listReports(organizationId: string) {
  return prisma.report.findMany({
    where: { organizationId },
    orderBy: { generatedAt: "desc" },
    take: 50,
  });
}

export async function generateReport(orgId: string, period: ReportPeriod, title: string) {
  const summary = await getDashboardSummary(orgId);
  const asObject = summary as unknown as Record<string, unknown>;
  const summaryJson = asObject as unknown as Prisma.InputJsonValue;

  const env = getEnv();
  const dir = path.resolve(env.UPLOAD_DIR, "reports");
  fs.mkdirSync(dir, { recursive: true });

  const base = `${Date.now()}-${period}`;
  const pdfPath = path.join(dir, `${base}.pdf`);
  const excelPath = path.join(dir, `${base}.xlsx`);

  await writePdfReport(pdfPath, title, asObject);
  await writeExcelReport(excelPath, title, asObject);

  return prisma.report.create({
    data: {
      organizationId: orgId,
      period,
      title,
      summaryJson,
      pdfPath,
      excelPath,
    },
  });
}

async function writePdfReport(filePath: string, title: string, data: Record<string, unknown>): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 50 });
    const stream = fs.createWriteStream(filePath);
    doc.pipe(stream);
    doc.fontSize(20).text(title, { align: "right" });
    doc.moveDown();
    doc.fontSize(11).text(JSON.stringify(data, null, 2), { align: "right" });
    doc.end();
    stream.on("finish", () => resolve());
    stream.on("error", reject);
  });
}

async function writeExcelReport(filePath: string, title: string, data: Record<string, unknown>): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("تقرير");
  sheet.addRow(["العنوان", title]);
  sheet.addRow(["البيانات", JSON.stringify(data)]);
  await workbook.xlsx.writeFile(filePath);
}
