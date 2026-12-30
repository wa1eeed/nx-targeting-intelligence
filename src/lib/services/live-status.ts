import { prisma } from "@/lib/prisma";
import { getSchedulingConfig } from "./settings";
import { countSentToday, countSentSince } from "./emails";
import { NOT_TEST_EMAIL } from "./test-data";
import { getSchedulerHeartbeat, parseJourney } from "./journey";
import { getEmailProvider } from "@/lib/email/provider";
import { holdReasonAr, queueLaneWhere, ENGAGED_STATUSES } from "./campaign-gates";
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
  counts: { scheduled: number; scheduledLater: number; scheduledLaterUnstamped: number; held: number; needsDecision: number; approved: number; draft: number };
  /** Human scope label — every count below is in exactly this scope. */
  scopeLabel: string;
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
  // Scope truth (owner mismatch 2026-12-26): with no campaign, this panel
  // counts ACTIVE, unpaused campaigns only — the same scope its
  // /messages?campaignId=__active__ link lands on. It never silently pools
  // stopped campaigns (insurance) into «اللي بيطلع بعد شوي» or the tiles.
  const activeCampaignIds = campaignId ? null : await prisma.campaign.findMany({
    where: { status: "Active", sendingPaused: false }, select: { id: true },
  }).then((rows) => rows.map((r) => r.id)).catch(() => [] as string[]);
  const scopeWhere: Record<string, unknown> = campaignId
    ? { campaignId, AND: [NOT_TEST_EMAIL] }
    : { campaign: { is: { status: "Active", sendingPaused: false } }, AND: [NOT_TEST_EMAIL] };
  const actionScope = campaignId ? { campaignId } : { campaignId: { in: activeCampaignIds ?? [] } };
  const scopeLabel = campaignId ? "هذه الحملة" : "الحملات النشطة فقط";

  const [
    sentTodayGlobal, sentTodayCampaign, sentThisHourGlobal, sentThisHourCampaign,
    scheduledCount, heldActions, approvedCount, draftCount,
    pendingActions, approvedMsgs, retryMsgs, scheduledLaterMsgs, scheduledLaterCount, heldLaneCount, scheduledLaterUnstampedCount, awaitingCount, awaitingOwnerCount, heartbeatAt, lastSent,
  ] = await Promise.all([
    countSentToday().catch(() => 0),
    campaignId ? countSentToday(campaignId).catch(() => null) : Promise.resolve(null),
    countSentSince(new Date(now.getTime() - 3600000)).catch(() => 0),
    campaignId ? countSentSince(new Date(now.getTime() - 3600000), campaignId).catch(() => undefined) : Promise.resolve(undefined),
    prisma.journeyAction.count({ where: { status: "pending", ...actionScope } }).catch(() => 0),
    prisma.journeyAction.count({ where: { status: "held", ...actionScope } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Approved", ...scopeWhere } }).catch(() => 0),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: "Draft", ...scopeWhere } }).catch(() => 0),
    prisma.journeyAction.findMany({
      where: { status: "pending", ...actionScope },
      orderBy: [{ dueAt: "asc" }, { createdAt: "asc" }], take: 50,
    }).catch(() => []),
    prisma.emailMessage.findMany({
      // Ready lane only: an approved-but-held message is NOT next to send.
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("ready", now)] } as any,
      orderBy: [{ approvedAt: "asc" }, { createdAt: "asc" }], take: 50,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", status: "Failed", sendHoldReason: "temporary_failure", ...scopeWhere },
      orderBy: [{ holdUntil: "asc" }, { createdAt: "asc" }], take: 50,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true } } },
    }).catch(() => []),
    // «مجدولة لاحقاً» — queueLaneWhere is the single definition shared with
    // /messages, so this count, this list and the linked lane always agree.
    prisma.emailMessage.findMany({
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("scheduled_later", now)] } as any,
      orderBy: [{ holdUntil: "asc" }, { createdAt: "asc" }], take: 50,
      include: { company: { select: { nameAr: true, nameEn: true } }, campaign: { select: { name: true, status: true, sendingPaused: true, mode: true } } },
    }).catch(() => []),
    prisma.emailMessage.count({
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("scheduled_later", now)] } as any,
    }).catch(() => 0),
    // Held = held lane only. Future scheduled-later closings are NOT held
    // and never inflate «يحتاج قرارك» — they need no action.
    prisma.emailMessage.count({
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("held", now)] } as any,
    }).catch(() => 0),
    prisma.emailMessage.count({
      where: { direction: "Outbound", ...scopeWhere, holdUntil: null, AND: [NOT_TEST_EMAIL, queueLaneWhere("scheduled_later", now)] } as any,
    }).catch(() => 0),
    prisma.emailMessage.count({
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("awaiting", now)] } as any,
    }).catch(() => 0),
    // Awaiting that genuinely needs the owner: AI approve+send drafts are
    // not a decision (owner 2026-12-31), so needsDecision excludes them.
    prisma.emailMessage.count({
      where: { direction: "Outbound", ...scopeWhere, AND: [NOT_TEST_EMAIL, queueLaneWhere("awaiting", now),
        { OR: [{ campaignId: null }, { campaign: { is: { mode: { not: "RestrictedAutoSend" } } } }] }] } as any,
    }).catch(() => 0),
    getSchedulerHeartbeat().catch(() => null),
    prisma.emailMessage.findFirst({
      where: { direction: "Outbound", sentAt: { not: null }, status: { in: [...ENGAGED_STATUSES] }, AND: [NOT_TEST_EMAIL] } as any,
      orderBy: { sentAt: "desc" }, select: { sentAt: true },
    }).catch(() => null),
  ]);

  const counts = {
    scheduled: scheduledCount,
    scheduledLater: scheduledLaterCount,
    // Closings in the lane without a stamped due date: counted and linked,
    // but they have no honest planned time, so they never enter nextFive.
    scheduledLaterUnstamped: scheduledLaterUnstampedCount,
    held: heldActions + heldLaneCount,
    needsDecision: awaitingOwnerCount + heldLaneCount + heldActions,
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
        include: { company: { select: { nameAr: true, nameEn: true, isTest: true } }, campaign: { select: { name: true, journey: true, status: true, sendingPaused: true } } },
      }).catch(() => [])
    : [];
  const oppById = new Map(opps.map((o: any) => [o.id, o]));

  const items: LiveQueueItem[] = [];
  for (const a of pendingActions) {
    const opp: any = oppById.get(a.opportunityId);
    const step = parseJourney(opp?.campaign?.journey).steps?.find((s) => s.id === a.stepId);
    const paused = !opp?.campaign || opp.campaign.sendingPaused || opp.campaign.status !== "Active";
    if (paused) continue; // stopped/unknown campaign steps are not «next»
    if (opp?.company?.isTest) continue; // test data never enters counters/queues
    const planned = plannedSendAt({ dueAt: a.dueAt, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "scheduled_step", id: a.id,
      title: step?.subject?.trim() || step?.name || "خطوة متابعة مجدولة",
      company: opp?.company?.nameAr || opp?.company?.nameEn || null,
      campaignId: a.campaignId, campaignName: opp?.campaign?.name ?? null,
      dueAt: a.dueAt, plannedAt: planned.at,
      deferReason: [
        step?.action === "auto_send" ? "خطوة إرسال آلي عند الاستحقاق" : "خطوة تنتج مسودة لمراجعتك، ليست إرسالاً مباشراً",
        planned.deferReason ? holdReasonAr(planned.deferReason) : null,
      ].filter(Boolean).join(" · "),
    });
  }
  for (const m of approvedMsgs as any[]) {
    if (m.campaign && (m.campaign.sendingPaused || m.campaign.status !== "Active")) continue;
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
    if (m.campaign && (m.campaign.sendingPaused || m.campaign.status !== "Active")) continue;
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
    if (!m.holdUntil) continue; // unstamped: counted above, no honest time
    if (m.campaign && (m.campaign.sendingPaused || m.campaign.status !== "Active")) continue;
    const planned = plannedSendAt({ dueAt: m.holdUntil, capReadyAt: cap?.at, spacingReadyAt, eff, now });
    items.push({
      kind: "scheduled_later", id: m.id, title: m.subject,
      company: m.company?.nameAr || m.company?.nameEn || m.toEmail,
      campaignId: m.campaignId, campaignName: m.campaign?.name ?? null,
      dueAt: m.holdUntil, plannedAt: planned.at,
      deferReason:
        m.status === "Draft" && m.sendHoldReason === "closing_held" && m.contentGenerated &&
        m.campaign?.mode === "RestrictedAutoSend" && eff.masterAutoSend
          ? "مجدولة لاحقاً — لا إجراء منك؛ ترسل آلياً عند الاستحقاق إن لم يرد العميل أو يرتد أو يلغِ الاشتراك"
          : "مجدولة لاحقاً — لا إجراء منك الآن؛ عند الاستحقاق تحتاج مسار الإرسال المعتمد لحملتها (ليست إرسالاً آلياً مضموناً)",
    });
  }
  items.sort((a, b) =>
    a.plannedAt.getTime() - b.plannedAt.getTime() ||
    (a.dueAt?.getTime() ?? 0) - (b.dueAt?.getTime() ?? 0) ||
    a.id.localeCompare(b.id));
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
    blocker = { label: "المجدول الداخلي ما أعطى نبضة من أكثر من 10 دقائق", fixLabel: "راجِع حالة المجدول", fixHref: "/settings#scheduling" };
  } else if (counts.needsDecision > 0) {
    blocker = { label: `${counts.needsDecision} رسالة تحتاج قرارك`, fixLabel: "افتح ما يحتاج قرارك", fixHref: `/messages?lane=${awaitingOwnerCount > 0 ? "awaiting" : "held"}&campaignId=${campaignId ?? "__active__"}` };
  }

  return {
    scope: campaignId ? "campaign" : "global",
    campaign: campaign
      ? { id: campaign.id, name: campaign.name, status: campaign.status, mode: campaign.mode, sendingPaused: campaign.sendingPaused }
      : null,
    eff, sentence, tone, windowOpen, windowChangeAt,
    sentTodayGlobal, sentTodayCampaign, sentThisHourGlobal,
    counts, scopeLabel, next, nextFive, heartbeatAt, blocker,
  };
}
