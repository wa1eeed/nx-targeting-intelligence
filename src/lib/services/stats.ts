import { prisma } from "@/lib/prisma";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export async function getDashboardStats() {
  const today = startOfToday();
  const [
    companies,
    qualifiedOpportunities,
    discoveredToday,
    activeCampaigns,
    drafts,
    sentTotal,
    repliesReceived,
    pendingTasks,
    followupsDue,
  ] = await Promise.all([
    prisma.company.count(),
    prisma.opportunity.count({ where: { status: { in: ["Qualified", "Contacted", "Replied"] } } }),
    prisma.company.count({ where: { discoveredAt: { gte: today } } }),
    prisma.campaign.count({ where: { status: "Active" } }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] } } }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Sent", "Delivered", "Opened", "Clicked"] } } }),
    prisma.emailMessage.count({ where: { direction: "Inbound" } }),
    prisma.task.count({ where: { status: "Pending" } }),
    prisma.opportunity.count({ where: { followupAt: { lte: new Date() }, status: { notIn: ["Won", "Lost"] } } }),
  ]);

  return {
    companies,
    qualifiedOpportunities,
    discoveredToday,
    activeCampaigns,
    drafts,
    sentTotal,
    repliesReceived,
    pendingTasks,
    followupsDue,
  };
}

export async function getPriorityOpportunities(take = 6) {
  return prisma.opportunity.findMany({
    where: { status: { notIn: ["Won", "Lost"] } },
    orderBy: [{ priority: "desc" }, { qualificationScore: "desc" }],
    take,
    include: { company: true, campaign: true },
  });
}

export async function getRecentOperations(take = 12) {
  return prisma.operationLog.findMany({ orderBy: { createdAt: "desc" }, take });
}

export async function getActivityFeed(take = 10) {
  // Market-radar: most recently discovered / updated companies with need signals.
  return prisma.company.findMany({
    orderBy: { discoveredAt: "desc" },
    take,
    include: { _count: { select: { opportunities: true } } },
  });
}

export async function getFunnel() {
  const [companies, opps] = await Promise.all([
    prisma.company.count(),
    prisma.opportunity.findMany({
      select: { status: true, estimatedValue: true, qualificationScore: true },
    }),
  ]);

  const has = (arr: string[]) => opps.filter((o) => arr.includes(o.status)).length;
  const qualified = has(["Qualified", "Contacted", "Replied", "Won"]);
  const contacted = has(["Contacted", "Replied", "Won"]);
  const replied = has(["Replied", "Won"]);
  const won = has(["Won"]);
  const lost = has(["Lost"]);

  const open = opps.filter((o) => !["Won", "Lost"].includes(o.status));
  const sumVal = (list: typeof opps) => list.reduce((s, o) => s + (o.estimatedValue ?? 0), 0);
  const pipelineValue = sumVal(open);
  const weightedValue = open.reduce((s, o) => s + (o.estimatedValue ?? 0) * (o.qualificationScore / 100), 0);
  const wonValue = sumVal(opps.filter((o) => o.status === "Won"));

  // The funnel runs on opportunities (same unit, monotonically narrowing).
  // Companies is top-of-funnel context, not a funnel bar.
  const stages = [
    { key: "opportunities", label: "فرص مسجّلة", count: opps.length },
    { key: "qualified", label: "مؤهّلة", count: qualified },
    { key: "contacted", label: "تم التواصل", count: contacted },
    { key: "replied", label: "ردّ وارد", count: replied },
    { key: "won", label: "مكسوبة", count: won },
  ];

  return {
    companies,
    stages,
    lost,
    pipelineValue,
    weightedValue,
    wonValue,
    winRate: opps.length ? Math.round((won / opps.length) * 100) : 0,
  };
}

export async function getPerformanceSummary() {
  const [stats, byStatus, byCampaign, recentWins] = await Promise.all([
    getDashboardStats(),
    prisma.opportunity.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.campaign.findMany({
      where: { status: "Active" },
      select: {
        id: true,
        name: true,
        _count: { select: { companies: true, opportunities: true, emails: true } },
      },
    }),
    prisma.opportunity.count({ where: { status: "Won" } }),
  ]);
  return {
    stats,
    opportunitiesByStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })),
    campaigns: byCampaign,
    wonCount: recentWins,
  };
}
