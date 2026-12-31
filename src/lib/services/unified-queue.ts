import { prisma } from "@/lib/prisma";
import { getSchedulingConfig } from "./settings";
import { countSentToday, countSentSince } from "./emails";
import { getJourneyDue, parseJourney } from "./journey";
import { holdReasonAr, isSendingBlocked } from "./campaign-gates";
import { NOT_TEST_EMAIL } from "./test-data";
import { classifyProviderError } from "./email-gate";
import { recordedFailureError } from "./requeue";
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
 *
 * Paused/stopped campaigns never appear here (owner screenshot 2026-12-26:
 * paused insurance steps showed a misleading «الموعد الفعلي الأحد 09:00»).
 * This is an EXECUTION queue: frozen work has no send date until resume,
 * and resume reschedules it from the resume moment — so a planned time
 * computed while paused would be a lie. Frozen steps stay visible on
 * their campaign/opportunity pages as held-by-pause, and the tab count
 * uses the same exclusion so badge and list always agree.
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
  paused: boolean; // always false now: paused campaigns are excluded, kept for shape compatibility
};

export async function getUnifiedQueue(campaignId?: string): Promise<UnifiedQueueItem[]> {
  const now = new Date();
  const global = await getSchedulingConfig();
  const campaign = campaignId ? await prisma.campaign.findUnique({ where: { id: campaignId } }) : null;
  const eff = resolveEffectiveScheduling(global, (campaign as any)?.schedulingOverrides);
  const scopeWhere = campaignId ? { campaignId } : {};
  // Filter frozen work at the query, not after take(): a paused backlog with
  // early due dates must not crowd active work out of the capped list.
  const activeCampaignIds = new Set(
    (await prisma.campaign.findMany({
      where: { status: "Active", sendingPaused: false }, select: { id: true },
    }).catch(() => [])).map((c: any) => c.id),
  );
  const executableEmail = {
    OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
  };
  // A customer who replied never appears in «كل اللي بيطلع» (2027-01-01):
  // follow-up auto-stopped, next contact is the owner's manual decision.
  const notRepliedEmail = {
    OR: [{ opportunityId: null }, { opportunity: { is: { status: { not: "Replied" }, journeyStatus: "active" } } }],
  };

  const [actions, approved, retries, structural, timeDue, sentTodayGlobal, sentTodayCampaign, sentHourGlobal, sentHourCampaign, lastSent] =
    await Promise.all([
      prisma.journeyAction.findMany({
        where: {
          status: { in: ["pending", "held"] },
          ...(campaignId
            ? { campaignId }
            : { OR: [{ campaignId: null }, { campaignId: { in: [...activeCampaignIds] } }] }),
        } as any,
        orderBy: { dueAt: "asc" }, take: 200,
      }).catch(() => []),
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Approved", contentGenerated: true, sendHoldReason: null, OR: [{ holdUntil: null }, { holdUntil: { lte: now } }], AND: [executableEmail, notRepliedEmail, NOT_TEST_EMAIL], ...scopeWhere } as any,
        orderBy: { approvedAt: "asc" }, take: 100,
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
      }).catch(() => []),
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", AND: [executableEmail, notRepliedEmail, NOT_TEST_EMAIL], ...scopeWhere } as any,
        orderBy: { holdUntil: "asc" }, take: 100,
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
      }).catch(() => []),
      // Structural failures (unverified domain/key/account): never left,
      // waiting on an explicit requeue after the cause is fixed. Includes
      // pre-classification rows via their recorded provider error.
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Failed", sentAt: null, AND: [executableEmail, notRepliedEmail, NOT_TEST_EMAIL], ...scopeWhere } as any,
        orderBy: { updatedAt: "asc" }, take: 200,
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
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
          company: { select: { nameAr: true, nameEn: true, isTest: true } },
          campaign: { select: { name: true, journey: true, status: true, sendingPaused: true } },
        },
      }).catch(() => [])
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));

  const items: UnifiedQueueItem[] = [];

  for (const a of actions as any[]) {
    const opp: any = oppById.get(a.opportunityId);
    const step = parseJourney(opp?.campaign?.journey).steps?.find((s) => s.id === a.stepId);
    // Frozen work is not execution work: paused/stopped campaigns are
    // excluded entirely (no planned date exists until resume reschedules).
    if (a.campaignId && !activeCampaignIds.has(a.campaignId)) continue;
    if (opp?.campaign && isSendingBlocked(opp.campaign)) continue;
    if (opp?.company?.isTest) continue; // test data never enters the queue
    if (opp?.status === "Replied" || opp?.journeyStatus === "stopped") continue; // replied: auto-stopped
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
        : planned.deferReason ? holdReasonAr(planned.deferReason) : null,
      actionLabel: step?.action === "auto_send" ? "إرسال آلي" : "مسودة للمراجعة",
      paused: false,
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
    if (m.campaign && isSendingBlocked(m.campaign)) continue;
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
    if (m.campaign && isSendingBlocked(m.campaign)) continue;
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

  for (const m of structural as any[]) {
    if (m.campaign && isSendingBlocked(m.campaign)) continue;
    const failure = classifyProviderError(recordedFailureError(m) ?? "");
    if (failure.kind !== "structural") continue;
    items.push({
      kind: "structural_failure", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      opportunityId: m.opportunityId, stepId: m.journeyStepId ?? null, emailId: m.id,
      dueAt: null, plannedAt: now,
      deferReason: `${failure.labelAr} — الرسالة ما طلعت أصلاً. ${failure.nextStepAr}`,
      actionLabel: "أعد الإدراج بعد إصلاح السبب",
      paused: false,
    });
  }

  return sortUnifiedQueue(items);
}

/** Cheap exact count for tab badges — same exclusion as the queue itself:
 * paused/stopped campaigns contribute nothing, so badge and list agree. */
export async function countUnifiedQueue(): Promise<number> {
  const executableCampaign = {
    OR: [
      { campaignId: null },
      { campaign: { is: { status: "Active", sendingPaused: false } } },
    ],
  };
  const notRepliedEmail = {
    OR: [{ opportunityId: null }, { opportunity: { is: { status: { not: "Replied" }, journeyStatus: "active" } } }],
  };
  const [actions, approved, retries, structuralCount, timeDue] = await Promise.all([
    // JourneyAction has no campaign relation (scalar campaignId only), so
    // resolve executable campaign ids and count in memory.
    (async () => {
      const [rows, active] = await Promise.all([
        prisma.journeyAction.findMany({
          where: { status: { in: ["pending", "held"] } },
          select: { campaignId: true, opportunityId: true, stepId: true, status: true },
        }).catch(() => []),
        prisma.campaign.findMany({
          where: { status: "Active", sendingPaused: false }, select: { id: true },
        }).catch(() => []),
      ]);
      const activeIds = new Set(active.map((c: any) => c.id));
      // Actions without a campaignId inherit their opportunity's campaign.
      const actionOppIds = [...new Set(rows.map((r: any) => r.opportunityId))];
      const actionOpps = actionOppIds.length
        ? await prisma.opportunity.findMany({
            where: { id: { in: actionOppIds } },
            select: { id: true, status: true, journeyStatus: true, campaign: { select: { status: true, sendingPaused: true } } },
          }).catch(() => [])
        : [];
      const repliedOppIds = new Set(
        actionOpps.filter((o: any) => o.status === "Replied" || o.journeyStatus === "stopped").map((o: any) => o.id),
      );
      const orphanBlocked = new Set(
        actionOpps.filter((o: any) => o.campaign && isSendingBlocked(o.campaign)).map((o: any) => o.id),
      );
      const kept = rows.filter((r: any) =>
        !repliedOppIds.has(r.opportunityId) &&
        (r.campaignId ? activeIds.has(r.campaignId) : !orphanBlocked.has(r.opportunityId)),
      );
      return {
        count: kept.length,
        pendingKeys: new Set(kept.filter((r: any) => r.status === "pending").map((r: any) => `${r.opportunityId}:${r.stepId}`)),
      };
    })(),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Approved", contentGenerated: true, sendHoldReason: null, OR: [{ holdUntil: null }, { holdUntil: { lte: new Date() } }], AND: [executableCampaign, notRepliedEmail, NOT_TEST_EMAIL] } as any }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", AND: [executableCampaign, notRepliedEmail, NOT_TEST_EMAIL] } as any }).catch(() => 0),
    (async () => {
      const rows = await prisma.emailMessage.findMany({
        where: { direction: "Outbound", status: "Failed", sentAt: null, AND: [executableCampaign, notRepliedEmail, NOT_TEST_EMAIL] } as any,
        select: { deliveryEvents: true, originalFailure: true, failureKind: true }, take: 500,
      }).catch(() => [] as any[]);
      return rows.filter((r: any) => classifyProviderError(recordedFailureError(r) ?? "").kind === "structural").length;
    })(),
    getJourneyDue().catch(() => []),
  ]);
  // Time-due steps are list rows too; dedupe against pending actions exactly
  // as getUnifiedQueue does, so badge and list agree.
  const timeDueCount = timeDue.filter(
    (d: any) => !actions.pendingKeys.has(`${d.opportunityId}:${d.step.id}`),
  ).length;
  return actions.count + approved + retries + structuralCount + timeDueCount;
}

/** Frozen work in paused/stopped campaigns, for the «مجمّدة» counter that
 * opens them. No planned date exists for these rows — resume reschedules
 * them from the resume moment — so they carry no date at all, only the
 * campaign that froze them. Never sendable from here. */
export type FrozenQueueItem = {
  id: string;
  title: string;
  company: string | null;
  campaignName: string | null;
  campaignId: string | null;
  opportunityId: string | null;
  kindLabel: string;
};

export async function getFrozenQueue(campaignId?: string): Promise<FrozenQueueItem[]> {
  const [actions, approved, retries, drafts, campaigns] = await Promise.all([
    prisma.journeyAction.findMany({
      where: { status: { in: ["pending", "held"] }, ...(campaignId ? { campaignId } : {}) },
      orderBy: { dueAt: "asc" }, take: 200,
    }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Approved", contentGenerated: true, OR: [{ sendHoldReason: null }, { sendHoldReason: "campaign_paused" }], AND: [NOT_TEST_EMAIL], ...(campaignId ? { campaignId } : {}) } as any,
      orderBy: { approvedAt: "asc" }, take: 100,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", AND: [NOT_TEST_EMAIL], ...(campaignId ? { campaignId } : {}) } as any,
      orderBy: { holdUntil: "asc" }, take: 100,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    // Frozen drafts too (awaiting approval / held / scheduled-later closing):
    // the counter must cover ALL frozen work, not only queue-shaped rows.
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Draft", AND: [NOT_TEST_EMAIL], ...(campaignId ? { campaignId } : {}) } as any,
      orderBy: { createdAt: "asc" }, take: 200,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { id: true, name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    prisma.campaign.findMany({ select: { id: true, name: true, status: true, sendingPaused: true, journey: true } }).catch(() => []),
  ]);
  const campaignById = new Map(campaigns.map((c: any) => [c.id, c]));
  const oppIds = [...new Set(actions.map((a: any) => a.opportunityId))];
  const opps = oppIds.length
    ? await prisma.opportunity.findMany({
        where: { id: { in: oppIds } },
        include: {
          company: { select: { nameAr: true, nameEn: true, isTest: true } },
          campaign: { select: { name: true, journey: true, status: true, sendingPaused: true } },
        },
      }).catch(() => [])
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));

  const items: FrozenQueueItem[] = [];
  for (const a of actions as any[]) {
    const opp: any = oppById.get(a.opportunityId);
    const campaign = (a.campaignId ? campaignById.get(a.campaignId) : null) ?? opp?.campaign;
    if (!campaign || !isSendingBlocked(campaign)) continue;
    if (opp?.company?.isTest) continue;
    const step = parseJourney(campaign.journey ?? opp?.campaign?.journey).steps?.find((s) => s.id === a.stepId);
    items.push({
      id: a.id,
      title: step?.subject?.trim() || step?.name || "خطوة متابعة",
      company: opp?.company?.nameAr || opp?.company?.nameEn || null,
      campaignName: campaign.name ?? null,
      campaignId: campaign.id ?? a.campaignId ?? null,
      opportunityId: a.opportunityId,
      kindLabel: a.status === "held" ? "خطوة واقفة" : "خطوة واقفة",
    });
  }
  for (const m of approved as any[]) {
    if (!m.campaign || !isSendingBlocked(m.campaign)) continue;
    items.push({
      id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignName: m.campaign.name ?? null, campaignId: m.campaignId ?? null,
      opportunityId: m.opportunityId, kindLabel: "معتمدة مجمّدة",
    });
  }
  for (const m of retries as any[]) {
    if (!m.campaign || !isSendingBlocked(m.campaign)) continue;
    items.push({
      id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignName: m.campaign.name ?? null, campaignId: m.campaignId ?? null,
      opportunityId: m.opportunityId, kindLabel: "إعادة محاولة مجمّدة",
    });
  }
  for (const m of drafts as any[]) {
    if (!m.campaign || !isSendingBlocked(m.campaign)) continue;
    items.push({
      id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignName: m.campaign.name ?? null, campaignId: m.campaignId ?? null,
      opportunityId: m.opportunityId,
      kindLabel: m.sendHoldReason === "closing_held" ? "رسالة أخيرة مجمّدة" : "مسودة مجمّدة",
    });
  }
  return items;
}
