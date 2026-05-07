import type { CampaignStatus, Prisma } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { HttpError } from "../utils/HttpError.js";

const prisma = getPrisma();

export async function listCampaigns(organizationId: string, params: { status?: CampaignStatus; skip?: number; take?: number }) {
  const where = {
    organizationId,
    archivedAt: null,
    ...(params.status ? { status: params.status } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.campaign.findMany({
      where,
      orderBy: { startDate: "desc" },
      skip: params.skip ?? 0,
      take: Math.min(params.take ?? 25, 100),
    }),
    prisma.campaign.count({ where }),
  ]);
  return { items, total };
}

export async function createCampaign(
  organizationId: string,
  input: {
    name: string;
    description?: string;
    eventKind?: string;
    startDate: Date;
    endDate: Date;
    targetAudience?: Record<string, unknown>;
    messageDraft?: string;
    status?: CampaignStatus;
  },
) {
  return prisma.campaign.create({
    data: {
      organizationId,
      name: input.name,
      description: input.description,
      eventKind: input.eventKind,
      startDate: input.startDate,
      endDate: input.endDate,
      targetAudience: (input.targetAudience ?? {}) as Prisma.InputJsonValue,
      messageDraft: input.messageDraft,
      status: input.status ?? "DRAFT",
    },
  });
}

export async function updateCampaign(
  organizationId: string,
  id: string,
  input: Partial<{
    name: string;
    description: string | null;
    status: CampaignStatus;
    performanceStats: Record<string, unknown>;
    archivedAt: Date | null;
  }>,
) {
  const row = await prisma.campaign.findFirst({ where: { id, organizationId } });
  if (!row) throw new HttpError(404, "الحملة غير موجودة");
  return prisma.campaign.update({
    where: { id },
    data: {
      ...input,
      performanceStats: input.performanceStats as Prisma.InputJsonValue | undefined,
    },
  });
}
