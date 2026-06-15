import type {
  EmployeeOfferCategory,
  EmployeeOfferContactMethod,
  EmployeeOfferLeadStatus,
  EmployeeOfferNegotiationPriority,
  Prisma,
} from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import type { ExtractedEmployeeOffer } from "./employee-offers-fallback-parser.js";

const prisma = getPrisma();

export type ListEmployeeOffersQuery = {
  category?: EmployeeOfferCategory;
  status?: EmployeeOfferLeadStatus;
  city?: string;
  priority?: EmployeeOfferNegotiationPriority;
  q?: string;
  dateFrom?: string;
  dateTo?: string;
  skip?: number;
  take?: number;
};

export type CreateEmployeeOfferInput = ExtractedEmployeeOffer & {
  providerType?: string | null;
  contactName?: string | null;
  socialUrl?: string | null;
  sourceName?: string | null;
  status?: EmployeeOfferLeadStatus;
  validFrom?: string | null;
  validUntil?: string | null;
  notes?: string | null;
};

export async function listEmployeeOffers(organizationId: string, query: ListEmployeeOffersQuery) {
  const where: Prisma.EmployeeOfferLeadWhereInput = { organizationId };

  if (query.category) where.category = query.category;
  if (query.status) where.status = query.status;
  if (query.city) where.city = { contains: query.city, mode: "insensitive" };
  if (query.priority) where.negotiationPriority = query.priority;
  if (query.q?.trim()) {
    where.OR = [
      { providerName: { contains: query.q, mode: "insensitive" } },
      { offerTitle: { contains: query.q, mode: "insensitive" } },
      { description: { contains: query.q, mode: "insensitive" } },
    ];
  }
  if (query.dateFrom || query.dateTo) {
    where.createdAt = {};
    if (query.dateFrom) where.createdAt.gte = new Date(query.dateFrom);
    if (query.dateTo) where.createdAt.lte = new Date(query.dateTo);
  }

  const [items, total, stats] = await Promise.all([
    prisma.employeeOfferLead.findMany({
      where,
      orderBy: [{ negotiationPriority: "desc" }, { createdAt: "desc" }],
      skip: query.skip ?? 0,
      take: Math.min(query.take ?? 50, 100),
    }),
    prisma.employeeOfferLead.count({ where }),
    prisma.employeeOfferLead.groupBy({
      by: ["status"],
      where: { organizationId },
      _count: { _all: true },
    }),
  ]);

  const highPriority = await prisma.employeeOfferLead.count({
    where: { organizationId, negotiationPriority: "high", status: { notIn: ["archived", "rejected"] } },
  });

  const statusMap = Object.fromEntries(stats.map((s) => [s.status, s._count._all]));

  return {
    items,
    total,
    stats: {
      new: statusMap.new ?? 0,
      highPriority,
      negotiating: statusMap.negotiating ?? 0,
      approved: statusMap.approved ?? 0,
      contacted: statusMap.contacted ?? 0,
    },
  };
}

export async function getEmployeeOfferById(organizationId: string, id: string) {
  return prisma.employeeOfferLead.findFirst({
    where: { id, organizationId },
    include: {
      contactLogs: { orderBy: { contactDate: "desc" } },
    },
  });
}

function normalizeKeyPart(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/** منع التكرار: جهة + خصم + مدينة — يحدّث lastSeenAt عند التطابق */
export async function upsertEmployeeOfferLead(
  organizationId: string,
  userId: string | undefined,
  input: CreateEmployeeOfferInput,
) {
  const existing = await findDuplicateLead(organizationId, input);

  if (existing) {
    return prisma.employeeOfferLead.update({
      where: { id: existing.id },
      data: {
        lastSeenAt: new Date(),
        description: input.description || existing.description,
        discountPercent: input.discountPercent ?? existing.discountPercent,
        discountText: input.discountText ?? existing.discountText,
        negotiationPriority: input.negotiationPriority ?? existing.negotiationPriority,
        sourceUrl: input.sourceUrl ?? existing.sourceUrl,
        sourceName: input.sourceName ?? existing.sourceName,
      },
    });
  }

  return prisma.employeeOfferLead.create({
    data: {
      organizationId,
      category: input.category,
      providerName: input.providerName,
      providerType: input.providerType ?? null,
      offerTitle: input.offerTitle,
      description: input.description,
      discountPercent: input.discountPercent ?? null,
      discountText: input.discountText ?? null,
      city: input.city ?? null,
      region: input.region ?? null,
      contactName: input.contactName ?? null,
      contactPhone: input.contactPhone ?? null,
      contactEmail: input.contactEmail ?? null,
      websiteUrl: input.websiteUrl ?? null,
      socialUrl: input.socialUrl ?? null,
      sourceUrl: input.sourceUrl ?? null,
      sourceName: input.sourceName ?? null,
      confidenceScore: input.confidenceScore ?? null,
      negotiationPriority: input.negotiationPriority ?? "medium",
      status: input.status ?? "new",
      validFrom: input.validFrom ? new Date(input.validFrom) : null,
      validUntil: input.validUntil ? new Date(input.validUntil) : null,
      notes: input.notes ?? null,
      createdBy: userId ?? null,
    },
  });
}

export async function createEmployeeOfferLead(
  organizationId: string,
  userId: string | undefined,
  input: CreateEmployeeOfferInput,
) {
  return upsertEmployeeOfferLead(organizationId, userId, input);
}

async function findDuplicateLead(organizationId: string, input: CreateEmployeeOfferInput) {
  const provider = normalizeKeyPart(input.providerName);
  const city = normalizeKeyPart(input.city);
  const discountKey =
    input.discountPercent != null
      ? String(input.discountPercent)
      : normalizeKeyPart(input.discountText);

  const candidates = await prisma.employeeOfferLead.findMany({
    where: {
      organizationId,
      providerName: { equals: input.providerName, mode: "insensitive" },
    },
    take: 50,
  });

  return (
    candidates.find((row) => {
      const rowCity = normalizeKeyPart(row.city);
      const rowDiscount =
        row.discountPercent != null
          ? String(row.discountPercent)
          : normalizeKeyPart(row.discountText);
      return (
        normalizeKeyPart(row.providerName) === provider &&
        rowCity === city &&
        rowDiscount === discountKey
      );
    }) ?? null
  );
}

export async function patchEmployeeOfferLead(
  organizationId: string,
  id: string,
  data: Prisma.EmployeeOfferLeadUpdateInput,
) {
  const row = await prisma.employeeOfferLead.findFirst({ where: { id, organizationId } });
  if (!row) return null;
  return prisma.employeeOfferLead.update({ where: { id }, data });
}

export async function addEmployeeOfferContactLog(
  organizationId: string,
  offerLeadId: string,
  userId: string | undefined,
  input: {
    contactMethod: EmployeeOfferContactMethod;
    contactDate: string;
    contactPerson?: string | null;
    summary: string;
    nextAction?: string | null;
    nextActionDate?: string | null;
  },
) {
  const lead = await prisma.employeeOfferLead.findFirst({
    where: { id: offerLeadId, organizationId },
  });
  if (!lead) return null;

  const log = await prisma.employeeOfferContactLog.create({
    data: {
      offerLeadId,
      contactMethod: input.contactMethod,
      contactDate: new Date(input.contactDate),
      contactPerson: input.contactPerson ?? null,
      summary: input.summary,
      nextAction: input.nextAction ?? null,
      nextActionDate: input.nextActionDate ? new Date(input.nextActionDate) : null,
      createdBy: userId ?? null,
    },
  });

  await prisma.employeeOfferLead.update({
    where: { id: offerLeadId },
    data: { status: "contacted", updatedAt: new Date() },
  });

  return log;
}
