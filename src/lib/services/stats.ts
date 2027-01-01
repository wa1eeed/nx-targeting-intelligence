import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { humanReplyWhere } from "@/lib/reply-classify";
import { queueLaneWhere, ENGAGED_STATUSES } from "./campaign-gates";
import { pipelineCoverage } from "@/lib/campaign-metrics";
import { NOT_TEST_COMPANY, NOT_TEST_OPPORTUNITY, NOT_TEST_EMAIL } from "./test-data";
import { COUNTER_DEFINITIONS } from "@/lib/counter-definitions";
import { TASK_NEEDS_ACTION_STATUSES } from "@/lib/task-lanes";
import { pendingLessonCount } from "@/lib/lessons";

/** Pending «تعليمات معتمدة» proposals awaiting owner decision (2027-01-01:
 *  they lived only inside Settings, so the owner never knew). */
export async function getPendingLessonsCount(): Promise<number> {
  const row = await prisma.setting.findUnique({ where: { id: "singleton" }, select: { learnings: true } }).catch(() => null);
  return pendingLessonCount(row?.learnings);
}

/** Test-data exclusion (2026-12-29): every stat/counter/report in this
 *  module counts real companies only. Explicit test views go through the
 *  includeTest/onlyTest filters in companies/opportunities services. */
const NT_C = NOT_TEST_COMPANY as any;
const NT_O = NOT_TEST_OPPORTUNITY as any;
const NT_E = NOT_TEST_EMAIL as any;
import {
  ACTIVE_STATUSES, QUALIFIED_ACTIVE_STATUSES, OPEN_STATUSES, LOSS_REASONS,
  funnelCounts, winRateAll, winRateDecided, pctOf, taskQueueHealth,
} from "@/lib/metrics";

/** Frozen campaigns contribute no attention counts anywhere. */
const EXECUTABLE_CAMPAIGN = {
  OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
};

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Small actionable counts for nav badges: drafts awaiting approval and
 *  follow-ups that are due now. */
export async function getNavBadges() {
  const [drafts, dueFollowups, inbound, tasksNeedingAction, pendingLessons] = await Promise.all([
    // Badge = decision needed NOW (owner-approval awaiting + held lanes,
    // single-source definitions). Drafts in an AI approve+send campaign
    // (RestrictedAutoSend) need no owner decision and never inflate it
    // (owner 2026-12-31: 36 such drafts read as «يحتاج اعتمادك»).
    // Ready/scheduled-later never inflate it either.
    prisma.emailMessage.count({ where: { direction: "Outbound", AND: [EXECUTABLE_CAMPAIGN, NT_E], OR: [
      { AND: [queueLaneWhere("awaiting"), { OR: [{ campaignId: null }, { campaign: { is: { mode: { not: "RestrictedAutoSend" } } } }] }] },
      { AND: [queueLaneWhere("held")] },
    ] } as any }),
    prisma.opportunity.count({
      where: { ...NT_O, status: { in: ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] }, followupAt: { not: null, lte: new Date() }, AND: [EXECUTABLE_CAMPAIGN] } as any,
    }),
    prisma.emailMessage.count({ where: { direction: "Inbound", receivedAt: { gte: new Date(Date.now() - 7 * 86400000) }, AND: [NT_E, humanReplyWhere(Prisma.AnyNull)] } as any }),
    // Tasks badge = needing action (pending + failed), one definition in
    // task-lanes.ts shared with the tab count circles (owner 2026-12-31).
    prisma.task.count({ where: { status: { in: [...TASK_NEEDS_ACTION_STATUSES] } } }),
    getPendingLessonsCount(),
  ]);
  return { "/messages": drafts, "/inbox": inbound, "/followups": dueFollowups, "/tasks": tasksNeedingAction, "/instructions": pendingLessons } as Record<string, number>;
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
    deliveredTotal,
    repliesReceived,
    repliesInboxTotal,
    pendingTasks,
    followupsDue,
    pendingLessons,
  ] = await Promise.all([
    prisma.company.count({ where: NT_C }),
    prisma.opportunity.count({ where: { ...NT_O, status: { in: [...QUALIFIED_ACTIVE_STATUSES] as any } } }),
    prisma.company.count({ where: { ...NT_C, discoveredAt: { gte: today } } }),
    prisma.campaign.count({ where: { status: "Active", sendingPaused: false } }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, AND: [EXECUTABLE_CAMPAIGN, NT_E] } as any }),
    // «رسائل طلعت» ONE definition (2027-01-01): dispatched incl. bounced/
    // complained (sentAt set). Delivered is the separate counter below.
    prisma.emailMessage.count({ where: { direction: "Outbound", sentAt: { not: null }, AND: [NT_E] } as any }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Delivered", "Opened", "Clicked"] }, AND: [NT_E] } as any }),
    prisma.emailMessage.count({ where: { direction: "Inbound", AND: [NT_E, humanReplyWhere(Prisma.AnyNull)] } as any }),
    // Inbox-list scope (all inbound, test included) so the two reply
    // numbers reconcile instead of competing (live audit 2026-12-29: 0 vs 4).
    prisma.emailMessage.count({ where: { direction: "Inbound" } }),
    prisma.task.count({ where: { status: "Pending" } }),
    prisma.opportunity.count({ where: { ...NT_O, followupAt: { lte: new Date() }, status: { in: [...ACTIVE_STATUSES] as any }, AND: [EXECUTABLE_CAMPAIGN] } as any }),
    getPendingLessonsCount(),
  ]);

  return {
    companies,
    qualifiedOpportunities,
    discoveredToday,
    activeCampaigns,
    drafts,
    sentTotal,
    deliveredTotal,
    repliesReceived,
    repliesInboxTotal,
    repliesExcludedAsTest: Math.max(0, repliesInboxTotal - repliesReceived),
    counterDefinitions: {
      sentTotal: COUNTER_DEFINITIONS.sentTotal,
      deliveredTotal: COUNTER_DEFINITIONS.deliveredTotal,
      repliesReceived: COUNTER_DEFINITIONS.repliesReceived,
      repliesInboxTotal: COUNTER_DEFINITIONS.repliesInboxList,
    },
    pendingTasks,
    followupsDue,
    pendingLessons,
  };
}

export async function getPriorityOpportunities(take = 6) {
  return prisma.opportunity.findMany({
    where: { ...NT_O, status: { notIn: ["Won", "Lost"] } } as any,
    orderBy: [{ priority: "desc" }, { qualificationScore: "desc" }],
    take,
    include: { company: true, campaign: true },
  });
}

export async function getRecentOperations(take = 12, skip = 0) {
  const [items, total] = await Promise.all([
    prisma.operationLog.findMany({ orderBy: { createdAt: "desc" }, take, skip }),
    prisma.operationLog.count(),
  ]);
  return Object.assign(items, { total });
}

export async function getActivityFeed(take = 10) {
  // Market-radar: most recently discovered / updated companies with need signals.
  return prisma.company.findMany({
    where: NT_C,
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
    where: { ...NT_O, status: { in: STAGES.map((s) => s.status) as any } } as any,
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
    prisma.company.count({ where: NT_C }),
    prisma.opportunity.findMany({
      where: NT_O,
      select: { status: true, estimatedValue: true, dealValue: true, qualificationScore: true, createdAt: true },
    }),
  ]);

  const stages = funnelCounts(opps.map((o: any) => o.status));
  const won = stages[stages.length - 1].count;
  const lost = opps.filter((o) => o.status === "Lost").length;

  const open = opps.filter((o) => !["Won", "Lost"].includes(o.status));
  // Honest pipeline (2027-01-01): most estimates are empty; coverage says
  // how much of the sum is real input, weighted hides below 50%.
  const coverage = pipelineCoverage(opps as any);
  const pipelineValue = coverage.pipelineValue;
  const weightedValue = coverage.weightedValue;
  // Won value prefers the recorded deal value (stored in halalas) over the estimate.
  const wonValue = opps
    .filter((o) => o.status === "Won")
    .reduce((s, o) => s + (o.dealValue != null ? o.dealValue / 100 : o.estimatedValue ?? 0), 0);

  // Stages come from the Wave 4 metric layer (cumulative, href reproduces count).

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
    pipelineLabel: coverage.label,
    pipelineNote: coverage.note,
    pipelineValuedCount: coverage.valuedCount,
    pipelineCoveragePercent: coverage.coveragePercent,
    showWeighted: coverage.showWeighted,
    wonValue,
    // Denominator: ALL opportunities (label in UI). winRateDecided is the
    // revenue definition: won / (won+lost). Never mix the two labels.
    winRate: winRateAll(won, opps.length),
    winRateDecided: winRateDecided(won, lost),
    openCount: open.length,
    openAvgAgeDays,
    openOldestDays,
  };
}

/** Timeline/schedule: due + upcoming follow-ups, and recently sent messages. */
export const SCHEDULE_PAGE_SIZE = 10;

/**
 * Timeline («المواعيد») truth, owner 2026-12-27: «قادمة 0» beside 26
 * scheduled-later closings read as a contradiction because "upcoming" only
 * counted MANUAL follow-up reminders (opportunity.followupAt) while the
 * automated journey closings lived in the live-status panel above. The
 * timeline now names both kinds explicitly and counts each from its single
 * definition:
 * - due/upcoming: manual reminders the owner set — his decision work.
 * - scheduledLater: automated journey messages («مجدولة لاحقاً» lane via
 *   queueLaneWhere, active unpaused campaigns only) — no owner action;
 *   closings auto-send at due if no reply/bounce/unsubscribe.
 * - recentSent: dispatched history.
 * Every list is paginated (SCHEDULE_PAGE_SIZE) with its true total; pages
 * clamp to the real last page so stale links never render an empty list.
 */
export async function getSchedule(pages: { due?: number; upcoming?: number; auto?: number; sent?: number } = {}) {
  const now = new Date();
  const executable = EXECUTABLE_CAMPAIGN;
  const dueWhere = { ...NT_O, followupAt: { lte: now }, status: { in: ACTIVE_STATUSES.filter((s) => s !== "Replied") as any }, AND: [executable] } as any;
  const upcomingWhere = { ...NT_O, followupAt: { gt: now }, status: { in: ACTIVE_STATUSES.filter((s) => s !== "Replied") as any }, AND: [executable] } as any;
  // Automated lane scope = live-status panel parity: Active unpaused
  // campaigns ONLY (no campaignId:null branch), so this count, the panel
  // above the tabs and /messages?lane=scheduled_later&campaignId=__active__
  // can never disagree (the 26).
  const autoWhere = {
    direction: "Outbound",
    OR: [{ opportunityId: null }, { opportunity: { is: { status: { not: "Replied" } } } }],
    campaign: { is: { status: "Active", sendingPaused: false } },
    AND: [NT_E, queueLaneWhere("scheduled_later", now)],
  } as any;
  const sentWhere = { direction: "Outbound", sentAt: { not: null }, AND: [NT_E] } as any;
  const [dueTotal, upcomingTotal, scheduledLaterTotal, closingTotal, deferredTotal, unstampedTotal, dispatchedTotal] = await Promise.all([
    prisma.opportunity.count({ where: dueWhere }),
    prisma.opportunity.count({ where: upcomingWhere }),
    prisma.emailMessage.count({ where: autoWhere }),
    // scheduled_later is not closings-only: owner-deferred rows live there
    // too, so the KPI names the split instead of calling all 26 «ختامية».
    prisma.emailMessage.count({ where: { ...autoWhere, sendHoldReason: "closing_held" } }),
    prisma.emailMessage.count({ where: { ...autoWhere, sendHoldReason: "deferred_by_owner" } }),
    prisma.emailMessage.count({ where: { ...autoWhere, holdUntil: null } }),
    prisma.emailMessage.count({ where: sentWhere }),
  ]);
  const clamp = (page: number | undefined, total: number) =>
    Math.min(Math.max(1, Math.floor(page ?? 1) || 1), Math.max(1, Math.ceil(total / SCHEDULE_PAGE_SIZE)));
  const duePage = clamp(pages.due, dueTotal);
  const upcomingPage = clamp(pages.upcoming, upcomingTotal);
  const autoPage = clamp(pages.auto, scheduledLaterTotal);
  const sentPage = clamp(pages.sent, dispatchedTotal);
  const skip = (page: number) => (page - 1) * SCHEDULE_PAGE_SIZE;
  const [due, upcoming, scheduledLater, recentSent] = await Promise.all([
    prisma.opportunity.findMany({
      where: dueWhere, orderBy: { followupAt: "asc" },
      take: SCHEDULE_PAGE_SIZE, skip: skip(duePage), include: { company: true },
    }),
    prisma.opportunity.findMany({
      where: upcomingWhere, orderBy: { followupAt: "asc" },
      take: SCHEDULE_PAGE_SIZE, skip: skip(upcomingPage), include: { company: true },
    }),
    prisma.emailMessage.findMany({
      where: autoWhere, orderBy: [{ holdUntil: "asc" }, { createdAt: "asc" }],
      take: SCHEDULE_PAGE_SIZE, skip: skip(autoPage),
      include: { company: true, campaign: { select: { name: true } } },
    }),
    prisma.emailMessage.findMany({
      where: sentWhere, orderBy: { sentAt: "desc" },
      take: SCHEDULE_PAGE_SIZE, skip: skip(sentPage), include: { company: true },
    }),
  ]);
  return {
    due, upcoming, scheduledLater, recentSent,
    dueTotal, upcomingTotal, scheduledLaterTotal, closingTotal, deferredTotal, unstampedTotal, dispatchedTotal,
    dispatchedTotalDefinition: COUNTER_DEFINITIONS.dispatchedTotal,
    duePage, upcomingPage, autoPage, sentPage, pageSize: SCHEDULE_PAGE_SIZE,
  };
}

/** Per-campaign performance for the analytics comparison. */
export async function getCampaignsPerformance() {
  const campaigns = await prisma.campaign.findMany({
    orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
    include: {
      companies: { select: { id: true, isTest: true } },
      opportunities: { select: { status: true, estimatedValue: true, companyId: true, company: { select: { isTest: true } } } },
    },
  });
  return campaigns.map((c) => {
    const opps = (c.opportunities as any[]).filter((o) => !o.company?.isTest);
    const has = (arr: string[]) => opps.filter((o) => arr.includes(o.status)).length;
    const fc = funnelCounts(opps.map((o: any) => o.status));
    const contacted = fc[2].count;
    const replied = fc[3].count;
    const won = has(["Won"]);
    const cov = pipelineCoverage(opps as any);
    const pipeline = cov.pipelineValue;
    // Distinct companies this campaign actually touched: those explicitly linked
    // plus those with an opportunity in it (upsert_opportunity may not link the
    // company, so the many-to-many count alone understated it).
    const companyIds = new Set<string>((c.companies as any[]).filter((x) => !x.isTest).map((x) => x.id));
    for (const o of opps) if (o.companyId) companyIds.add(o.companyId);
    return {
      id: c.id,
      name: c.name,
      status: c.status,
      companies: companyIds.size,
      opportunities: opps.length,
      qualified: fc[1].count,
      contacted,
      replied,
      won,
      // Reply-rate denominator = contacted opportunities, everywhere.
      replyRate: pctOf(replied, contacted),
      winRate: winRateAll(won, opps.length),
      pipeline,
      pipelineLabel: cov.label,
      pipelineCoveragePercent: cov.coveragePercent,
      pipelineValuedCount: cov.valuedCount,
      pipelineOpenCount: cov.openCount,
    };
  });
}

/** Daily counts over the last `days` days for the dashboard trend chart. */
export async function getActivitySeries(days = 14) {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - (days - 1));

  const [companies, opps, sent, replies] = await Promise.all([
    prisma.company.findMany({ where: { ...NT_C, discoveredAt: { gte: since } } as any, select: { discoveredAt: true } }),
    prisma.opportunity.findMany({ where: { ...NT_O, createdAt: { gte: since } } as any, select: { createdAt: true } }),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", sentAt: { gte: since }, AND: [NT_E] } as any,
      select: { sentAt: true },
    }),
    prisma.emailMessage.findMany({
      where: { direction: "Inbound", createdAt: { gte: since }, AND: [NT_E, humanReplyWhere(Prisma.AnyNull)] } as any,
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
    prisma.opportunity.groupBy({ by: ["status"], where: NT_O, _count: { _all: true } }),
    prisma.campaign.findMany({
      where: { status: "Active" },
      select: {
        id: true,
        name: true,
        _count: { select: { companies: true, opportunities: true, emails: true } },
      },
    }),
    prisma.opportunity.count({ where: { ...NT_O, status: "Won" } as any }),
  ]);
  return {
    stats,
    opportunitiesByStatus: byStatus.map((r) => ({ status: r.status, count: r._count._all })),
    campaigns: byCampaign,
    wonCount: recentWins,
  };
}

/** Revenue & ROI from recorded won deals. All money is returned in integer halalas
 *  (divide by 100 for riyals). Annualized value = monthly×12, yearly as-is, one-time
 *  as-is — so recurring and one-off deals compare on one yearly scale. */
export async function getRevenue() {
  const [won, lostCount] = await Promise.all([
    prisma.opportunity.findMany({
      where: { ...NT_O, status: "Won" } as any,
      select: {
        dealValue: true,
        dealContractType: true,
        dealClosedAt: true,
        estimatedValue: true,
        need: true,
        campaignId: true,
        company: { select: { nameAr: true } },
        campaign: { select: { name: true } },
      },
    }),
    prisma.opportunity.count({ where: { ...NT_O, status: "Lost" } as any }),
  ]);

  type Row = (typeof won)[number];
  // Per-deal value in halalas; fall back to the estimate (SAR→halalas) if no deal recorded.
  const dealHalalas = (o: Row) => (o.dealValue != null ? o.dealValue : Math.round((o.estimatedValue ?? 0) * 100));
  const annualized = (o: Row) => (o.dealContractType === "monthly" ? dealHalalas(o) * 12 : dealHalalas(o));

  let oneTime = 0;
  let mrr = 0;
  let yearly = 0;
  for (const o of won) {
    const v = dealHalalas(o);
    if (o.dealContractType === "monthly") mrr += v;
    else if (o.dealContractType === "yearly") yearly += v;
    else oneTime += v;
  }
  const arr = mrr * 12;
  const annualRevenue = oneTime + arr + yearly;
  const wonCount = won.length;
  const avgDeal = wonCount ? Math.round(won.reduce((s, o) => s + annualized(o), 0) / wonCount) : 0;
  const winRate = winRateDecided(wonCount, lostCount);

  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const thisMonth = won.filter((o) => o.dealClosedAt && new Date(o.dealClosedAt) >= monthStart);
  const thisMonthValue = thisMonth.reduce((s, o) => s + annualized(o), 0);

  const byCampMap = new Map<string, { name: string; count: number; value: number }>();
  for (const o of won) {
    const key = o.campaignId ?? "none";
    const name = o.campaign?.name ?? "بدون حملة";
    const cur = byCampMap.get(key) ?? { name, count: 0, value: 0 };
    cur.count += 1;
    cur.value += annualized(o);
    byCampMap.set(key, cur);
  }
  const byCampaign = [...byCampMap.values()].sort((a, b) => b.value - a.value);

  const recentWins = won
    .filter((o) => o.dealClosedAt)
    .sort((a, b) => new Date(b.dealClosedAt as Date).getTime() - new Date(a.dealClosedAt as Date).getTime())
    .slice(0, 6)
    .map((o) => ({ company: o.company?.nameAr ?? "—", need: o.need, value: annualized(o), contract: o.dealContractType, at: o.dealClosedAt }));

  return { oneTime, mrr, arr, yearly, annualRevenue, wonCount, lostCount, avgDeal, winRate, thisMonthCount: thisMonth.length, thisMonthValue, byCampaign, recentWins };
}

/** Distribution of loss reasons across Lost opportunities (win/loss analysis).
 *  outcomeReason is stored as "<reason> — <note>"; we group by the reason part. */
export async function getLossBreakdown() {
  const lost = await prisma.opportunity.findMany({
    where: { ...NT_O, status: "Lost" } as any,
    select: { outcomeReason: true },
  });
  const KNOWN: readonly string[] = LOSS_REASONS;
  const map = new Map<string, number>();
  for (const o of lost) {
    const raw = (o.outcomeReason ?? "").trim();
    const reason = raw.split(" — ")[0].trim();
    const key = KNOWN.includes(reason) ? reason : raw ? "أخرى" : "غير محدد";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  const total = lost.length;
  const rows = [...map.entries()]
    .map(([reason, count]) => ({ reason, count, pct: total ? Math.round((count / total) * 100) : 0 }))
    .sort((a, b) => b.count - a.count);
  return { total, rows };
}

/** Monthly realized revenue for the last `months` months (closed won deals, annualized
 *  value in halalas). Includes empty months so the trend is continuous. */
export async function getRevenueByMonth(months = 6) {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);
  const won = await prisma.opportunity.findMany({
    where: { ...NT_O, status: "Won", dealClosedAt: { gte: start } } as any,
    select: { dealValue: true, dealContractType: true, estimatedValue: true, dealClosedAt: true },
  });
  // Annualized value in halalas (monthly ×12), consistent with getRevenue.
  const annualized = (o: (typeof won)[number]) =>
    o.dealValue != null ? (o.dealContractType === "monthly" ? o.dealValue * 12 : o.dealValue) : Math.round((o.estimatedValue ?? 0) * 100);

  const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
  const buckets: { key: string; label: string; value: number; count: number }[] = [];
  for (let i = 0; i < months; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - (months - 1) + i, 1);
    buckets.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: AR_MONTHS[d.getMonth()], value: 0, count: 0 });
  }
  const index = new Map(buckets.map((b) => [b.key, b]));
  for (const o of won) {
    if (!o.dealClosedAt) continue;
    const d = new Date(o.dealClosedAt);
    const b = index.get(`${d.getFullYear()}-${d.getMonth()}`);
    if (b) {
      b.value += annualized(o);
      b.count += 1;
    }
  }
  const max = Math.max(1, ...buckets.map((b) => b.value));
  return { buckets, max };
}

/** Wave 4 true card counts for the opportunities list — computed over ALL
 *  opportunities (not the loaded page), each matching its card link filter. */
export async function getOpportunityCardCounts() {
  const [awaiting, followupDue, openAgg] = await Promise.all([
    prisma.opportunity.count({
      where: {
        ...NT_O,
        emails: {
          some: { direction: "Outbound", status: { in: [...ENGAGED_STATUSES] } },
          none: { direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] },
        },
      },
    }),
    prisma.opportunity.count({
      where: { ...NT_O, followupAt: { lte: new Date() }, status: { in: [...ACTIVE_STATUSES] as any }, AND: [EXECUTABLE_CAMPAIGN] } as any,
    }),
    prisma.opportunity.aggregate({
      where: { ...NT_O, status: { in: [...OPEN_STATUSES] as any } } as any,
      _sum: { estimatedValue: true },
      _count: { _all: true },
    }),
  ]);
  return { awaiting, followupDue, pipelineOpen: openAgg._sum.estimatedValue ?? 0, openCount: openAgg._count._all };
}

/** Wave 4 task queue: true counts per status + health (oldest pending, stuck). */
export async function getTaskQueueHealth() {
  const [grouped, pendingOldest, stuck] = await Promise.all([
    prisma.task.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.task.findFirst({ where: { status: "Pending" }, orderBy: { createdAt: "asc" }, select: { createdAt: true } }),
    prisma.task.count({ where: { status: "Running", claimExpiresAt: { lt: new Date() } } }),
  ]);
  const counts: Record<string, number> = { Pending: 0, Running: 0, Completed: 0, Failed: 0, Cancelled: 0 };
  for (const g of grouped) counts[g.status] = g._count._all;
  const health = taskQueueHealth(
    [
      ...(pendingOldest ? [{ status: "Pending", createdAt: pendingOldest.createdAt }] : []),
      ...Array.from({ length: stuck }, () => ({ status: "Running", createdAt: new Date(), claimExpiresAt: new Date(0) })),
    ],
    new Date(),
  );
  return {
    counts,
    total: Object.values(counts).reduce((a, b) => a + b, 0),
    oldestPendingAgeHours: health.oldestPendingAgeHours,
    stuck,
  };
}

/** Weekly result card: outcomes first (interested replies, meetings, won),
 *  activity second (sent/opened/clicked) — last 7 days. */
export async function getWeeklyResult(now = new Date()) {
  const from = new Date(now.getTime() - 7 * 86400000);
  const [interestedReplies, replies, meetings, won, sent, opened, clicked] = await Promise.all([
    prisma.emailMessage.count({ where: { direction: "Inbound", receivedAt: { gte: from }, raw: { path: ["_classification"], equals: "interested" }, AND: [NT_E] } as any }),
    prisma.emailMessage.count({ where: { direction: "Inbound", receivedAt: { gte: from }, AND: [NT_E, humanReplyWhere(Prisma.AnyNull)] } as any }),
    prisma.activity.count({ where: { type: "status_change", createdAt: { gte: from }, summary: { contains: "← Meeting" } } }),
    prisma.opportunity.count({ where: { ...NT_O, status: "Won", dealClosedAt: { gte: from } } as any }),
    prisma.emailMessage.count({ where: { direction: "Outbound", sentAt: { gte: from }, AND: [NT_E] } as any }),
    prisma.emailMessage.count({ where: { direction: "Outbound", openedAt: { gte: from }, AND: [NT_E] } as any }),
    prisma.emailMessage.count({ where: { direction: "Outbound", clickedAt: { gte: from }, AND: [NT_E] } as any }),
  ]);
  return { from, interestedReplies, replies, meetings, won, sent, opened, clicked };
}
