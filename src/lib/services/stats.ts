import { prisma } from "@/lib/prisma";

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Small actionable counts for nav badges: drafts awaiting approval and
 *  follow-ups that are due now. */
export async function getNavBadges() {
  const [drafts, dueFollowups, inbound] = await Promise.all([
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Draft" } }),
    prisma.opportunity.count({
      where: { status: { in: ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] }, followupAt: { not: null, lte: new Date() } },
    }),
    prisma.emailMessage.count({ where: { direction: "Inbound", receivedAt: { gte: new Date(Date.now() - 7 * 86400000) } } }),
  ]);
  return { "/messages": drafts, "/inbox": inbound, "/followups": dueFollowups } as Record<string, number>;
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
    prisma.opportunity.count({ where: { status: { in: ["Qualified", "Contacted", "Replied", "Meeting", "Quote"] } } }),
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

// Per-stage dwell time: for each active stage, how long the opportunities sitting
// there have been there (since the latest status_change into it, else since created).
// Pinpoints where deals stall — complements the funnel's conversion bottleneck.
export async function getStageAging() {
  const STAGES: { status: string; label: string }[] = [
    { status: "New", label: "جديدة" },
    { status: "Qualified", label: "مؤهّلة" },
    { status: "Contacted", label: "تم التواصل" },
    { status: "Replied", label: "ردّ وارد" },
    { status: "Meeting", label: "اجتماع" },
    { status: "Quote", label: "عرض سعر" },
  ];
  const opps = await prisma.opportunity.findMany({
    where: { status: { in: STAGES.map((s) => s.status) as any } },
    select: {
      status: true,
      createdAt: true,
      activities: {
        where: { type: "status_change" },
        select: { createdAt: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });
  const now = Date.now();
  const days = (d: Date) => Math.max(0, Math.floor((now - new Date(d).getTime()) / 86400000));
  const rows = STAGES.map((s) => {
    const items = opps.filter((o) => o.status === s.status);
    const ages = items.map((o) => days((o.activities[0]?.createdAt ?? o.createdAt) as any));
    const avgDays = ages.length ? Math.round(ages.reduce((a, b) => a + b, 0) / ages.length) : 0;
    const maxDays = ages.length ? Math.max(...ages) : 0;
    return { ...s, count: items.length, avgDays, maxDays };
  });
  const active = rows.filter((r) => r.count > 0);
  const slowest = active.length ? active.reduce((m, r) => (r.avgDays > m.avgDays ? r : m)) : null;
  const maxAvg = active.length ? Math.max(...active.map((r) => r.avgDays), 1) : 1;
  return { rows, active, slowest, maxAvg };
}

export async function getFunnel() {
  const [companies, opps] = await Promise.all([
    prisma.company.count(),
    prisma.opportunity.findMany({
      select: { status: true, estimatedValue: true, dealValue: true, qualificationScore: true, createdAt: true },
    }),
  ]);

  const has = (arr: string[]) => opps.filter((o) => arr.includes(o.status)).length;
  const qualified = has(["Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won"]);
  const contacted = has(["Contacted", "Replied", "Meeting", "Quote", "Won"]);
  const replied = has(["Replied", "Meeting", "Quote", "Won"]);
  const meeting = has(["Meeting", "Quote", "Won"]);
  const quote = has(["Quote", "Won"]);
  const won = has(["Won"]);
  const lost = has(["Lost"]);

  const open = opps.filter((o) => !["Won", "Lost"].includes(o.status));
  const sumVal = (list: typeof opps) => list.reduce((s, o) => s + (o.estimatedValue ?? 0), 0);
  const pipelineValue = sumVal(open);
  const weightedValue = open.reduce((s, o) => s + (o.estimatedValue ?? 0) * (o.qualificationScore / 100), 0);
  // Won value prefers the recorded deal value (stored in halalas) over the estimate.
  const wonValue = opps
    .filter((o) => o.status === "Won")
    .reduce((s, o) => s + (o.dealValue != null ? o.dealValue / 100 : o.estimatedValue ?? 0), 0);

  // The funnel runs on opportunities (same unit, monotonically narrowing).
  // Companies is top-of-funnel context, not a funnel bar.
  const stages = [
    { key: "opportunities", label: "فرص مسجّلة", count: opps.length },
    { key: "qualified", label: "مؤهّلة", count: qualified },
    { key: "contacted", label: "تم التواصل", count: contacted },
    { key: "replied", label: "ردّ وارد", count: replied },
    { key: "meeting", label: "اجتماع", count: meeting },
    { key: "quote", label: "عرض سعر", count: quote },
    { key: "won", label: "مكسوبة", count: won },
  ];

  // Conversion per transition + the weakest step (bottleneck).
  const conversions = stages.slice(1).map((s, i) => {
    const prev = stages[i].count;
    return { from: stages[i].label, to: s.label, pct: prev > 0 ? Math.round((s.count / prev) * 100) : 0, prev };
  });
  const candidates = conversions.filter((c) => c.prev >= 2);
  const bottleneck = candidates.length
    ? candidates.reduce((min, c) => (c.pct < min.pct ? c : min))
    : null;

  // Aging of open opportunities (true age since creation — not last edit).
  const ageDays = (d: Date) => Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
  const openAges = open.map((o) => ageDays(o.createdAt as any));
  const openAvgAgeDays = openAges.length ? Math.round(openAges.reduce((s, n) => s + n, 0) / openAges.length) : 0;
  const openOldestDays = openAges.length ? Math.max(...openAges) : 0;

  return {
    companies,
    stages,
    conversions,
    bottleneck,
    lost,
    pipelineValue,
    weightedValue,
    wonValue,
    winRate: opps.length ? Math.round((won / opps.length) * 100) : 0,
    openCount: open.length,
    openAvgAgeDays,
    openOldestDays,
  };
}

/** Timeline/schedule: due + upcoming follow-ups, and recently sent messages. */
export async function getSchedule() {
  const now = new Date();
  const [followups, recentSent] = await Promise.all([
    prisma.opportunity.findMany({
      where: { followupAt: { not: null }, status: { notIn: ["Won", "Lost"] } },
      orderBy: { followupAt: "asc" },
      take: 50,
      include: { company: true },
    }),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", sentAt: { not: null } },
      orderBy: { sentAt: "desc" },
      take: 30,
      include: { company: true },
    }),
  ]);
  const due = followups.filter((o) => o.followupAt && new Date(o.followupAt) <= now);
  const upcoming = followups.filter((o) => o.followupAt && new Date(o.followupAt) > now);
  return { due, upcoming, recentSent };
}

/** Per-campaign performance for the analytics comparison. */
export async function getCampaignsPerformance() {
  const campaigns = await prisma.campaign.findMany({
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      companies: { select: { id: true } },
      opportunities: { select: { status: true, estimatedValue: true, companyId: true } },
    },
  });
  return campaigns.map((c) => {
    const opps = c.opportunities;
    const has = (arr: string[]) => opps.filter((o) => arr.includes(o.status)).length;
    const contacted = has(["Contacted", "Replied", "Won"]);
    const replied = has(["Replied", "Won"]);
    const won = has(["Won"]);
    const open = opps.filter((o) => !["Won", "Lost"].includes(o.status));
    const pipeline = open.reduce((s, o) => s + (o.estimatedValue ?? 0), 0);
    // Distinct companies this campaign actually touched: those explicitly linked
    // plus those with an opportunity in it (upsert_opportunity may not link the
    // company, so the many-to-many count alone understated it).
    const companyIds = new Set<string>(c.companies.map((x) => x.id));
    for (const o of opps) if (o.companyId) companyIds.add(o.companyId);
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      companies: companyIds.size,
      opportunities: opps.length,
      qualified: has(["Qualified", "Contacted", "Replied", "Won"]),
      contacted,
      replied,
      won,
      replyRate: contacted ? Math.round((replied / contacted) * 100) : 0,
      winRate: opps.length ? Math.round((won / opps.length) * 100) : 0,
      pipeline,
    };
  });
}

/** Daily counts over the last `days` days for the dashboard trend chart. */
export async function getActivitySeries(days = 14) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const [companies, opps, sent, replies] = await Promise.all([
    prisma.company.findMany({ where: { discoveredAt: { gte: since } }, select: { discoveredAt: true } }),
    prisma.opportunity.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", sentAt: { gte: since } },
      select: { sentAt: true },
    }),
    prisma.emailMessage.findMany({
      where: { direction: "Inbound", createdAt: { gte: since } },
      select: { createdAt: true },
    }),
  ]);

  const dayKey = (d: Date) => {
    const x = new Date(d);
    x.setHours(0, 0, 0, 0);
    return x.getTime();
  };
  const buckets: { day: number; companies: number; opportunities: number; sent: number; replies: number }[] = [];
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    buckets.push({ day: d.getTime(), companies: 0, opportunities: 0, sent: 0, replies: 0 });
  }
  const idx = new Map(buckets.map((b, i) => [b.day, i]));
  const bump = (d: Date | null, field: "companies" | "opportunities" | "sent" | "replies") => {
    if (!d) return;
    const i = idx.get(dayKey(d));
    if (i !== undefined) buckets[i][field]++;
  };
  companies.forEach((c) => bump(c.discoveredAt, "companies"));
  opps.forEach((o) => bump(o.createdAt, "opportunities"));
  sent.forEach((e) => bump(e.sentAt, "sent"));
  replies.forEach((e) => bump(e.createdAt, "replies"));

  return buckets;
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
