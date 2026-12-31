import { prisma } from "@/lib/prisma";
import { NOT_TEST_OPPORTUNITY } from "./test-data";
import { explainForecast, STAGE_LABEL_AR } from "@/lib/growth";
import { assertOutcomeCapture } from "./opportunities";
import { logActivity } from "./activity";
import { logOperation } from "./logger";

/** Pipeline: explicit stage moves with an activity record, and an explained
 *  weighted forecast. Won/Lost capture rules are the existing ones
 *  (assertOutcomeCapture) — this layer never bypasses them. */

export const PIPELINE_STAGES = ["New", "Qualified", "Contacted", "Replied", "Meeting", "Quote", "Won", "Lost", "OnHold"] as const;

export async function moveOpportunityStage(opportunityId: string, status: string, opts: {
  nextAction?: string; followupAt?: string | null; outcomeReason?: string;
  dealValueSar?: number | null; by?: string; source?: "ui" | "mcp" | "system";
} = {}) {
  if (!PIPELINE_STAGES.includes(status as any)) {
    return { ok: false as const, error: `مرحلة غير معروفة: ${status}` };
  }
  const before = await prisma.opportunity.findUnique({ where: { id: opportunityId } });
  if (!before) return { ok: false as const, error: "الفرصة غير موجودة" };
  try {
    assertOutcomeCapture(before as any, {
      status, outcomeReason: opts.outcomeReason, dealValueSar: opts.dealValueSar ?? undefined,
    } as any);
  } catch (e: any) {
    return { ok: false as const, error: String(e?.message ?? e) };
  }
  const data: any = { status };
  if (opts.nextAction !== undefined) data.nextAction = opts.nextAction;
  if (opts.followupAt !== undefined) data.followupAt = opts.followupAt ? new Date(opts.followupAt) : null;
  if (opts.outcomeReason !== undefined) data.outcomeReason = opts.outcomeReason;
  if (typeof opts.dealValueSar === "number" && opts.dealValueSar > 0) {
    data.dealValue = Math.round(opts.dealValueSar * 100);
    data.dealCurrency = "SAR";
    data.dealClosedAt = new Date();
  }
  const opp = await prisma.opportunity.update({ where: { id: opportunityId }, data });
  if (status === "Won" || status === "Lost") {
    const { stopJourney } = await import("./journey");
    await stopJourney(opportunityId, status === "Won" ? "أُغلقت مكسوبة" : "أُغلقت خاسرة").catch(() => {});
    const { cancelChannelTasksFor } = await import("./channel-tasks");
    await cancelChannelTasksFor({ opportunityId, reason: status === "Won" ? "أُغلقت مكسوبة" : "أُغلقت خاسرة" }).catch(() => 0);
  }
  await logActivity({
    type: "status_change",
    summary: `نُقلت المرحلة: ${STAGE_LABEL_AR[before.status] ?? before.status} ← ${STAGE_LABEL_AR[status] ?? status}${opts.nextAction ? ` — الخطوة التالية: ${opts.nextAction}` : ""}`,
    opportunityId, companyId: before.companyId, source: opts.source ?? "ui",
    meta: { from: before.status, to: status, by: opts.by ?? null },
  }).catch(() => {});
  await logOperation({
    tool: "pipeline.move", source: opts.source ?? "ui",
    summary: `${opts.by ?? "مستخدم"} نقل فرصة ${opportunityId}: ${before.status} ← ${status}`,
  }).catch(() => {});
  return { ok: true as const, opportunity: opp, from: before.status, to: status };
}

export async function getPipelineForecast(opts: { campaignId?: string } = {}) {
  const where: any = { ...NOT_TEST_OPPORTUNITY, status: { notIn: ["Won", "Lost"] } };
  if (opts.campaignId) where.campaignId = opts.campaignId;
  const opps = await prisma.opportunity.findMany({
    where, select: { status: true, estimatedValue: true, dealValue: true },
    take: 5000,
  }).catch(() => []);
  const items = opps.map((o: any) => ({
    status: o.status,
    valueSar: o.estimatedValue ?? (o.dealValue ? o.dealValue / 100 : 0),
  }));
  return explainForecast(items);
}

export async function getPipelineBoard(opts: { campaignId?: string; includeTest?: boolean } = {}) {
  const where: any = opts.includeTest ? {} : { ...NOT_TEST_OPPORTUNITY };
  if (opts.campaignId) where.campaignId = opts.campaignId;
  const opps = await prisma.opportunity.findMany({
    where, orderBy: [{ followupAt: "asc" }, { updatedAt: "desc" }], take: 500,
    include: { company: { select: { id: true, nameAr: true, nameEn: true } } },
  }).catch(() => []);
  const stages = PIPELINE_STAGES.map((status) => ({
    status, label: STAGE_LABEL_AR[status] ?? status,
    items: opps.filter((o: any) => o.status === status).map((o: any) => ({
      id: o.id, need: o.need, companyId: o.companyId,
      companyName: o.company?.nameAr || o.company?.nameEn || "عميل محتمل",
      estimatedValue: o.estimatedValue, nextAction: o.nextAction, followupAt: o.followupAt,
      priority: o.priority, journeyStatus: o.journeyStatus,
    })),
  }));
  return { stages, forecast: await getPipelineForecast(opts) };
}
