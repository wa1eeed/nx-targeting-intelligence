import { prisma } from "@/lib/prisma";
import { getSchedulingConfig } from "./settings";
import { countSentToday, countSentSince } from "./emails";
import { getSchedulerHeartbeat, parseJourney } from "./journey";
import { getEmailProvider } from "@/lib/email/provider";
import { holdReasonAr, isHeld, canReleaseHold } from "./campaign-gates";
import {
  buildStatusSentence,
  resolveEffectiveScheduling,
  scheduleChangeAt,
  plannedSendAt,
  capReadyAt,
  type EffectiveScheduling,
} from "./scheduling";

/**
 * «وش يصير الآن؟» — the live status behind the panel shown in Settings,
 * campaign detail, and Followups (UX Wave 2). One query set, one plain
 * Arabic state sentence, the next message + its real planned time (the
 * send-time equation), today's sends vs caps, window state + flip time,
 * queue counts, scheduler heartbeat, the current blocker + its fix, and
 * the next 5 items in order with defer reasons.
 */

export type LiveQueueItem = {
  kind: "scheduled_step" | "approved" | "retry" | "scheduled_later";
  id: string;
  title: string;
  company: string | null;
  campaignId: string | null;
  campaignName: string | null;
  dueAt: Date | null;
  plannedAt: Date;
  deferReason: string | null; // Arabic, ready to render
};

export type LiveStatus = {
  scope: "global" | "campaign";
  campaign: { id: string; name: string; status: string; mode: string; sendingPaused: boolean } | null;
  eff: EffectiveScheduling;
  sentence: string;
  tone: "ok" | "warn" | "blocked" | "idle";
  windowOpen: boolean;
  windowChangeAt: Date;
  sentTodayGlobal: number;
  sentTodayCampaign: number | null;
  sentThisHourGlobal: number;
  counts: { scheduled: number; scheduledLater: number; held: number; needsDecision: number; approved: number; draft: number };
  next: LiveQueueItem | null;
  nextFive: LiveQueueItem[];
  heartbeatAt: Date | null;
  blocker: { label: string; fixLabel: string; fixHref: string } | null;
};

const fmtWhen = (d: Date) =>
  Number.isFinite(new Date(d).getTime())
    ? new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        timeZone: "Asia/Riyadh", weekday: "short", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(d)
    : "—";

export async function getLiveStatus(campaignId?: string): Promise<LiveStatus> {
  const now = new Date();
  const global = await getSchedulingConfig();
  const campaign = campaignId
    ? await prisma.campaign.findUnique({ where: { id: campaignId } })
    : null;
  const eff = resolveEffectiveScheduling(global, (campaign as any)?.schedulingOverrides);
  const scopeWhere = campaignId ? { campaignId } : {};

  const [
    sentTodayGlobal, sentTodayCampaign, sentThisHourGlobal, sentThisHourCampaign,
    scheduledCount, heldActions, approvedCount, draftCount,
    pendingActions, approvedMsgs, retryMsgs, scheduledLaterMsgs, scheduledLaterCount, heldMsgs, awaitingCount, heartbeatAt, lastSent,
  ] = await Promise.all([
    countSentToday().catch(() => 0),
    campaignId ? countSentToday(campaignId).catch(() => null) : Promise.resolve(null),
    countSentSince(new Date(now.getTime() - 3600000)).catch(() => 0),
    campaignId ? countSentSince(new Date(now.getTime() - 3600000), campaignId).catch(() => undefined) : Promise.resolve(undefined),
    prisma.journeyAction.count({ where: { status: "pending", ...(campaignId ? { campaignId } : {}) } }).catch(() => 0),
    prisma.journeyAction.count({ where: { status: "held", ...(campaignId ? { campaignId } : {}) } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Approved", ...scopeWhere } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Draft", ...scopeWhere } }).catch(() => 0),
    prisma.journeyAction.findMany({
      where: { status: "pending", ...(campaignId ? { campaignId } : {}) },
      orderBy: { dueAt: "asc" }, take: 20,
    }).catch(() => []),
    prisma.emailMessage.findMany({
      // Ready lane only: an approved-but-held message is NOT next to send.
      where: { direction: "Outbound", status: "Approved", contentGenerated: true, ...scopeWhere,
        NOT: { OR: [{ sendHoldReason: { in: ["closing_held", "human_review_overdue", "journey_stopped", "deferred_by_owner"] } }, { holdUntil: { gt: now } }] } },
      orderBy: { approvedAt: "asc" }, take: 20,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true } } },
    }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", ...scopeWhere },
      orderBy: { holdUntil: "asc" }, take: 20,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true } } },
    }).catch(() => []),
    // «مجدولة لاحقاً» lane, same definition as /messages?lane=scheduled_later
    // (owner 2026-12-26: settings «التالي بالترتيب» must match that lane —
    // it previously excluded closings entirely and showed other items).
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, ...scopeWhere, OR: [
        { sendHoldReason: "closing_held", holdUntil: { gt: now } },
        { sendHoldReason: "deferred_by_owner", holdUntil: { gt: now } },
      ] },
      orderBy: [{ holdUntil: "asc" }, { createdAt: "asc" }], take: 20,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    prisma.emailMessage.count({
      where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, ...scopeWhere, OR: [
        { sendHoldReason: "closing_held", OR: [{ holdUntil: null }, { holdUntil: { gt: now } }] },
        { sendHoldReason: "deferred_by_owner", holdUntil: { gt: now } },
      ] },
    }).catch(() => 0),
    prisma.emailMessage.findMany({
      where: {
        direction: "Outbound", status: { in: ["Draft", "Approved"] }, ...scopeWhere,
        OR: [{ sendHoldReason: { not: null } }, { holdUntil: { gt: now } }],
      },
      select: { status: true, sendHoldReason: true, holdUntil: true }, take: 500,
    }).catch(() => []),
    prisma.emailMessage.count({
      where: {
        direction: "Outbound", status: "Draft", contentGenerated: true, ...scopeWhere,
        NOT: { OR: [{ sendHoldReason: { in: ["closing_held", "human_review_overdue", "journey_stopped", "deferred_by_owner"] } }, { holdUntil: { gt: now } }] },
      },
    }).catch(() => 0),
    getSchedulerHeartbeat().catch(() => null),
    prisma.emailMessage.findFirst({
      where: { direction: "Outbound", sentAt: { not: null }, status: { in: ["Sent", "Delivered", "Opened", "Clicked"] } },
      orderBy: { sentAt: "desc" }, select: { sentAt: true },
    }).catch(() => null),
  ]);

  const heldMessages = heldMsgs.filter((m: any) => isHeld(m, now) || canReleaseHold(m)).length;
  const releasable = heldMsgs.filter((m: any) => canReleaseHold(m)).length;
  const counts = {
    scheduled: scheduledCount,
    scheduledLater: scheduledLaterCount,
    held: heldActions + heldMessages,
    needsDecision: awaitingCount + releasable + heldActions,
    approved: approvedCount,
    draft: draftCount,
  };

  const { open: windowOpen, changeAt: windowChangeAt } = scheduleChangeAt(eff, now);
  const cap = capReadyAt({
    sentTodayGlobal, sentTodayCampaign: sentTodayCampaign ?? undefined,
    sentThisHourGlobal, sentThisHourCampaign, eff, now,
  });
  const spacingReadyAt =
    eff.spacingMinutes > 0 && lastSent?.sentAt
      ? new Date(new Date(lastSent.sentAt).getTime() + eff.spacingMinutes * 60000)
      : null;

  // Resolve scheduled-step titles/companies.
  const oppIds = [...new Set(pendingActions.map((a: any) => a.opportunityId))];
  const opps = oppIds.length
    ? await prisma.opportunity.findMany({
        where: { id: { in: oppIds } },
        include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, journey: true, status: true, sendingPaused: true } } },
      }).catch(() => [])
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));

  const items: LiveQueueItem[] = [];
  for (const a of pendingActions) {
    const opp: any = oppById.get(a.opportunityId);
    const step = parseJourney(opp?.campaign?.journey).steps?.find((s) => s.id === a.stepId);
    const paused = opp?.campaign && (opp.campaign.sendingPaused || opp.campaign.status !== "Active");
    if (paused) continue; // stopped campaign steps are not «next» — they wait for resume
    const planned = plannedSendAt({ dueAt: a.dueAt, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "scheduled_step", id: a.id,
      title: step?.subject?.trim() || step?.name || "خطوة متابعة مجدولة",
      company: opp?.company?.nameAr || opp?.company?.nameEn || null,
      campaignId: a.campaignId, campaignName: opp?.campaign?.name ?? null,
      dueAt: a.dueAt, plannedAt: planned.at,
      deferReason: paused ? holdReasonAr("campaign_paused") : planned.deferReason ? holdReasonAr(planned.deferReason) : null,
    });
  }
  for (const m of approvedMsgs as any[]) {
    const planned = plannedSendAt({ capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "approved", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      dueAt: null, plannedAt: planned.at,
      deferReason: !eff.masterAutoSend || !eff.autoSendApproved
        ? "معتمدة وتنتظر إرسالك اليدوي (الإرسال الآلي للمعتمدة موقف)"
        : !eff.autoSendApprovedSince || !m.approvedAt || new Date(m.approvedAt) < new Date(eff.autoSendApprovedSince)
          ? "معتمدة قبل تفعيل الإرسال الآلي — تنتظر إرسالك اليدوي"
          : planned.deferReason ? holdReasonAr(planned.deferReason) : null,
    });
  }
  for (const m of retryMsgs as any[]) {
    const planned = plannedSendAt({ dueAt: m.holdUntil, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "retry", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      dueAt: m.holdUntil, plannedAt: planned.at,
      deferReason: holdReasonAr("temporary_failure"),
    });
  }
  for (const m of scheduledLaterMsgs as any[]) {
    if (m.campaign && (m.campaign.sendingPaused || m.campaign.status !== "Active")) continue;
    const planned = plannedSendAt({ dueAt: m.holdUntil, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "scheduled_later", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      dueAt: m.holdUntil, plannedAt: planned.at,
      deferReason: "مجدولة لاحقاً — لا إجراء منك؛ ترسل آلياً عند الاستحقاق إن لم يرد العميل أو يرتد أو يلغِ الاشتراك",
    });
  }
  items.sort((a, b) => a.plannedAt.getTime() - b.plannedAt.getTime());
  const nextFive = items.slice(0, 5);
  const next = nextFive[0] ?? null;

  const providerReady = getEmailProvider().configured;
  const dailyCap = campaignId ? eff.campaignDailyLimit : eff.globalDailyLimit;
  const sentToday = campaignId ? (sentTodayCampaign ?? 0) : sentTodayGlobal;
  const { sentence, tone } = buildStatusSentence({
    campaignStatus: campaign?.status, campaignMode: campaign?.mode,
    sendingPaused: campaign?.sendingPaused, masterAutoSend: eff.masterAutoSend,
    providerReady, windowOpen, windowChangeLabel: fmtWhen(windowChangeAt),
    sentToday, dailyCap, capFull: sentToday >= dailyCap,
    needsDecision: counts.needsDecision,
    nextLabel: next ? `لـ«${next.company ?? next.title}» تطلع ${fmtWhen(next.plannedAt)}` : null,
    scheduled: counts.scheduled,
  });

  let blocker: LiveStatus["blocker"] = null;
  const heartbeatStale = heartbeatAt && now.getTime() - new Date(heartbeatAt).getTime() > 10 * 60000;
  if (!providerReady) {
    blocker = { label: "مزود البريد (Resend) مو مهيأ — ما تطلع رسالة", fixLabel: "هيّئ المزود", fixHref: "/settings#sending" };
  } else if (campaign && (campaign.status === "Paused" || campaign.status === "Archived" || campaign.sendingPaused)) {
    blocker = { label: "الحملة موقفة — المجدول محجوز لين الاستئناف", fixLabel: "راجِع الاستئناف", fixHref: `/campaigns/${campaign.id}` };
  } else if (!eff.masterAutoSend && (counts.scheduled > 0 || counts.approved > 0)) {
    blocker = { label: "المفتاح الرئيسي للإرسال الآلي موقف", fixLabel: "شغّله من الإعدادات", fixHref: "/settings#scheduling" };
  } else if (heartbeatStale) {
    blocker = { label: "المجدول الداخلي ما أعطى نبضة من أكثر من ١٠ دقائق", fixLabel: "راجِع حالة المجدول", fixHref: "/settings#scheduling" };
  } else if (counts.needsDecision > 0) {
    blocker = { label: `${counts.needsDecision} رسالة تحتاج قرارك`, fixLabel: "افتح ما يحتاج قرارك", fixHref: `/messages?lane=${awaitingCount > 0 ? "awaiting" : "held"}${campaignId ? `&campaignId=${campaignId}` : ""}` };
  }

  return {
    scope: campaignId ? "campaign" : "global",
    campaign: campaign
      ? { id: campaign.id, name: campaign.name, status: campaign.status, mode: campaign.mode, sendingPaused: campaign.sendingPaused }
      : null,
    eff, sentence, tone, windowOpen, windowChangeAt,
    sentTodayGlobal, sentTodayCampaign, sentThisHourGlobal,
    counts, next, nextFive, heartbeatAt, blocker,
  };
}
