import type { Prisma } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

export async function recordActivity(input: {
  organizationId: string;
  userId?: string;
  action: string;
  entityType: string;
  entityId?: string;
  details?: Record<string, unknown>;
}) {
  await prisma.activity.create({
    data: {
      organizationId: input.organizationId,
      userId: input.userId,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      details: (input.details ?? {}) as Prisma.InputJsonValue,
    },
  });
}
