import type { ChannelType, DeliveryStatus } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";
import { HttpError } from "../utils/HttpError.js";
import { enqueueOutbound } from "../queue/outbound.queue.js";

const prisma = getPrisma();

export async function listOutbound(
  organizationId: string,
  params: { deliveryStatus?: DeliveryStatus; skip?: number; take?: number },
) {
  const where = {
    organizationId,
    ...(params.deliveryStatus ? { deliveryStatus: params.deliveryStatus } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.outboundMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: params.skip ?? 0,
      take: Math.min(params.take ?? 25, 100),
      include: { createdBy: { select: { id: true, fullName: true } } },
    }),
    prisma.outboundMessage.count({ where }),
  ]);
  return { items, total };
}

export async function createOutbound(input: {
  organizationId: string;
  userId: string;
  channel: ChannelType;
  subject?: string;
  body: string;
  recipients: unknown[];
  scheduledAt?: Date | null;
  queueSend?: boolean;
}) {
  const record = await prisma.outboundMessage.create({
    data: {
      organizationId: input.organizationId,
      channel: input.channel,
      subject: input.subject,
      body: input.body,
      recipients: input.recipients as object[],
      scheduledAt: input.scheduledAt ?? undefined,
      deliveryStatus: input.scheduledAt ? "PENDING" : input.queueSend === false ? "PENDING" : "QUEUED",
      createdByUserId: input.userId,
    },
  });

  if (!input.scheduledAt && input.queueSend !== false) {
    await enqueueOutbound(record.id);
  }

  return record;
}

export async function retryOutbound(organizationId: string, id: string) {
  const row = await prisma.outboundMessage.findFirst({ where: { id, organizationId } });
  if (!row) throw new HttpError(404, "المراسلة غير موجودة");
  await prisma.outboundMessage.update({
    where: { id },
    data: { deliveryStatus: "QUEUED", attempts: { increment: 1 }, lastError: null },
  });
  await enqueueOutbound(id);
  return prisma.outboundMessage.findUnique({ where: { id } });
}
