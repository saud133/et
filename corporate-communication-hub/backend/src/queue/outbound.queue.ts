import { Queue, Worker, type ConnectionOptions } from "bullmq";
import { Redis } from "ioredis";
import { DeliveryStatus } from "@prisma/client";
import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { dispatchOutbound } from "../integrations/dispatcher.js";

const prisma = getPrisma();

let queue: Queue | null = null;
let worker: Worker | null = null;
let redisActive = false;
let redisProbeDone = false;
let redisProbeFailed = false;
let warnedRedisUnavailable = false;

function redisUrl(): string | undefined {
  const url = getEnv().REDIS_URL?.trim();
  return url || undefined;
}

function connection(): ConnectionOptions | null {
  if (!redisActive) return null;
  const url = redisUrl();
  if (!url) return null;
  return { url };
}

export type RedisHealthStatus = "ok" | "disabled" | "unavailable";

export function getRedisStatus(): RedisHealthStatus {
  const url = redisUrl();
  if (!url) return "disabled";
  if (redisActive) return "ok";
  return "unavailable";
}

async function probeRedis(url: string): Promise<boolean> {
  const client = new Redis(url, {
    maxRetriesPerRequest: 1,
    connectTimeout: 2500,
    lazyConnect: true,
    enableOfflineQueue: false,
  });
  try {
    await client.connect();
    await client.ping();
    return true;
  } catch {
    return false;
  } finally {
    client.disconnect();
  }
}

/** يتحقق من Redis عند التشغيل — إن فشل الاتصال يُعطّل الطابور دون إيقاف API. */
export async function initOutboundQueue(): Promise<void> {
  if (redisProbeDone) return;
  redisProbeDone = true;

  const url = redisUrl();
  if (!url) {
    console.log("[queue] Redis غير مفعّل — الإرسال المباشر (وضع التطوير)");
    return;
  }

  const ok = await probeRedis(url);
  if (!ok) {
    redisProbeFailed = true;
    warnRedisOnce();
    return;
  }

  redisActive = true;
  startOutboundWorker();
  console.log("[queue] Redis متصل — طابور BullMQ مفعّل");
}

function warnRedisOnce(): void {
  if (warnedRedisUnavailable) return;
  warnedRedisUnavailable = true;
  console.warn(
    "[queue] تعذر الاتصال بـ Redis — سيتم تنفيذ الإرسال مباشرة. لتفعيل الطابور شغّل Redis أو اترك REDIS_URL فارغًا.",
  );
}

export async function enqueueOutbound(outboundId: string): Promise<void> {
  const conn = connection();
  if (!conn) {
    await processOutboundJob(outboundId);
    return;
  }

  try {
    if (!queue) {
      queue = new Queue("outbound", { connection: conn });
    }
    await queue.add("send", { outboundId }, { attempts: 3, backoff: { type: "exponential", delay: 5000 } });
  } catch {
    warnRedisOnce();
    await processOutboundJob(outboundId);
  }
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

  worker.on("error", (err) => {
    if (redisProbeFailed) return;
    warnRedisOnce();
    console.warn("[queue] خطأ عامل BullMQ:", err instanceof Error ? err.message : err);
  });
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
