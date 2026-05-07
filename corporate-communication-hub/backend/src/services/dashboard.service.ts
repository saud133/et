import { CampaignStatus, DeliveryStatus, MessageStatus, ReportPeriod } from "@prisma/client";
import { getPrisma } from "../lib/prisma.js";

const prisma = getPrisma();

function startOfToday(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(): Date {
  const d = new Date();
  const day = d.getDay();
  const diff = (day + 6) % 7;
  d.setDate(d.getDate() - diff);
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getDashboardSummary(organizationId: string) {
  const todayStart = startOfToday();
  const weekStart = startOfWeek();

  const [
    inboundToday,
    outboundToday,
    pendingTasks,
    activeCampaigns,
    upcomingEvents,
    recentReports,
    weeklyInboundSeries,
    weeklyOutboundSeries,
    categoryBreakdown,
  ] = await Promise.all([
    prisma.message.count({
      where: { organizationId, createdAt: { gte: todayStart }, archivedAt: null },
    }),
    prisma.outboundMessage.count({
      where: {
        organizationId,
        createdAt: { gte: todayStart },
      },
    }),
    prisma.message.count({
      where: {
        organizationId,
        archivedAt: null,
        status: { in: [MessageStatus.NEW, MessageStatus.IN_PROGRESS, MessageStatus.AWAITING_REPLY] },
      },
    }),
    prisma.campaign.count({
      where: {
        organizationId,
        archivedAt: null,
        status: { in: [CampaignStatus.ACTIVE, CampaignStatus.SCHEDULED] },
      },
    }),
    prisma.campaign.findMany({
      where: {
        organizationId,
        archivedAt: null,
        startDate: { gte: new Date() },
      },
      orderBy: { startDate: "asc" },
      take: 5,
      select: {
        id: true,
        name: true,
        startDate: true,
        endDate: true,
        status: true,
        eventKind: true,
      },
    }),
    prisma.report.findMany({
      where: { organizationId, archivedAt: null },
      orderBy: { generatedAt: "desc" },
      take: 5,
      select: {
        id: true,
        title: true,
        period: true,
        generatedAt: true,
      },
    }),
    prisma.$queryRaw<Array<{ day: Date; c: bigint }>>`
      SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS c
      FROM "Message"
      WHERE "organizationId" = ${organizationId}
        AND "createdAt" >= ${weekStart}
        AND "archivedAt" IS NULL
      GROUP BY 1
      ORDER BY 1 ASC`,
    prisma.$queryRaw<Array<{ day: Date; c: bigint }>>`
      SELECT date_trunc('day', "createdAt") AS day, COUNT(*)::bigint AS c
      FROM "OutboundMessage"
      WHERE "organizationId" = ${organizationId}
        AND "createdAt" >= ${weekStart}
      GROUP BY 1
      ORDER BY 1 ASC`,
    prisma.message.groupBy({
      by: ["category"],
      where: { organizationId, archivedAt: null },
      _count: { _all: true },
    }),
  ]);

  const deliveryPending = await prisma.outboundMessage.count({
    where: {
      organizationId,
      deliveryStatus: { in: [DeliveryStatus.PENDING, DeliveryStatus.QUEUED] },
    },
  });

  const weeklyStats = {
    inboundByDay: weeklyInboundSeries.map((row) => ({
      date: row.day.toISOString(),
      count: Number(row.c),
    })),
    outboundByDay: weeklyOutboundSeries.map((row) => ({
      date: row.day.toISOString(),
      count: Number(row.c),
    })),
  };

  const topCategories = categoryBreakdown
    .map((c) => ({ category: c.category, count: c._count._all }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  return {
    inboundToday,
    outboundToday,
    offersApprox: categoryBreakdown.find((x) => x.category === "COMPANY_OFFER")?._count._all ?? 0,
    activeCampaigns,
    upcomingEvents,
    pendingTasks,
    recentReports,
    weeklyStats,
    deliveryPending,
    topCategories,
    generatedAt: new Date().toISOString(),
  };
}

export async function assertOrgReport(orgId: string, period: ReportPeriod) {
  const exists = await prisma.report.findFirst({
    where: { organizationId: orgId, period },
    orderBy: { generatedAt: "desc" },
  });
  return exists;
}
