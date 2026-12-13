import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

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
        include: { company: true },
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
      select: { status: true, estimatedValue: true, qualificationScore: true },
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

  const oppStages = [
    { key: "total", label: "فرص", count: opps.length },
    { key: "qualified", label: "مؤهّلة", count: count(["Qualified", "Contacted", "Replied", "Won"]) },
    { key: "contacted", label: "تواصل", count: count(["Contacted", "Replied", "Won"]) },
    { key: "replied", label: "ردّ", count: count(["Replied", "Won"]) },
    { key: "won", label: "مكسوبة", count: won },
  ];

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
    wonValue: sum(opps.filter((o) => o.status === "Won")),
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
  return prisma.campaign.update({ where: { id }, data });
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
