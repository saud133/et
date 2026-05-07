import type { MessageCategory } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

export async function searchArchive(
  organizationId: string,
  params: {
    q?: string;
    tag?: string;
    category?: MessageCategory;
    kind?: "message" | "campaign" | "report" | "brochure";
    skip?: number;
    take?: number;
  },
) {
  const take = Math.min(params.take ?? 25, 100);
  const skip = params.skip ?? 0;

  const messages =
    params.kind && params.kind !== "message"
      ? { items: [], total: 0 }
      : await searchMessages(organizationId, params, skip, take);

  const campaigns =
    params.kind && params.kind !== "campaign"
      ? { items: [], total: 0 }
      : await searchCampaigns(organizationId, params.q, skip, take);

  const reports =
    params.kind && params.kind !== "report"
      ? { items: [], total: 0 }
      : await searchReports(organizationId, params.q, skip, take);

  const brochures =
    params.kind && params.kind !== "brochure"
      ? { items: [], total: 0 }
      : await searchBrochures(organizationId, params.q, skip, take);

  return { messages, campaigns, reports, brochures };
}

async function searchMessages(
  organizationId: string,
  params: { q?: string; category?: MessageCategory; tag?: string },
  skip: number,
  take: number,
) {
  const where = {
    organizationId,
    archivedAt: { not: null },
    ...(params.category ? { category: params.category } : {}),
    ...(params.q
      ? {
          OR: [
            { subject: { contains: params.q, mode: "insensitive" as const } },
            { body: { contains: params.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(params.tag
      ? {
          tags: {
            some: {
              tag: { name: params.tag },
            },
          },
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.message.findMany({ where, orderBy: { archivedAt: "desc" }, skip, take }),
    prisma.message.count({ where }),
  ]);
  return { items, total };
}

async function searchCampaigns(organizationId: string, q: string | undefined, skip: number, take: number) {
  const where = {
    organizationId,
    archivedAt: { not: null },
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.campaign.findMany({ where, orderBy: { archivedAt: "desc" }, skip, take }),
    prisma.campaign.count({ where }),
  ]);
  return { items, total };
}

async function searchReports(organizationId: string, q: string | undefined, skip: number, take: number) {
  const where = {
    organizationId,
    archivedAt: { not: null },
    ...(q ? { title: { contains: q, mode: "insensitive" as const } } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.report.findMany({ where, orderBy: { generatedAt: "desc" }, skip, take }),
    prisma.report.count({ where }),
  ]);
  return { items, total };
}

async function searchBrochures(organizationId: string, q: string | undefined, skip: number, take: number) {
  const where = {
    organizationId,
    archivedAt: { not: null },
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { description: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };
  const [items, total] = await Promise.all([
    prisma.brochureDesign.findMany({ where, orderBy: { archivedAt: "desc" }, skip, take }),
    prisma.brochureDesign.count({ where }),
  ]);
  return { items, total };
}
