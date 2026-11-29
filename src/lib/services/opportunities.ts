import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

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

/** Create or update. De-dups a new opportunity by (companyId + need). */
export async function upsertOpportunity(input: OpportunityInput) {
  if (input.id) {
    return { opportunity: await prisma.opportunity.update({ where: { id: input.id }, data: clean(input) }), created: false };
  }
  if (!input.companyId) throw new Error("companyId is required");
  if (!input.need) throw new Error("need is required");

  const existing = await prisma.opportunity.findFirst({
    where: { companyId: input.companyId, need: { equals: input.need, mode: "insensitive" } },
  });
  if (existing) {
    return { opportunity: await prisma.opportunity.update({ where: { id: existing.id }, data: clean(input) }), created: false };
  }
  const opportunity = await prisma.opportunity.create({
    data: {
      companyId: input.companyId,
      need: input.need,
      ...clean(input),
    } as Prisma.OpportunityUncheckedCreateInput,
  });
  return { opportunity, created: true };
}

export async function updateOpportunity(id: string, input: OpportunityInput) {
  return prisma.opportunity.update({ where: { id }, data: clean(input) });
}

export async function listOpportunities(opts: {
  status?: string;
  priority?: string;
  campaignId?: string;
  companyId?: string;
  minScore?: number;
  take?: number;
  skip?: number;
}) {
  const where: Prisma.OpportunityWhereInput = {};
  if (opts.status) where.status = opts.status as any;
  if (opts.priority) where.priority = opts.priority as any;
  if (opts.campaignId) where.campaignId = opts.campaignId;
  if (opts.companyId) where.companyId = opts.companyId;
  if (typeof opts.minScore === "number") where.qualificationScore = { gte: opts.minScore };

  const take = Math.min(opts.take ?? 25, 100);
  const [items, total] = await Promise.all([
    prisma.opportunity.findMany({
      where,
      take,
      skip: opts.skip ?? 0,
      orderBy: [{ priority: "desc" }, { qualificationScore: "desc" }, { updatedAt: "desc" }],
      include: { company: true, campaign: true },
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
