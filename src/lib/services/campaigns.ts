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

export async function setCampaignStatus(id: string, status: string) {
  return prisma.campaign.update({ where: { id }, data: { status: status as any } });
}

export async function deleteCampaign(id: string) {
  const c = await prisma.campaign.findUnique({ where: { id } });
  await prisma.campaign.delete({ where: { id } });
  return c;
}
