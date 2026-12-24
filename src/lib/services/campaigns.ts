import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logOperation } from "./logger";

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
  const [opps, emailsByStatus, tasks] = await Promise.all([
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

  const post = ["Meeting", "Quote", "Won"];
  const oppStages = [
    { key: "total", label: "فرص", count: opps.length },
    { key: "qualified", label: "مؤهّلة", count: count(["Qualified", "Contacted", "Replied", ...post]) },
    { key: "contacted", label: "تواصل", count: count(["Contacted", "Replied", ...post]) },
    { key: "replied", label: "ردّ", count: count(["Replied", ...post]) },
    { key: "won", label: "مكسوبة", count: won },
  ];

  const wonDeals = opps
    .filter((o) => o.status === "Won")
    .sort((a, b) => (new Date(b.dealClosedAt ?? 0).getTime()) - (new Date(a.dealClosedAt ?? 0).getTime()))
    .slice(0, 8)
    .map((o) => ({ company: o.company?.nameAr ?? "—", need: o.need, valueSar: dealSar(o), contract: o.dealContractType, at: o.dealClosedAt }));

  const sent = emailsByStatus
    .filter((e) => ["Sent", "Delivered", "Opened", "Clicked"].includes(e.status))
    .reduce((s, e) => s + e._count._all, 0);
  // Reply rate is measured within the funnel (of contacted, how many replied) so
  // it stays in one unit and can never exceed 100%.
  const contacted = count(["Contacted", "Replied", "Won"]);
  const replied = count(["Replied", "Won"]);

  return {
    oppStages,
    emailsByStatus: emailsByStatus.map((e) => ({ status: e.status, count: e._count._all })),
    pipelineValue: sum(open),
    wonValue: opps.filter((o) => o.status === "Won").reduce((s, o) => s + dealSar(o), 0),
    wonDeals,
    winRate: opps.length ? Math.round((won / opps.length) * 100) : 0,
    replyRate: contacted ? Math.round((replied / contacted) * 100) : 0,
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

  if (input.id) {
    return prisma.campaign.update({ where: { id: input.id }, data });
  }
  if (!data.name) throw new Error("name is required");
  return prisma.campaign.create({ data: data as Prisma.CampaignUncheckedCreateInput });
}

export async function setCampaignStatus(id: string, status: string, by?: string) {
  const before = await prisma.campaign.findUnique({ where: { id }, select: { status: true, name: true } });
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
  let queue: Record<string, number> | undefined;
  if (status === "Active" && before && before.status !== "Active") {
    const [generatedApproved, templates, drafts] = await Promise.all([
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: "Approved", contentGenerated: true } }),
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: { in: ["Draft", "Approved"] }, contentGenerated: false } }),
      prisma.emailMessage.count({ where: { campaignId: id, direction: "Outbound", status: "Draft", contentGenerated: true } }),
    ]);
    queue = { generatedApproved, templatesHeld: templates, draftsAwaitingApproval: drafts };
  }
  let resumePlan: { rescheduled: number; review: number } | undefined;
  if (status === "Active" && before && before.status !== "Active") {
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
  await prisma.campaign.delete({ where: { id } });
  return c;
}
