import { prisma } from "@/lib/prisma";
import { getSchedulingConfig } from "./settings";
import { countSentToday, countSentSince } from "./emails";
import { getJourneyDue, parseJourney } from "./journey";
import { holdReasonAr } from "./campaign-gates";
import {
  resolveEffectiveScheduling, plannedSendAt, capReadyAt, sortUnifiedQueue,
  type UnifiedQueueKind,
} from "./scheduling";

/**
 * The unified queue (Wave 3): ONE home for everything that will send —
 * scheduled journey steps, due time steps, approved messages, and temporary
 * failures awaiting retry — plus held steps waiting on an owner decision.
 * Every item carries its planned time from the send-time equation and the
 * Arabic reason it is deferred, so the order on screen is the order the
 * engine will actually work through.
 */
export type UnifiedQueueItem = {
  kind: UnifiedQueueKind;
  id: string;
  title: string;
  company: string | null;
  campaignId: string | null;
  campaignName: string | null;
  opportunityId: string | null;
  stepId: string | null;
  emailId: string | null;
  dueAt: Date | null;
  plannedAt: Date;
  deferReason: string | null;
  actionLabel: string; // auto_send / queue / approved / retry, in Arabic
  paused: boolean; // campaign paused/stopped: visible with reason, no send-now
};

export async function getUnifiedQueue(campaignId?: string): Promise<UnifiedQueueItem[]> {
  const now = new Date();
  const global = await getSchedulingConfig();
  const campaign = campaignId ? await prisma.campaign.findUnique({ where: { id: campaignId } }) : null;
  const eff = resolveEffectiveScheduling(global, (campaign as any)?.schedulingOverrides);
  const scopeWhere = campaignId ? { campaignId } : {};

  const [actions, approved, retries, timeDue, sentTodayGlobal, sentTodayCampaign, sentHourGlobal, sentHourCampaign, lastSent] =
    await Promise.all([
      prisma.journeyAction.findMany({
        where: { status: { in: ["pending", "held"] }, ...(campaignId ? { campaignId } : {}) },
        orderBy: { dueAt: "asc" }, take: 200,
      }).catch(() => []),
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Approved", contentGenerated: true, sendHoldReason: null, OR: [{ holdUntil: null }, { holdUntil: { lte: now } }], ...scopeWhere },
        orderBy: { approvedAt: "asc" }, take: 100,
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true } } },
      }).catch(() => []),
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", ...scopeWhere },
        orderBy: { holdUntil: "asc" }, take: 100,
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true } } },
      }).catch(() => []),
      getJourneyDue().catch(() => []),
      countSentToday().catch(() => 0),
      campaignId ? countSentToday(campaignId).catch(() => undefined) : Promise.resolve(undefined),
      countSentSince(new Date(now.getTime() - 3600000)).catch(() => 0),
      campaignId ? countSentSince(new Date(now.getTime() - 3600000), campaignId).catch(() => undefined) : Promise.resolve(undefined),
      prisma.emailMessage.findFirst({
        where: { direction: "Outbound", sentAt: { not: null }, status: { in: ["Sent", "Delivered", "Opened", "Clicked"] } },
        orderBy: { sentAt: "desc" }, select: { sentAt: true },
      }).catch(() => null),
    ]);

  const cap = capReadyAt({
    sentTodayGlobal, sentTodayCampaign, sentThisHourGlobal: sentHourGlobal,
    sentThisHourCampaign: sentHourCampaign, eff, now,
  });
  const spacingReadyAt =
    eff.spacingMinutes > 0 && lastSent?.sentAt
      ? new Date(new Date(lastSent.sentAt).getTime() + eff.spacingMinutes * 60000)
      : null;

  const oppIds = [...new Set(actions.map((a: any) => a.opportunityId))];
  const opps = oppIds.length
    ? await prisma.opportunity.findMany({
        where: { id: { in: oppIds } },
        include: {
          company: { select: { nameAr: true, nameEn: true } },
          campaign: { select: { name: true, journey: true, status: true, sendingPaused: true } },
        },
      }).catch(() => [])
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));

  const items: UnifiedQueueItem[] = [];

  for (const a of actions as any[]) {
    const opp: any = oppById.get(a.opportunityId);
    const step = parseJourney(opp?.campaign?.journey).steps?.find((s) => s.id === a.stepId);
    const paused = opp?.campaign && (opp.campaign.sendingPaused || opp.campaign.status !== "Active");
    const held = a.status === "held";
    const planned = plannedSendAt({ dueAt: a.dueAt, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: held ? "held_step" : "scheduled_step",
      id: a.id,
      title: step?.subject?.trim() || step?.name || "خطوة متابعة",
      company: opp?.company?.nameAr || opp?.company?.nameEn || null,
      campaignId: a.campaignId, campaignName: opp?.campaign?.name ?? null,
      opportunityId: a.opportunityId, stepId: a.stepId, emailId: null,
      dueAt: a.dueAt,
      plannedAt: held ? new Date(a.dueAt) : planned.at,
      deferReason: held
        ? holdReasonAr(a.holdReason ?? "human_review_overdue")
        : paused
          ? holdReasonAr("campaign_paused")
          : planned.deferReason ? holdReasonAr(planned.deferReason) : null,
      actionLabel: step?.action === "auto_send" ? "إرسال آلي" : "مسودة للمراجعة",
      paused: !!paused,
    });
  }

  for (const d of timeDue) {
    if (campaignId && d.campaignId !== campaignId) continue;
    // A due time step that already has a pending action is the same work —
    // the scheduled_step row above represents it.
    if (actions.some((a: any) => a.opportunityId === d.opportunityId && a.stepId === d.step.id && a.status === "pending")) continue;
    const planned = plannedSendAt({ capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "time_step",
      id: `time-${d.opportunityId}-${d.step.id}`,
      title: d.step.subject?.trim() || d.step.name || "خطوة متابعة مستحقة",
      company: d.company, campaignId: d.campaignId, campaignName: d.campaign || null,
      opportunityId: d.opportunityId, stepId: d.step.id, emailId: null,
      dueAt: null, plannedAt: planned.at,
      deferReason: planned.deferReason ? holdReasonAr(planned.deferReason) : `مستحقة: ${d.reason} منذ ${d.daysSince} يوم`,
      actionLabel: d.step.action === "auto_send" ? "إرسال آلي" : "مسودة للمراجعة",
      paused: false, // getJourneyDue only returns Active, unpaused campaigns
    });
  }

  for (const m of approved as any[]) {
    const planned = plannedSendAt({ capReadyAt: cap?.at, spacingReadyAt, eff, now });
    const autoEligible =
      eff.masterAutoSend && eff.autoSendApproved && eff.autoSendApprovedSince &&
      m.approvedAt && new Date(m.approvedAt) >= new Date(eff.autoSendApprovedSince);
    items.push({
      kind: "approved", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      opportunityId: m.opportunityId, stepId: null, emailId: m.id,
      dueAt: null, plannedAt: planned.at,
      deferReason: !autoEligible
        ? "معتمدة وتنتظر إرسالك اليدوي"
        : planned.deferReason ? holdReasonAr(planned.deferReason) : null,
      actionLabel: autoEligible ? "تطلع تلقائياً" : "بانتظار إرسالك",
      paused: false,
    });
  }

  for (const m of retries as any[]) {
    const planned = plannedSendAt({ dueAt: m.holdUntil, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "retry", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      opportunityId: m.opportunityId, stepId: null, emailId: m.id,
      dueAt: m.holdUntil, plannedAt: planned.at,
      deferReason: holdReasonAr("temporary_failure"),
      actionLabel: "إعادة محاولة آلية",
      paused: false,
    });
  }

  return sortUnifiedQueue(items);
}

/** Cheap exact count for tab badges (same sources as the queue, no due scan). */
export async function countUnifiedQueue(): Promise<number> {
  const [actions, approved, retries] = await Promise.all([
    prisma.journeyAction.count({ where: { status: { in: ["pending", "held"] } } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Approved", contentGenerated: true, sendHoldReason: null, OR: [{ holdUntil: null }, { holdUntil: { lte: new Date() } }] } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure" } }).catch(() => 0),
  ]);
  return actions + approved + retries;
}
