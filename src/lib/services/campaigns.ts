import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logOperation } from "./logger";
import { isResumeTransition } from "./campaign-gates";
import { funnelCounts, winRateAll, winRateDecided, pctOf } from "@/lib/metrics";

export async function getActiveCampaigns() {
  return prisma.campaign.findMany({
    where: { status: "Active" },
    orderBy: [{ priority: "desc" }, { updatedAt: "desc" }],
    include: { _count: { select: { companies: true, opportunities: true, emails: true } } },
  });
}

export async function listCampaigns() {
  return prisma.campaign.findMany({
    orderBy: [{ status: "asc" }, { priority: "desc" }, { updatedAt: "desc" }],
    include: { _count: { select: { companies: true, opportunities: true, emails: true } } },
  });
}

export async function getCampaignDetails(id: string) {
  return prisma.campaign.findUnique({
    where: { id },
    include: {
      opportunities: {
        orderBy: [{ priority: "desc" }, { qualificationScore: "desc" }],
        include: { company: true, emails: { select: { status: true, direction: true } } },
        take: 100,
      },
      companies: { take: 100, orderBy: { fitScore: "desc" } },
      _count: { select: { companies: true, opportunities: true, emails: true } },
    },
  });
}

/** Performance metrics + run history (tasks) for one campaign. */
export async function getCampaignMetrics(id: string) {
  const [opps, emailsByStatus, inboundCount, tasks] = await Promise.all([
    prisma.opportunity.findMany({
      where: { campaignId: id },
      select: {
        id: true,
        status: true,
        estimatedValue: true,
        qualificationScore: true,
        need: true,
        dealValue: true,
        dealContractType: true,
        dealClosedAt: true,
        company: { select: { nameAr: true } },
      },
    }),
    prisma.emailMessage.groupBy({
      by: ["status"],
      where: { campaignId: id, direction: "Outbound" },
      _count: { _all: true },
    }),
    prisma.emailMessage.count({ where: { campaignId: id, direction: "Inbound" } }),
    prisma.task.findMany({
      where: { campaignId: id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { _count: { select: { logs: true } } },
    }),
  ]);

  const count = (arr: string[]) => opps.filter((o) => arr.includes(o.status)).length;
  const won = count(["Won"]);
  const open = opps.filter((o) => !["Won", "Lost"].includes(o.status));
  const sum = (list: typeof opps) => list.reduce((s, o) => s + (o.estimatedValue ?? 0), 0);
  // A deal's value in riyals: the recorded deal (halalas, monthly annualized ×12)
  // when present, else the estimate.
  const dealSar = (o: (typeof opps)[number]) =>
    o.dealValue != null ? (o.dealContractType === "monthly" ? o.dealValue * 12 : o.dealValue) / 100 : o.estimatedValue ?? 0;

  // Same cumulative funnel definitions as the platform (Wave 4 metric layer),
  // scoped to this campaign; each stage links to its filtered list.
  const fc = funnelCounts(opps.map((o: any) => o.status));
  const oppStages = fc.map((s) => ({
    ...s,
    href: s.key === "opportunities" ? `/opportunities?campaignId=${id}` : s.key === "won" ? `/opportunities?campaignId=${id}&status=Won` : `/opportunities?campaignId=${id}&stage=${s.key}`,
  }));

  const wonDeals = opps
    .filter((o) => o.status === "Won")
    .sort((a, b) => (new Date(b.dealClosedAt ?? 0).getTime()) - (new Date(a.dealClosedAt ?? 0).getTime()))
    .slice(0, 8)
    .map((o) => ({ company: o.company?.nameAr ?? "—", need: o.need, valueSar: dealSar(o), contract: o.dealContractType, at: o.dealClosedAt }));

  const byStatus = (arr: string[]) => emailsByStatus
    .filter((e) => arr.includes(e.status))
    .reduce((s, e) => s + e._count._all, 0);
  const sent = byStatus(["Sent", "Delivered", "Opened", "Clicked"]);
  // Message funnel (owner touch 2026-12-31), one definition from the same
  // status counts: targeted opportunities → sent → delivered-or-better →
  // opened-or-better → clicked → inbound replies.
  const funnel = [
    { key: "targeted", label: "مستهدفة", count: opps.length },
    { key: "sent", label: "طلعت", count: sent },
    { key: "delivered", label: "وصلت", count: byStatus(["Delivered", "Opened", "Clicked"]) },
    { key: "opened", label: "انفتحت", count: byStatus(["Opened", "Clicked"]) },
    { key: "clicked", label: "انضغطت", count: byStatus(["Clicked"]) },
    { key: "replied", label: "ردت", count: inboundCount },
  ];
  // Reply rate is measured within the funnel (of contacted, how many replied) so
  // it stays in one unit and can never exceed 100%.
  // Same cumulative definition as oppStages above (Meeting/Quote included),
  // otherwise replyRate silently drops the most advanced opportunities.
  const contacted = fc[2].count;
  const replied = fc[3].count;

  return {
    oppStages,
    funnel,
    emailsByStatus: emailsByStatus.map((e) => ({ status: e.status, count: e._count._all })),
    pipelineValue: sum(open),
    wonValue: opps.filter((o) => o.status === "Won").reduce((s, o) => s + dealSar(o), 0),
    wonDeals,
    // Denominator is ALL campaign opportunities — label it that way in UI.
    winRate: winRateAll(won, opps.length),
    winRateDecided: winRateDecided(won, count(["Lost"])),
    replyRate: pctOf(replied, contacted),
    sent,
    tasks,
  };
}

const EDITABLE = [
  "name",
  "objective",
  "product",
  "targetDescription",
  "geoMarket",
  "targetingCriteria",
  "needSignals",
  "exclusionCriteria",
  "preferredSources",
  "minQualification",
  "companiesPerRun",
  "extraInstructions",
  "priority",
  "status",
  "mode",
  "dailyEmailLimit",
  "sendWindowStart",
  "sendWindowEnd",
  "followupEnabled",
  "schedulingOverrides",
  "sendingPaused",
  "pausedAt",
  "pausedBy",
  "defaultMedia",
  "defaultAttachments",
  "journey",
] as const;

export async function upsertCampaign(input: Record<string, unknown> & { id?: string }) {
  const data: Record<string, unknown> = {};
  for (const k of EDITABLE) if (k in input) data[k] = input[k];
  // Legacy writers (MCP) set dailyEmailLimit/sendWindow* directly: translate
  // them into scheduling overrides so the effective config actually changes.
  if (!("schedulingOverrides" in input) && ("dailyEmailLimit" in input || "sendWindowStart" in input || "sendWindowEnd" in input)) {
    const prev = input.id
      ? await prisma.campaign.findUnique({ where: { id: input.id }, select: { schedulingOverrides: true } }).catch(() => null)
      : null;
    const overrides: Record<string, unknown> = { ...((prev?.schedulingOverrides as Record<string, unknown>) ?? {}) };
    if ("dailyEmailLimit" in input) overrides.campaignDailyLimit = input.dailyEmailLimit;
    if ("sendWindowStart" in input) overrides.windowStart = input.sendWindowStart;
    if ("sendWindowEnd" in input) overrides.windowEnd = input.sendWindowEnd;
    data.schedulingOverrides = overrides;
  }

  if (input.id) {
    // Unified resume (Wave 0): the edit form and MCP upsert resume through
    // here, so they must reschedule exactly like the status toggle does —
    // a resume that skips rescheduling burst-fires overdue journey steps.
    const before = await prisma.campaign.findUnique({
      where: { id: input.id },
      select: { status: true, sendingPaused: true, name: true },
    });
    const campaign = await prisma.campaign.update({ where: { id: input.id }, data });
    if (isResumeTransition(before, campaign)) {
      const { rescheduleOnResume } = await import("./journey");
      const resumePlan = await rescheduleOnResume(input.id).catch(() => undefined);
      await logOperation({
        tool: "campaign.resume",
        source: "system",
        summary: `استئناف حملة «${campaign.name}» عبر تحديث — أُعيدت جدولة المعلّقات داخل النافذة والحد اليومي`,
        detail: { campaignId: input.id, from: before, ...(resumePlan ? { resumePlan } : {}) },
      }).catch(() => {});
    }
    return campaign;
  }
  if (!data.name) throw new Error("name is required");
  return prisma.campaign.create({ data: data as Prisma.CampaignUncheckedCreateInput });
}

export async function setCampaignStatus(id: string, status: string, by?: string) {
  const before = await prisma.campaign.findUnique({ where: { id }, select: { status: true, sendingPaused: true, name: true } });
  const data: Record<string, unknown> = { status: status as any };
  if (status === "Paused" || status === "Archived") {
    data.pausedAt = new Date();
    data.pausedBy = by ?? null;
  } else if (status === "Active") {
    // Resuming to Active clears the pause stamp (the sendingPaused switch, if still
    // on, keeps outreach blocked but is managed separately).
    data.pausedAt = null;
    data.pausedBy = null;
  }
  const campaign = await prisma.campaign.update({ where: { id }, data });
  // Audit every stop/resume; on resume record the queue composition so it is
  // provable that templates/suppressed were held, not burst-sent (gate C).
  // Reschedule only on a full resume: Active while sendingPaused is still on
  // is still blocked, so the rescheduling waits for the switch to go off
  // (that transition is caught in upsertCampaign).
  const resumed = isResumeTransition(before, campaign);
  let queue: Record<string, number> | undefined;
  if (resumed) {
    const [generatedApproved, templates, drafts] = await Promise.all([
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: "Approved", contentGenerated: true } }),
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: { in: ["Draft", "Approved"] }, contentGenerated: false } }),
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: "Draft", contentGenerated: true } }),
    ]);
    queue = { generatedApproved, templatesHeld: templates, draftsAwaitingApproval: drafts };
  }
  let resumePlan: { rescheduled: number; review: number } | undefined;
  if (resumed) {
    const { rescheduleOnResume } = await import("./journey");
    resumePlan = await rescheduleOnResume(id).catch(() => undefined);
  }
  await logOperation({
    tool: "campaign.status",
    source: "system",
    summary: `حملة «${before?.name ?? id}»: ${before?.status ?? "?"} ← ${status}${by ? ` بواسطة ${by}` : ""}`,
    detail: { campaignId: id, from: before?.status, to: status, by: by ?? null, ...(queue ? { resumeQueue: queue } : {}), ...(resumePlan ? { resumePlan } : {}) },
  });
  return campaign;
}

/** Set the campaign's default media/attachments (inherited by its drafts). */
export async function setCampaignAssets(
  id: string,
  assets: { media?: unknown[]; attachments?: unknown[] },
) {
  const data: Record<string, unknown> = {};
  if (assets.media !== undefined) data.defaultMedia = assets.media as any;
  if (assets.attachments !== undefined) data.defaultAttachments = assets.attachments as any;
  return prisma.campaign.update({ where: { id }, data });
}

export async function deleteCampaign(id: string) {
  const c = await prisma.campaign.findUnique({ where: { id } });
  // Deleting must not orphan pending work into sendable no-campaign mail
  // (EmailMessage.campaign onDelete:SetNull). Refuse while anything pending.
  const [pendingMail, pendingActions] = await Promise.all([
    prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: { in: ["Draft", "Approved", "Failed", "Queued"] } } }).catch(() => 0),
    prisma.journeyAction.count({ where: { campaignId: id, status: { in: ["pending", "held"] } } }).catch(() => 0),
  ]);
  if (pendingMail + pendingActions > 0) {
    throw new Error(`campaign_has_pending_work: الحملة فيها ${pendingMail + pendingActions} عمل معلّق — لا تُحذف حتى يُحسم، حتى لا يتحول لرسائل بلا حملة قابلة للإرسال.`);
  }
  await prisma.campaign.delete({ where: { id } });
  return c;
}
