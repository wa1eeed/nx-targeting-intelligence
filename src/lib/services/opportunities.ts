import { prisma } from "@/lib/prisma";
import { humanReplyWhere } from "@/lib/reply-classify";
import { NOT_TEST_OPPORTUNITY } from "./test-data";
import { Prisma, type OperationSource } from "@prisma/client";
import { logActivity } from "./activity";
import { logOperation } from "./logger";
import { hasContactMethod } from "./companies";
import { assertCampaignNotStopped } from "./campaign-gates";
import { STAGE_FILTERS, validateOutcome, isTerminalStatus } from "@/lib/metrics";

export type StopReason = "replied" | "requested_stop" | "phone_followup" | "other";
export type StopScope = "opportunity" | "company";
export const STOP_REASON_LABEL: Record<StopReason, string> = {
  replied: "ردّت",
  requested_stop: "طلبت التوقف",
  phone_followup: "تواصل هاتفي جارٍ",
  other: "أخرى",
};

/** Manual outreach stop — blocks every send for this opportunity (or the whole
 *  company). One source of truth: fields on the opportunity and/or company that the
 *  send gate and every screen read. Also halts the marketing journey. */
export async function stopOutreach(opts: {
  opportunityId: string;
  reason: StopReason;
  scope: StopScope;
  by?: string | null;
}) {
  const opp = await prisma.opportunity.findUnique({
    where: { id: opts.opportunityId },
    select: { id: true, companyId: true, company: { select: { nameAr: true, nameEn: true } } },
  });
  if (!opp) throw new Error("not_found");
  const now = new Date();
  const label = STOP_REASON_LABEL[opts.reason];
  if (opts.scope === "company" && opp.companyId) {
    await prisma.company.update({
      where: { id: opp.companyId },
      data: { outreachStoppedAt: now, outreachStoppedReason: opts.reason, outreachStoppedBy: opts.by ?? null },
    });
    // Halt the journey for every active opportunity of this company.
    await prisma.opportunity.updateMany({
      where: { companyId: opp.companyId, journeyStatus: "active" },
      data: { journeyStatus: "stopped" },
    });
  } else {
    await prisma.opportunity.update({
      where: { id: opp.id },
      data: { outreachStoppedAt: now, outreachStoppedReason: opts.reason, outreachStoppedBy: opts.by ?? null, journeyStatus: "stopped" },
    });
  }
  await logActivity({
    type: "followup",
    summary: `أُوقف الإرسال (${opts.scope === "company" ? "كل حملات العميل المحتمل" : "هذه الفرصة"}) — ${label}`,
    opportunityId: opp.id,
    companyId: opp.companyId,
    source: "ui",
  }).catch(() => {});
  await logOperation({
    tool: "ui.stop_outreach",
    source: "ui",
    summary: `${opts.by ?? "مستخدم"} أوقف الإرسال (${opts.scope}) — ${label} — ${opp.company?.nameAr || opp.company?.nameEn || opp.companyId}`,
  }).catch(() => {});
}

/** Company-wide stop, started from the company profile (no opportunity context). */
export async function stopCompanyOutreach(companyId: string, reason: StopReason, by?: string | null) {
  const now = new Date();
  await prisma.company.update({
    where: { id: companyId },
    data: { outreachStoppedAt: now, outreachStoppedReason: reason, outreachStoppedBy: by ?? null },
  });
  await prisma.opportunity.updateMany({ where: { companyId, journeyStatus: "active" }, data: { journeyStatus: "stopped" } });
  await logActivity({ type: "followup", summary: `أُوقف الإرسال (كل حملات العميل المحتمل) — ${STOP_REASON_LABEL[reason]}`, companyId, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.stop_outreach", source: "ui", summary: `${by ?? "مستخدم"} أوقف إرسال العميل المحتمل — ${STOP_REASON_LABEL[reason]} (${companyId})` }).catch(() => {});
}

export async function resumeCompanyOutreach(companyId: string, by?: string | null) {
  await prisma.company.update({
    where: { id: companyId },
    data: { outreachStoppedAt: null, outreachStoppedReason: null, outreachStoppedBy: null },
  });
  await prisma.opportunity.updateMany({
    where: { companyId, journeyStatus: "stopped", status: { notIn: ["Won", "Lost", "Replied"] } },
    data: { journeyStatus: "active" },
  });
  await logActivity({ type: "followup", summary: "استُؤنف الإرسال (كل حملات العميل المحتمل)", companyId, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.resume_outreach", source: "ui", summary: `${by ?? "مستخدم"} استأنف إرسال العميل المحتمل (${companyId})` }).catch(() => {});
}

/** Resume outreach. Does not send immediately — clears the stop so the next journey
 *  step is rescheduled within the sending window on the next tick. */
export async function resumeOutreach(opts: { opportunityId: string; scope: StopScope; by?: string | null }) {
  const opp = await prisma.opportunity.findUnique({
    where: { id: opts.opportunityId },
    select: { id: true, companyId: true },
  });
  if (!opp) throw new Error("not_found");
  if (opts.scope === "company" && opp.companyId) {
    await prisma.company.update({
      where: { id: opp.companyId },
      data: { outreachStoppedAt: null, outreachStoppedReason: null, outreachStoppedBy: null },
    });
    await prisma.opportunity.updateMany({
      where: { companyId: opp.companyId, journeyStatus: "stopped", status: { notIn: ["Won", "Lost", "Replied"] } },
      data: { journeyStatus: "active" },
    });
  } else {
    await prisma.opportunity.update({
      where: { id: opp.id },
      data: { outreachStoppedAt: null, outreachStoppedReason: null, outreachStoppedBy: null, journeyStatus: "active" },
    });
  }
  await logActivity({ type: "followup", summary: `استُؤنف الإرسال (${opts.scope === "company" ? "كل حملات العميل المحتمل" : "هذه الفرصة"})`, opportunityId: opp.id, companyId: opp.companyId, source: "ui" }).catch(() => {});
  await logOperation({ tool: "ui.resume_outreach", source: "ui", summary: `${opts.by ?? "مستخدم"} استأنف الإرسال (${opts.scope}) — ${opp.id}` }).catch(() => {});
}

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
  /** Won capture: deal value in SAR (stored halalas) + contract type. */
  dealValueSar: number | null;
  dealContractType: string;
  dealProduct: string;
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
  if (typeof input.dealValueSar === "number" && input.dealValueSar > 0) {
    d.dealValue = Math.round(input.dealValueSar * 100);
    d.dealCurrency = "SAR";
    d.dealClosedAt = new Date();
  }
  if (input.dealContractType) d.dealContractType = input.dealContractType;
  if (input.dealProduct) d.dealProduct = input.dealProduct;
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

/** Wave 4: EVERY path into Won/Lost captures value/reason — board drag,
 *  quick status, edit form, archive, and MCP upsert all land here. A move
 *  that already has the capture recorded (e.g. re-saving a Won opp) passes. */
export function assertOutcomeCapture(
  before: { status: string; dealValue: number | null; outcomeReason: string | null } | null,
  input: OpportunityInput,
) {
  if (!input.status || !isTerminalStatus(input.status)) return;
  if (before && before.status === input.status) return; // already captured when it became terminal
  const err = validateOutcome(input.status, {
    dealValueSar: input.dealValueSar ?? (before?.dealValue ? before.dealValue / 100 : null),
    reason: input.outcomeReason ?? before?.outcomeReason ?? null,
  });
  if (err) throw new Error(`outcome_capture_required: ${err}`);
}

/** Create or update. De-dups a new opportunity by (companyId + need). */
export async function upsertOpportunity(input: OpportunityInput, source: OperationSource = "ui") {
  // Stop gate: no new opportunities (search-add) into a stopped campaign.
  if (!input.id && input.campaignId) {
    const campaign = await prisma.campaign.findUnique({ where: { id: input.campaignId }, select: { status: true } });
    assertCampaignNotStopped(campaign?.status);
  }
  if (input.id) {
    const before = await prisma.opportunity.findUnique({ where: { id: input.id } });
    assertOutcomeCapture(before, input);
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
    assertOutcomeCapture(existing, input);
    const opportunity = await prisma.opportunity.update({ where: { id: existing.id }, data: clean(input) });
    await linkCompanyToCampaign(opportunity.companyId, opportunity.campaignId);
    await logActivity({ type: "update", summary: "تحديث الفرصة", opportunityId: opportunity.id, companyId: opportunity.companyId, source });
    return { opportunity, created: false };
  }
  // A qualified opportunity must be reachable — block recording one for a
  // company with no contact channel (nothing we could ever send to).
  assertOutcomeCapture(null, input);
  const company = await prisma.company.findUnique({ where: { id: input.companyId } });
  if (!hasContactMethod(company as any)) {
    throw new Error(
      "opportunity_company_has_no_contact: لا تُرصد فرصة لعميل محتمل بلا وسيلة تواصل. أضف للعميل المحتمل بريداً أو هاتفاً أو واتساب أو نموذج تواصل أولاً.",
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
  assertOutcomeCapture(before, input);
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
  /** Wave 4 cumulative stage key (metric layer) — reproduces card numbers. */
  stage?: string;
  /** Awaiting reply: sent outbound, no inbound yet (metric definition). */
  awaiting?: boolean;
  /** Archived/closed-by-campaign-deletion hidden by default. */
  includeArchived?: boolean;
  orderBy?: "recent" | "score" | "value" | "priority";
  /** Test-company opportunities excluded by default (explicit companyId
   *  view still shows them); includeTest/onlyTest are the explicit filter. */
  includeTest?: boolean;
  onlyTest?: boolean;
  take?: number;
  skip?: number;
}) {
  const where: Prisma.OpportunityWhereInput = opts.includeArchived ? {} : { archivedAt: null } as any;
  if (opts.onlyTest) where.company = { is: { isTest: true } } as any;
  else if (!opts.includeTest && !opts.companyId) where.company = NOT_TEST_OPPORTUNITY.company as any;
  if (opts.status) where.status = opts.status as any;
  else if (opts.stage && STAGE_FILTERS[opts.stage]) {
    where.status = { in: [...STAGE_FILTERS[opts.stage].statuses] } as any;
  }
  if (opts.awaiting) {
    where.emails = {
      some: { direction: "Outbound", status: { in: ["Queued", "Sent", "Delivered", "Opened", "Clicked"] } },
      none: { direction: "Inbound", AND: [humanReplyWhere(Prisma.AnyNull)] },
    } as any;
  }
  if (opts.priority) where.priority = opts.priority as any;
  if (opts.campaignId) where.campaignId = opts.campaignId;
  if (opts.companyId) where.companyId = opts.companyId;
  if (opts.followupDue) {
    // Same scope as the due counters (dashboard/opportunities cards):
    // active statuses only, frozen campaigns excluded — clicking the
    // counter must reproduce its number (audit 2026-12-27).
    where.followupAt = { lte: new Date() };
    if (!opts.status) where.status = { in: ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote"] } as any;
    where.AND = [...((where.AND as any[]) ?? []),
      { OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] }];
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

export async function getPendingFollowups(take = 50, opts: { includeTest?: boolean } = {}) {
  return prisma.opportunity.findMany({
    where: {
      ...(opts.includeTest ? {} : NOT_TEST_OPPORTUNITY),
      followupAt: { lte: new Date() },
      status: { notIn: ["Won", "Lost"] },
      OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
    } as any,
    orderBy: { followupAt: "asc" },
    take: Math.min(take, 100),
    include: { company: true, campaign: true },
  });
}
