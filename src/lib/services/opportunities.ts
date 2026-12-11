import { prisma } from "@/lib/prisma";
import type { OperationSource, Prisma } from "@prisma/client";
import { logActivity } from "./activity";
import { hasContactMethod } from "./companies";

export type OpportunityInput = Partial<{
  id: string;
  companyId: string;
  campaignId: string | null;
  need: string;
  targetingReason: string;
  evidence: unknown[];
  qualificationScore: number;
  confidence: number;
  product: string;
  outreachStrategy: string;
  estimatedValue: number | null;
  currency: string;
  status: string;
  priority: string;
  nextAction: string;
  followupAt: string | null;
  outcomeReason: string;
  notes: string;
}>;

function clean(input: OpportunityInput) {
  const d: Record<string, unknown> = {};
  const strFields = [
    "targetingReason",
    "product",
    "outreachStrategy",
    "currency",
    "status",
    "priority",
    "nextAction",
    "outcomeReason",
    "notes",
    "need",
  ];
  for (const f of strFields) {
    const v = (input as any)[f];
    if (v !== undefined && v !== null && String(v).trim() !== "") d[f] = v;
  }
  if (typeof input.qualificationScore === "number") d.qualificationScore = input.qualificationScore;
  if (typeof input.confidence === "number") d.confidence = input.confidence;
  if (input.estimatedValue !== undefined) d.estimatedValue = input.estimatedValue;
  if (input.evidence) d.evidence = input.evidence;
  if (input.campaignId !== undefined) d.campaignId = input.campaignId;
  if (input.followupAt !== undefined) {
    d.followupAt = input.followupAt ? new Date(input.followupAt) : null;
  }
  return d;
}

// Keep the campaign↔company link in step: an opportunity in a campaign means that
// company belongs to the campaign, so campaign company counts stay accurate.
async function linkCompanyToCampaign(companyId?: string | null, campaignId?: string | null) {
  if (!companyId || !campaignId) return;
  try {
    await prisma.campaign.update({ where: { id: campaignId }, data: { companies: { connect: { id: companyId } } } });
  } catch {
    /* campaign may not exist; ignore */
  }
}

/** Create or update. De-dups a new opportunity by (companyId + need). */
export async function upsertOpportunity(input: OpportunityInput, source: OperationSource = "ui") {
  if (input.id) {
    const before = await prisma.opportunity.findUnique({ where: { id: input.id } });
    const opportunity = await prisma.opportunity.update({ where: { id: input.id }, data: clean(input) });
    await linkCompanyToCampaign(opportunity.companyId, opportunity.campaignId);
    if (before && input.status && before.status !== input.status) {
      await logActivity({ type: "status_change", summary: `تغيّرت الحالة: ${before.status} ← ${input.status}`, opportunityId: opportunity.id, companyId: opportunity.companyId, source });
    } else {
      await logActivity({ type: "update", summary: "تحديث الفرصة", opportunityId: opportunity.id, companyId: opportunity.companyId, source });
    }
    return { opportunity, created: false };
  }
  if (!input.companyId) throw new Error("companyId is required");
  if (!input.need) throw new Error("need is required");

  const existing = await prisma.opportunity.findFirst({
    where: { companyId: input.companyId, need: { equals: input.need, mode: "insensitive" } },
  });
  if (existing) {
    const opportunity = await prisma.opportunity.update({ where: { id: existing.id }, data: clean(input) });
    await linkCompanyToCampaign(opportunity.companyId, opportunity.campaignId);
    await logActivity({ type: "update", summary: "تحديث الفرصة", opportunityId: opportunity.id, companyId: opportunity.companyId, source });
    return { opportunity, created: false };
  }
  // A qualified opportunity must be reachable — block recording one for a
  // company with no contact channel (nothing we could ever send to).
  const company = await prisma.company.findUnique({ where: { id: input.companyId } });
  if (!hasContactMethod(company as any)) {
    throw new Error(
      "opportunity_company_has_no_contact: لا تُرصد فرصة لشركة بلا وسيلة تواصل. أضف للشركة بريداً أو هاتفاً أو واتساب أو نموذج تواصل أولاً.",
    );
  }
  const opportunity = await prisma.opportunity.create({
    data: {
      companyId: input.companyId,
      need: input.need,
      ...clean(input),
    } as Prisma.OpportunityUncheckedCreateInput,
  });
  await linkCompanyToCampaign(opportunity.companyId, opportunity.campaignId);
  await logActivity({ type: "created", summary: `أُنشئت الفرصة: ${opportunity.need}`, opportunityId: opportunity.id, companyId: opportunity.companyId, source });
  return { opportunity, created: true };
}

export async function updateOpportunity(id: string, input: OpportunityInput, source: OperationSource = "ui") {
  const before = await prisma.opportunity.findUnique({ where: { id } });
  const opportunity = await prisma.opportunity.update({ where: { id }, data: clean(input) });
  if (before && input.status && before.status !== input.status) {
    await logActivity({ type: "status_change", summary: `تغيّرت الحالة: ${before.status} ← ${input.status}`, opportunityId: id, companyId: opportunity.companyId, source });
  } else {
    await logActivity({ type: "update", summary: "تحديث الفرصة", opportunityId: id, companyId: opportunity.companyId, source });
  }
  return opportunity;
}

export async function getOpportunity(id: string) {
  return prisma.opportunity.findUnique({
    where: { id },
    include: {
      company: true,
      campaign: true,
      emails: { orderBy: { createdAt: "desc" }, take: 50, include: { campaign: true } },
      tasks: { orderBy: { createdAt: "desc" } },
      activities: { orderBy: { createdAt: "desc" }, take: 100 },
    },
  });
}

export async function deleteOpportunity(id: string) {
  const opp = await prisma.opportunity.findUnique({ where: { id } });
  await prisma.opportunity.delete({ where: { id } });
  return opp;
}

export async function listOpportunities(opts: {
  status?: string;
  priority?: string;
  campaignId?: string;
  companyId?: string;
  minScore?: number;
  query?: string;
  followupDue?: boolean;
  orderBy?: "recent" | "score" | "value" | "priority";
  take?: number;
  skip?: number;
}) {
  const where: Prisma.OpportunityWhereInput = {};
  if (opts.status) where.status = opts.status as any;
  if (opts.priority) where.priority = opts.priority as any;
  if (opts.campaignId) where.campaignId = opts.campaignId;
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.followupDue) {
    where.followupAt = { lte: new Date() };
    if (!opts.status) where.status = { notIn: ["Won", "Lost"] } as any;
  }
  if (typeof opts.minScore === "number") where.qualificationScore = { gte: opts.minScore };
  if (opts.query) {
    where.OR = [
      { need: { contains: opts.query, mode: "insensitive" } },
      { company: { nameEn: { contains: opts.query, mode: "insensitive" } } },
      { company: { nameAr: { contains: opts.query, mode: "insensitive" } } },
    ];
  }

  const order: Record<string, Prisma.OpportunityOrderByWithRelationInput[]> = {
    recent: [{ updatedAt: "desc" }],
    score: [{ qualificationScore: "desc" }],
    value: [{ estimatedValue: "desc" }],
    priority: [{ priority: "desc" }, { qualificationScore: "desc" }, { updatedAt: "desc" }],
  };
  const orderBy = order[opts.orderBy ?? "priority"];

  const take = Math.min(opts.take ?? 50, 100);
  const [items, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      take,
      skip: opts.skip ?? 0,
      orderBy,
      include: {
        company: true,
        campaign: true,
        emails: { select: { status: true, direction: true, sentAt: true, createdAt: true } },
      },
    }),
    prisma.opportunity.count({ where }),
  ]);
  return { items, total, take, skip: opts.skip ?? 0 };
}

export async function getPendingFollowups(take = 50) {
  return prisma.opportunity.findMany({
    where: {
      followupAt: { lte: new Date() },
      status: { notIn: ["Won", "Lost"] },
    },
    orderBy: { followupAt: "asc" },
    take: Math.min(take, 100),
    include: { company: true, campaign: true },
  });
}
