import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

export async function listUnread(userId: string, organizationId: string) {
  return prisma.notification.findMany({
    where: { userId, organizationId, readAt: null },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function markRead(userId: string, organizationId: string, id: string) {
  return prisma.notification.updateMany({
    where: { id, userId, organizationId },
    data: { readAt: new Date() },
  });
}
