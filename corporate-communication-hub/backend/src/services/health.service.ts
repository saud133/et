import { getEnv } from "../config/env.js";
import { getPrisma } from "../lib/prisma.js";
import { getRedisStatus } from "../queue/outbound.queue.js";

export type HealthPayload = {
  status: "ok" | "degraded";
  database: "ok" | "error";
  redis: "ok" | "disabled" | "unavailable";
  environment: string;
  timestamp: string;
  service: string;
};

export async function getHealthStatus(): Promise<HealthPayload> {
  const env = getEnv();
  let database: HealthPayload["database"] = "ok";

  try {
    const prisma = getPrisma();
    await prisma.$queryRaw`SELECT 1`;
  } catch {
    database = "error";
  }

  const redis = getRedisStatus();
  const status = database === "ok" ? "ok" : "degraded";

  return {
    status,
    database,
    redis,
    environment: env.NODE_ENV,
    timestamp: new Date().toISOString(),
    service: "corporate-communication-hub-api",
  };
}
