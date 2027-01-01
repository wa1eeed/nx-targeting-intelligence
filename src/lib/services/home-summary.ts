import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getNavBadges, getWeeklyResult, getRecentOperations } from "./stats";
import { getCampaignKpis } from "./campaign-kpis";
import { getBounceGuardState } from "./email-gate";
import { getLiveStatus } from "./live-status";
import { inboxBoxWhere } from "./emails";
import { buildHomeDecisions, homeDecisionTotal } from "@/lib/home-summary";

/**
 * One read for the home page. Every number reuses its single existing
 * definition: messages/followups/instructions from nav badges, tasks from
 * task lanes, open replies from the inbox open scope, bounce from the
 * delivery-stop guard, KPIs from campaign-kpis, queue from live-status.
 * Read-only; a failing slice degrades to its empty state, never a 500.
 */
export async function getHomeSummary() {
  const [badges, openReplies, tasksGrouped, campaigns, bounceGuard, suppressionTotal, kpis, weekly, live, recent] =
    await Promise.all([
      getNavBadges().catch(() => ({}) as Record<string, number>),
      prisma.emailMessage.count({
        where: {
          direction: "Inbound",
          AND: [inboxBoxWhere("inbox"), { raw: { path: ["_doneAt"], equals: Prisma.AnyNull } }],
        } as any,
      }).catch(() => 0),
      prisma.task.groupBy({ by: ["status"], _count: { _all: true } }).catch(() => [] as any[]),
      prisma.campaign.findMany({
        where: { status: { not: "Archived" } },
        orderBy: [{ status: "asc" }, { updatedAt: "desc" }],
        select: { id: true, name: true, status: true, sendingPaused: true, mode: true },
        take: 6,
      }).catch(() => [] as any[]),
      getBounceGuardState().catch(() => null),
      prisma.suppression.count().catch(() => 0),
      getCampaignKpis().catch(() => null),
      getWeeklyResult().catch(() => null),
      getLiveStatus().catch(() => null),
      getRecentOperations(6).catch(() => Object.assign([] as any[], { total: 0 })),
    ]);

  const taskCount = (s: string) =>
    (tasksGrouped as any[]).find((g) => g.status === s)?._count?._all ?? 0;

  const decisions = buildHomeDecisions({
    openReplies,
    pendingInstructions: badges["/instructions"] ?? 0,
    messagesNeedingDecision: badges["/messages"] ?? 0,
    tasksFailed: taskCount("Failed"),
    tasksPending: taskCount("Pending"),
    followupsDue: badges["/followups"] ?? 0,
  });

  return {
    decisions,
    decisionTotal: homeDecisionTotal(decisions),
    campaigns: campaigns as { id: string; name: string; status: string; sendingPaused: boolean; mode: string }[],
    activeCampaigns: (campaigns as any[]).filter((c) => c.status === "Active" && !c.sendingPaused).length,
    bounceGuard,
    suppressionTotal,
    kpis,
    weekly,
    live,
    recent: recent as { id: string; summary: string; status: string; createdAt: Date }[],
  };
}
