import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { DeliveryStatus } from "@prisma/client";
import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { dispatchOutbound } from "../integrations/dispatcher.js";

const prisma = getPrisma();

let queue: Queue | null = null;
let worker: Worker | null = null;

function connection(): ConnectionOptions | null {
  const url = getEnv().REDIS_URL;
  if (!url) return null;
  return { url };
}

export async function enqueueOutbound(outboundId: string): Promise<void> {
  const conn = connection();
  if (!conn) {
    await processOutboundJob(outboundId);
    return;
  }
  if (!queue) {
    queue = new Queue("outbound", { connection: conn });
  }
  await queue.add("send", { outboundId }, { attempts: 3, backoff: { type: "exponential", delay: 5000 } });
}

export function startOutboundWorker(): void {
  const conn = connection();
  if (!conn || worker) return;
  worker = new Worker(
    "outbound",
    async (job) => {
      const outboundId = job.data.outboundId as string;
      await processOutboundJob(outboundId);
    },
    { connection: conn },
  );
}

async function processOutboundJob(outboundId: string): Promise<void> {
  const row = await prisma.outboundMessage.findUnique({ where: { id: outboundId } });
  if (!row) return;

  try {
    await prisma.outboundMessage.update({
      where: { id: outboundId },
      data: { deliveryStatus: DeliveryStatus.SENT },
    });
    await dispatchOutbound(row);
    await prisma.outboundMessage.update({
      where: { id: outboundId },
      data: { deliveryStatus: DeliveryStatus.DELIVERED, sentAt: new Date() },
    });
  } catch (e) {
    const message = e instanceof Error ? e.message : "خطأ غير معروف";
    await prisma.outboundMessage.update({
      where: { id: outboundId },
      data: {
        deliveryStatus: DeliveryStatus.FAILED,
        lastError: message,
      },
    });
  }
}
