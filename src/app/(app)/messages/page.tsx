import Link from "next/link";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import { isReplyStopped } from "@/lib/reply-stopped";
import { redirect } from "next/navigation";
import { Mail, ShieldOff, Languages, Building2, Type, Lightbulb, Paperclip, Megaphone, Layers, ArrowRight, MailOpen, MousePointerClick, FileEdit, Activity, X, ChevronDown, Pencil } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EmailStatusBadge } from "@/lib/labels";
import { suppressionKind, SUPPRESSION_REASON_AR } from "@/lib/growth";
import { MessageDates } from "@/components/ui/message-dates";
import { MessageJourneyPositionStrip } from "@/components/ui/message-journey-position";
import { journeyPositionFor } from "@/lib/message-journey-position";
import { parseJourney } from "@/lib/services/journey";
import { EmailPipeline } from "@/components/ui/email-pipeline";
import { messageDateRows } from "@/lib/message-card-dates";
import { formatDateTime } from "@/lib/utils";
import { getEmailProvider } from "@/lib/email/provider";
import { renderEmailHtml, effectiveEmailAssets, getSendingHealth, countSentToday } from "@/lib/services/emails";
import { getSchedulingConfig } from "@/lib/services/settings";
import { resolveEffectiveScheduling, nextScheduleOpen, isWithinSendSchedule } from "@/lib/services/scheduling";
import { CountdownTimer } from "@/components/ui/countdown-timer";
import { estimateQueueSlot, dailyGoal, generationAtFor } from "@/lib/countdown";
import { templateDueAt } from "@/lib/services/template-generation";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import { unsubscribeUrl } from "@/lib/unsubscribe";
import { getEmailSignature } from "@/lib/services/settings";
import { getCampaignMessageGroups } from "@/lib/services/outreach-journey";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { MessageActions } from "./message-actions";
import { MessageMoreMenu } from "./message-more-menu";
import { MessagePreview } from "./message-preview";
import { QueueFilters } from "./queue-filters";
import { BulkSend } from "./bulk-send";
import { BulkApprove } from "./bulk-approve";
import { ALL_CAMPAIGNS, ACTIVE_CAMPAIGNS, NO_CAMPAIGN, resolveQueueCampaignFilter } from "@/lib/queue-default";
import { removeSuppressionAction, releaseHoldAction, rejectDraftAction, deferDraftAction } from "@/lib/actions/emails";
import { DraftEditor } from "./draft-editor";
import { holdReasonAr, canReleaseHold, isHeld, classifyQueueLane, QUEUE_LANES, queueLaneWhere, approvedOverflowState, draftNeedsOwnerApproval, MESSAGE_TABS, SENT_FILTERS, messageTabWhere, resolveMessageTabParam, type QueueLane, type MessageTab, type SentFilter } from "@/lib/services/campaign-gates";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Pagination, parsePage, clampPage } from "@/components/ui/pagination";

function Rationale({ icon, label, value }: { icon: React.ReactNode; label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex items-start gap-2 text-xs">
      <span className="text-primary shrink-0 mt-0.5">{icon}</span>
      <span><span className="text-muted-foreground">{label}: </span>{value}</span>
    </div>
  );
}

/** «المزيد» menu item: full-width 44px target, quiet until hover. */
const MENU_ITEM = "flex min-h-11 w-full items-center rounded-lg px-3 text-start text-sm font-bold text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

export const dynamic = "force-dynamic";

/** Tab where — single source of truth in campaign-gates.messageTabWhere
 *  (built from the lane definitions), shared with Settings live-status so
 *  counts and rows always agree. Frozen campaigns never sit in pending
 *  tabs promising action/auto-send (audit 2026-12-27); sent is history. */
function laneWhere(lane: QueueLane, now: Date): Prisma.EmailMessageWhereInput {
  const base = queueLaneWhere(lane, now) as Prisma.EmailMessageWhereInput;
  if (lane === "sent" || lane === "failed") return base;
  return {
    AND: [base, { OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] }],
  } as Prisma.EmailMessageWhereInput;
}
function tabWhere(tab: MessageTab, now: Date, filter: SentFilter): Prisma.EmailMessageWhereInput {
  const base = messageTabWhere(tab, now, filter) as Prisma.EmailMessageWhereInput;
  if (tab === "sent") return base;
  return {
    AND: [base, { OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }] }],
  } as Prisma.EmailMessageWhereInput;
}

/** Campaign-scope where for the picker value (incl. __active__). */
function campaignScopeWhere(campaignId: string | undefined): Prisma.EmailMessageWhereInput {
  if (campaignId === NO_CAMPAIGN) return { campaignId: null };
  if (campaignId === ACTIVE_CAMPAIGNS) return { campaign: { is: { status: "Active", sendingPaused: false } } };
  if (campaignId && campaignId !== ALL_CAMPAIGNS) return { campaignId };
  return {};
}

function bodySnippet(body: string): string {
  const text = body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
  return text.length > 160 ? `${text.slice(0, 160)}…` : text;
}

export default async function MessagesPage({ searchParams }: { searchParams: { view?: string; campaignId?: string; q?: string; status?: string; lane?: string; tab?: string; filter?: string; page?: string; suppressionPage?: string } }) {
  const explicitCampaignId = searchParams.campaignId?.trim() || undefined;
  // Default filter (owner 2026-12-26): no ?campaignId= lands on the ACTIVE
  // contractors campaign, not «كل الحملات». «كل الحملات» is the explicit
  // __all__ choice in the picker; the campaigns overview stays unfiltered.
  const campaignOptions = await prisma.campaign.findMany({
    where: { status: { not: "Archived" } },
    select: { id: true, name: true, status: true, mode: true, schedulingOverrides: true, createdAt: true, updatedAt: true },
    orderBy: { createdAt: "desc" },
  });
  const resolvedFilter = resolveQueueCampaignFilter(explicitCampaignId, campaignOptions);
  const campaignId = searchParams.view === "campaigns" && !explicitCampaignId
    ? undefined
    : resolvedFilter.campaignId;
  const isDefaultCampaign = !!campaignId && resolvedFilter.isDefault;
  const q = searchParams.q?.trim() || undefined;
  const page = parsePage(searchParams.page);
  // Four tabs (owner 2026-12-31). Legacy ?lane=/?status= links map to the
  // new tab (+ sent filter): failed → طلعت/ما وصلت, ungenerated → ما
  // انكتبت للحين, ready/scheduled_later → بتطلع لحالها, awaiting/held →
  // تحتاج قرارك.
  const { tab, filter: sentFilter } = resolveMessageTabParam(searchParams);
  // One home for scheduled work (Wave 3): the unified queue in Followups.
  // The old duplicate scheduled list here is gone; deep links redirect there.
  if (searchParams.view === "scheduled") redirect("/followups?tab=queue");
  let view: "queue" | "campaigns" = "queue";
  if (!explicitCampaignId && searchParams.view === "campaigns") view = "campaigns";
  const where: Prisma.EmailMessageWhereInput = { direction: "Outbound", ...campaignScopeWhere(campaignId) };
  if (q) {
    where.OR = [
      { subject: { contains: q, mode: "insensitive" } },
      { toEmail: { contains: q, mode: "insensitive" } },
      { company: { is: { OR: [{ nameAr: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }] } } },
    ];
  }
  const baseWhere: Prisma.EmailMessageWhereInput = { ...where };
  where.AND = [tabWhere(tab, new Date(), sentFilter)]; // AND so tab OR never clobbers search OR

  const QUEUE_PAGE_SIZE = 40;
  const laneCountsPromise = Promise.all(
    QUEUE_LANES.map(async (l) => [l.key, await prisma.emailMessage.count({ where: { ...baseWhere, AND: [laneWhere(l.key, new Date())] } })] as const),
  ).then((rows) => Object.fromEntries(rows) as Record<QueueLane, number>);
  const tabCountsPromise = Promise.all(
    MESSAGE_TABS.map(async (t) => [t.key, await prisma.emailMessage.count({ where: { ...baseWhere, AND: [tabWhere(t.key, new Date(), "all")] } })] as const),
  ).then((rows) => Object.fromEntries(rows) as Record<MessageTab, number>);
  const sentFilterCountsPromise = Promise.all(
    SENT_FILTERS.map(async (f) => [f.key, await prisma.emailMessage.count({ where: { ...baseWhere, AND: [tabWhere("sent", new Date(), f.key)] } })] as const),
  ).then((rows) => Object.fromEntries(rows) as Record<SentFilter, number>);
  const [outbound, outboundTotal, suppressions, suppressionReasons, laneCounts, tabCounts, sentFilterCounts, bulkApproveCount] = await Promise.all([
    prisma.emailMessage.findMany({
      where,
      orderBy: tab === "outgoing" ? [{ holdUntil: { sort: "asc", nulls: "last" } }, { approvedAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }] : { createdAt: "desc" },
      take: QUEUE_PAGE_SIZE,
      skip: (page - 1) * QUEUE_PAGE_SIZE,
      include: { company: true, campaign: true, opportunity: true, contact: true },
    }),
    prisma.emailMessage.count({ where }),
    prisma.suppression.findMany({ orderBy: { createdAt: "desc" }, take: 25, skip: (parsePage(searchParams.suppressionPage) - 1) * 25 }),
    prisma.suppression.findMany({ select: { reason: true }, take: 50000 }),
    laneCountsPromise,
    tabCountsPromise,
    sentFilterCountsPromise,
    // Bulk-approve scope count: generated + non-held drafts in the current
    // campaign filter (search text does not narrow it — scope is labelled).
    prisma.emailMessage.count({
      where: {
        direction: "Outbound",
        ...campaignScopeWhere(campaignId),
        AND: [laneWhere("awaiting", new Date())],
        NOT: { subject: { contains: "آخر متابعة" } },
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false, mode: { not: "ResearchOnly" } } } }],
      },
    }),
  ]);
  // Pending messages of stopped/paused campaigns are intentionally hidden
  // from the pending tabs (frozen campaigns never promise action), but the
  // owner must see WHY the tabs are zero — surface their count as a note.
  const pendingAllCampaigns = await prisma.emailMessage.count({
    where: { ...baseWhere, AND: [{ OR: [messageTabWhere("outgoing", new Date()), messageTabWhere("decision", new Date()), messageTabWhere("unwritten", new Date())] as Prisma.EmailMessageWhereInput[] }] },
  }).catch(() => 0);
  const frozenPendingCount = Math.max(0, pendingAllCampaigns - ((tabCounts.outgoing ?? 0) + (tabCounts.decision ?? 0) + (tabCounts.unwritten ?? 0)));
  const [signature, health] = await Promise.all([getEmailSignature(), getSendingHealth()]);
  const suppressionCounts = { bounced: 0, complained: 0, unsubscribed: 0, manual: 0, other: 0 };
  for (const r of suppressionReasons) suppressionCounts[suppressionKind(r.reason)]++;
  const groups = view === "campaigns" ? await getCampaignMessageGroups() : [];
  const activeCampaignName = campaignId === NO_CAMPAIGN ? "بدون حملة"
    : campaignId === ACTIVE_CAMPAIGNS ? "الحملات النشطة فقط"
    : campaignId === ALL_CAMPAIGNS ? "كل الحملات"
    : campaignId ? campaignOptions.find((c: any) => c.id === campaignId)?.name ?? outbound.find((e: any) => e.campaignId === campaignId)?.campaign?.name : null;
  // Journey position per card (owner 2026-12-26): which message this is in
  // its opportunity's journey, of how many planned, sent so far, remaining.
  const cardOppIds = [...new Set(outbound.map((e: any) => e.opportunityId).filter(Boolean))] as string[];
  const [siblingEmails, pendingActions] = cardOppIds.length
    ? await Promise.all([
        prisma.emailMessage.findMany({
          where: { opportunityId: { in: cardOppIds }, direction: "Outbound" },
          select: { id: true, opportunityId: true, status: true, subject: true, journeyStepId: true, sendHoldReason: true, sentAt: true, createdAt: true },
          orderBy: { createdAt: "asc" },
        }),
        prisma.journeyAction.findMany({
          where: { opportunityId: { in: cardOppIds }, status: "pending" },
          select: { opportunityId: true, stepId: true, dueAt: true },
        }),
      ])
    : [[], []];
  const positionById = new Map(outbound.map((e: any) => {
    const journey = parseJourney(e.campaign?.journey);
    return [e.id, journeyPositionFor({
      email: e,
      siblings: (siblingEmails as any[]).filter((x) => x.opportunityId === e.opportunityId),
      pendingActions: pendingActions as any[],
      steps: journey.steps ?? [],
      journeyEnabled: !!journey.enabled,
      journeyStopped: e.opportunity?.journeyStatus === "stopped" || e.opportunity?.journeyStatus === "done",
      stoppedByReply: e.opportunity?.status === "Replied",
    })] as const;
  }));
  // Unwritten templates: generation moment = step due − 12h (real, the
  // dispatcher generates then or creates an executor task). Per-card
  // countdown + tab hero to the earliest generation.
  const generationById = new Map<string, { dueAt: Date; generationAt: Date }>();
  for (const e of outbound as any[]) {
    if (e.contentGenerated || !["Draft", "Approved"].includes(e.status)) continue;
    const action = (pendingActions as any[]).find((a) => a.opportunityId === e.opportunityId && a.stepId === e.journeyStepId);
    const dueAt = templateDueAt({ holdUntil: e.holdUntil, journeyActionDueAt: action?.dueAt });
    generationById.set(e.id, { dueAt, generationAt: generationAtFor(dueAt) });
  }
  const earliestGeneration = [...generationById.values()].sort((a, b) => a.generationAt.getTime() - b.generationAt.getTime())[0] ?? null;
  const providerReady = getEmailProvider().configured;
  // Approved daily-cap overflow (owner 2026-12-31): ready-lane cards that
  // cannot leave today only because the daily cap / remaining capacity is
  // full carry an honest badge and stay Approved — never reverted to Draft
  // into «يحتاج اعتمادك». Position = oldest approved first, per campaign.
  const selectedCampaign = campaignId && campaignId !== ALL_CAMPAIGNS && campaignId !== ACTIVE_CAMPAIGNS && campaignId !== NO_CAMPAIGN
    ? campaignOptions.find((c: any) => c.id === campaignId)
    : null;
  const overflowById = new Map<string, { label: string; scheduledLabel: string }>();
  const slotById = new Map<string, { at: string; estimated: boolean }>();
  let readySplit: { today: number; tomorrow: number } | null = null;
  let heroCountdown: { target: string; label: string } | null = null;
  let goal: ReturnType<typeof dailyGoal> | null = null;
  if (tab === "outgoing") {
    const [schedCfg, sentTodayGlobal, readyQueue] = await Promise.all([
      getSchedulingConfig(),
      countSentToday().catch(() => 0),
      prisma.emailMessage.findMany({
        where: { direction: "Outbound", ...campaignScopeWhere(campaignId), AND: [laneWhere("ready", new Date())] },
        select: { id: true, campaignId: true, status: true, contentGenerated: true, sendHoldReason: true, holdUntil: true, approvedAt: true },
        orderBy: [{ approvedAt: "asc" }, { createdAt: "asc" }],
        take: 5000,
      }).catch(() => [] as any[]),
    ]);
    const overridesByCampaign = new Map(campaignOptions.map((c: any) => [c.id, c.schedulingOverrides]));
    const queueCampaignIds = [...new Set((readyQueue as any[]).map((r) => r.campaignId).filter(Boolean))] as string[];
    const sentByCampaign = new Map<string, number>();
    await Promise.all(queueCampaignIds.map(async (id) => {
      sentByCampaign.set(id, await countSentToday(id).catch(() => 0));
    }));
    const positionByCampaign = new Map<string, number>();
    let today = 0, tomorrow = 0;
    for (const r of readyQueue as any[]) {
      const key = r.campaignId ?? "__none__";
      const pos = positionByCampaign.get(key) ?? 0;
      positionByCampaign.set(key, pos + 1);
      const eff = resolveEffectiveScheduling(schedCfg, r.campaignId ? overridesByCampaign.get(r.campaignId) : null);
      const state = approvedOverflowState(r, {
        sentTodayGlobal,
        globalDailyLimit: schedCfg.globalDailyLimit,
        sentTodayCampaign: r.campaignId ? sentByCampaign.get(r.campaignId) : undefined,
        campaignDailyLimit: r.campaignId ? eff.campaignDailyLimit : undefined,
        queuePosition: pos,
        windowStart: eff.windowStart,
        windowEnd: eff.windowEnd,
      });
      if (state?.due === "tomorrow") tomorrow++; else today++;
      if (state) overflowById.set(r.id, { label: state.label, scheduledLabel: state.scheduledLabel });
      // Per-card countdown slot: queue position + spacing/hourly/daily
      // caps from the next window opening — labelled estimated on card.
      const remainingToday = Math.min(
        schedCfg.globalDailyLimit - sentTodayGlobal,
        r.campaignId ? eff.campaignDailyLimit - (sentByCampaign.get(r.campaignId) ?? 0) : Number.POSITIVE_INFINITY,
      );
      const slot = estimateQueueSlot({
        position: pos,
        spacingMinutes: eff.spacingMinutes,
        hourlyLimit: Math.min(schedCfg.hourlyLimit || Number.POSITIVE_INFINITY, eff.campaignHourlyLimit || Number.POSITIVE_INFINITY) === Number.POSITIVE_INFINITY ? 0 : Math.min(schedCfg.hourlyLimit || Number.POSITIVE_INFINITY, eff.campaignHourlyLimit || Number.POSITIVE_INFINITY),
        remainingToday,
        windowOpenAt: nextScheduleOpen(eff, new Date()),
      });
      slotById.set(r.id, { at: slot.at.toISOString(), estimated: true });
    }
    readySplit = { today, tomorrow };
    goal = dailyGoal(sentTodayGlobal, schedCfg.globalDailyLimit);
    const heroEff = resolveEffectiveScheduling(schedCfg, selectedCampaign?.schedulingOverrides ?? null);
    const nowDate = new Date();
    if (!isWithinSendSchedule(heroEff, nowDate)) {
      heroCountdown = { target: nextScheduleOpen(heroEff, nowDate).toISOString(), label: "تفتح نافذة الإرسال خلال" };
    } else if (goal.done && tomorrow > 0) {
      const tomorrowOpen = nextScheduleOpen(heroEff, new Date(nowDate.getTime() + 86400000));
      heroCountdown = { target: tomorrowOpen.toISOString(), label: "اكتمل هدف اليوم، والفائض بيطلع خلال" };
    }
  }

  return (
    <div>
      <PageHeader icon={<Mail className="size-5" />} title="الرسائل" />

      {!providerReady ? (
        <p role="alert" className="mb-4 rounded-[18px] border border-amber-500/40 bg-gradient-to-l from-amber-500/[0.12] to-transparent px-4 py-3 shadow-xs text-sm leading-relaxed text-amber-900 dark:text-amber-200">
          الإرسال معطل: مزود البريد ما انضبط للحين. جهّز المسودات واعتمدها، والإرسال يشتغل بعد ضبطه من الإعدادات.
        </p>
      ) : null}

      {view === "campaigns" ? (
        <div className="mb-4 flex">
          <Link scroll={false} href="/messages" className="inline-flex min-h-11 items-center gap-1.5 rounded-[16px] border border-border bg-card px-4 text-sm font-bold text-muted-foreground shadow-xs transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
            <FileEdit className="size-4" />رجوع للطابور
          </Link>
        </div>
      ) : null}

      {view === "campaigns" ? (
        groups.length ? (
          <div className="space-y-3">
            {groups.map((g) => (
              <div key={g.campaignId ?? "none"} className="flex flex-col gap-4 rounded-[22px] border border-border bg-card p-5 shadow-sm transition-colors hover:border-primary/30 lg:flex-row lg:items-center">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Megaphone className="size-5 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
                      <span className="text-sm font-semibold truncate">{g.name}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{g.total} رسالة · {g.sent} مُرسلة</div>
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-3 gap-2 text-center lg:max-w-md">
                  <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3">
                    <div className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1"><MailOpen className="size-3" />{g.opened}</div>
                    <div className="text-xs text-muted-foreground">فُتحت</div>
                  </div>
                  <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3">
                    <div className="text-sm font-extrabold tabular-nums text-primary flex items-center justify-center gap-1"><MousePointerClick className="size-3" />{g.clicked}</div>
                    <div className="text-xs text-muted-foreground">نُقر</div>
                  </div>
                  <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3">
                    <div className="text-sm font-extrabold tabular-nums text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1"><FileEdit className="size-3" />{g.drafts}</div>
                    <div className="text-xs text-muted-foreground">مسودات</div>
                  </div>
                </div>
                {g.campaignId ? (
                  <div className="flex items-center gap-2 mt-auto">
                    <Link href={`/messages?campaignId=${g.campaignId}`} className="flex-1">
                      <Button size="sm" variant="outline" className="w-full"><Layers className="size-4" />تفاصيل الرسائل</Button>
                    </Link>
                    <Link href={`/campaigns/${g.campaignId}`}>
                      <Button size="sm" variant="ghost" className="text-muted-foreground"><ArrowRight className="size-4" /></Button>
                    </Link>
                  </div>
                ) : (
                  <Link href="/messages?campaignId=__none__" className="mt-auto">
                    <Button size="sm" variant="outline" className="w-full"><Layers className="size-4" />تفاصيل</Button>
                  </Link>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState icon={<Megaphone className="size-6" />} title="لا مراسلات بعد" description="ما فيه رسائل للحين." />
        )
      ) : (
      <>
      <QueueFilters campaigns={campaignOptions} campaignId={campaignId} q={q} tab={tab} filter={sentFilter} isDefaultCampaign={isDefaultCampaign} />
      {/* Four tabs only (owner 2026-12-31): بتطلع لحالها / تحتاج قرارك /
          ما انكتبت للحين / طلعت. Every message is in exactly one tab;
          ما وصلت is a filter inside طلعت, not a tab. Count circles show
          each tab's messages under the current campaign/search filters,
          from the one tab-count definition; zero shows muted. */}
      <p className="sr-only">كل رسالة تلقاها في قسم واحد بس، فلا تجمع أعداد الأقسام.</p>
      <nav aria-label="أقسام الرسائل" className="mb-4 flex gap-2 overflow-x-auto pb-1">
        {MESSAGE_TABS.map((t) => {
          const params = new URLSearchParams();
          if (campaignId) params.set("campaignId", campaignId);
          if (q) params.set("q", q);
          params.set("tab", t.key);
          const on = tab === t.key;
          return (
            <Link scroll={false}
              key={t.key}
              href={`/messages?${params.toString()}`}
              aria-current={on ? "page" : undefined}
              title={t.hint}
              className={`inline-flex min-h-12 shrink-0 items-center gap-2.5 rounded-[16px] border px-4 text-sm font-bold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${on ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
            >
              <span className="leading-tight">{t.label}</span>
              <span aria-label={`${tabCounts[t.key] ?? 0} رسالة`} className={`inline-flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full px-1.5 text-[13px] font-extrabold tabular-nums ${(tabCounts[t.key] ?? 0) === 0 ? (on ? "bg-white/20 text-white/70" : "bg-muted text-muted-foreground/70") : on ? "bg-white text-[#046077]" : "bg-[#046077] text-white"}`}>{tabCounts[t.key] ?? 0}</span>
            </Link>
          );
        })}
      </nav>
      {tab === "sent" ? (
        <nav aria-label="تصفية الرسائل اللي طلعت" className="mb-4 flex flex-wrap gap-1.5">
          {SENT_FILTERS.map((f) => {
            const params = new URLSearchParams();
            if (campaignId) params.set("campaignId", campaignId);
            if (q) params.set("q", q);
            params.set("tab", "sent");
            if (f.key !== "all") params.set("filter", f.key);
            const on = sentFilter === f.key;
            return (
              <Link scroll={false} key={f.key} href={`/messages?${params.toString()}`} aria-current={on ? "page" : undefined}
                className={`inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] font-bold shadow-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 ${on ? "border-transparent bg-gradient-to-l from-[#046077] to-[#0b3556] text-white" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}>
                {f.label}
                <span className="tabular-nums text-xs font-extrabold">{sentFilterCounts[f.key] ?? 0}</span>
              </Link>
            );
          })}
        </nav>
      ) : null}
      {tab === "outgoing" && (tabCounts.outgoing ?? 0) > 0 ? (
        <p className="mb-3 rounded-[16px] border border-border bg-gradient-to-l from-[#046077]/[0.07] to-transparent px-4 py-2.5 text-[13px] font-bold text-muted-foreground">
          <span className="tabular-nums text-foreground">{Math.max(0, (tabCounts.outgoing ?? 0) - (laneCounts.scheduled_later ?? 0) - (readySplit?.tomorrow ?? 0))}</span> بتطلع اليوم
          {((laneCounts.scheduled_later ?? 0) + (readySplit?.tomorrow ?? 0)) > 0 ? <> · <span className="tabular-nums text-amber-800 dark:text-amber-300">{(laneCounts.scheduled_later ?? 0) + (readySplit?.tomorrow ?? 0)}</span> لاحقاً بموعدها، مجدولة لحالها والأقدم أولاً</> : null}
          {" "}· ما عليك شيء
        </p>
      ) : null}
      {frozenPendingCount > 0 ? (
        <p className="mb-3 rounded-[16px] border border-amber-500/40 bg-amber-500/[0.08] px-4 py-2.5 text-[13px] font-bold text-amber-900 dark:text-amber-200">
          فيه <span className="tabular-nums">{frozenPendingCount}</span> رسالة معلّقة لحملات موقوفة، ما تظهر في التبويبات ولا بتطلع إلا إذا استأنفت حملتها. عشان كذا التبويبات صفر.
        </p>
      ) : null}
      {tab === "outgoing" && (tabCounts.outgoing ?? 0) > 0 && (heroCountdown || goal) ? (
        <div className="mb-4 flex flex-col gap-4 rounded-[22px] bg-gradient-to-l from-[#046077] via-[#075a72] to-[#0b3556] p-5 text-white shadow-md sm:flex-row sm:items-center sm:justify-between">
          {heroCountdown ? <div className="rounded-[18px] bg-white/95 px-4 py-3 shadow-xs"><CountdownTimer target={heroCountdown.target} label={heroCountdown.label} size="lg" /></div> : (
            <p className="text-sm font-bold text-white/90">نافذة الإرسال مفتوحة، والرسائل تطلع لحالها بالتباعد والحدود.</p>
          )}
          {goal ? (
            <div className="min-w-52 flex-1 sm:max-w-xs" role="status" aria-label={`هدف اليوم ${goal.goal}: طلع ${goal.sent} وباقي ${goal.remaining}`}>
              <div className="flex items-center justify-between text-[13px] font-bold">
                <span>هدف اليوم {goal.goal}</span>
                <span className="tabular-nums text-white/80">طلع {goal.sent} · باقي {goal.remaining}</span>
              </div>
              <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/20" aria-hidden>
                <div className="h-full rounded-full bg-gradient-to-l from-[#7fe3d4] to-white motion-safe:transition-[width] motion-safe:duration-700" style={{ width: `${goal.pct}%` }} />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
      {tab === "unwritten" && (tabCounts.unwritten ?? 0) > 0 ? (
        <div className="mb-4 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.07] to-transparent p-5 shadow-sm">
          <p className="mb-2 text-[13px] font-bold text-muted-foreground">قوالب متابعة، النظام يولد محتواها لكل عميل محتمل قبل موعدها بـ12 ساعة، وبعدها تنتقل للاعتماد أو الإرسال. ما عليك شيء.</p>
          {earliestGeneration ? (
            <CountdownTimer target={earliestGeneration.generationAt.toISOString()} label="سيتم توليد المحتوى خلال" kind="generation" size="lg" />
          ) : null}
        </div>
      ) : null}
      {((tab === "decision" || tab === "outgoing") && campaignId && bulkApproveCount) || (tab === "outgoing" && campaignId && campaignId !== NO_CAMPAIGN && campaignId !== ALL_CAMPAIGNS && laneCounts.ready) ? (
        <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
          {(tab === "decision" || tab === "outgoing") && campaignId && bulkApproveCount ? (
            <BulkApprove campaignId={campaignId} count={bulkApproveCount} scopeLabel={campaignId === ALL_CAMPAIGNS ? "كل الحملات (عدا الموقوفة وبحث بس، بدون رسائل)" : `حملة «${activeCampaignName || "—"}»`} />
          ) : null}
          {tab === "outgoing" && campaignId && campaignId !== NO_CAMPAIGN && campaignId !== ALL_CAMPAIGNS && laneCounts.ready ? <BulkSend campaignId={campaignId} count={laneCounts.ready} /> : null}
        </div>
      ) : null}
      <div className="space-y-5">
        {outbound.length ? (
          <div className="space-y-3">
            {outbound.map((e) => {
              const assets = effectiveEmailAssets(e);
              const media = assets.media;
              const attachments = assets.attachments;
              const hasAnalysis = e.languageReason || e.companyAnalysis || e.formatRationale || e.targetingAdvice;
              const ctx = mergeContextFromEmail(e, { brand: signature.brand, sender: signature.team });
              const subject = applyMergeTags(e.subject, ctx);
              const frozen = !!e.campaign && ((e.campaign as any).sendingPaused || (e.campaign as any).status !== "Active")
                && ["Draft", "Approved"].includes(e.status);
              const laneOf = classifyQueueLane(e);
              const editable = !frozen && ["Draft", "Approved"].includes(e.status) && laneOf !== "scheduled_later";
              const companyName = e.company ? e.company.nameAr || e.company.nameEn : e.toEmail;
              const pos = positionById.get(e.id)!;
              // One state sentence, only when the state is exceptional —
              // the lane tab already names the normal state, so no badge
              // repeats it (owner 2026-12-29: no competing badges).
              const stateSentence = frozen
                ? { text: "واقفة لأن الحملة موقوفة، وما لها موعد إرسال لين تشغّل الحملة", cls: "text-muted-foreground" }
                : laneOf === "scheduled_later"
                  ? { text: e.sendHoldReason === "deferred_by_owner"
                      ? `مؤجلة بقرارك لين ${e.holdUntil ? formatDateTime(e.holdUntil) : "موعدها"} · بعدها ترجع «تحتاج قرارك» · ما بتطلع لحالها`
                      : `ختامية مجدولة${e.holdUntil ? ` ${formatDateTime(e.holdUntil)}` : ""} · بتطلع لحالها إذا العميل ما رد · ما عليك شيء`, cls: "text-amber-800 dark:text-amber-300" }
                  : isHeld(e) && ["Draft", "Approved"].includes(e.status)
                    ? { text: `تحتاج قرارك: ${holdReasonAr(e.sendHoldReason)}${e.holdUntil && new Date(e.holdUntil) > new Date() ? ` · لين ${formatDateTime(e.holdUntil)}` : ""} · حررها أو اعتمدها أو ارفضها من «المزيد»`, cls: "text-destructive" }
                    : !e.contentGenerated && ["Draft", "Approved"].includes(e.status)
                      ? { text: "قالب متابعة، النظام يعيد كتابتها لكل عميل محتمل قبل موعدها · ما عليك شيء", cls: "text-amber-800 dark:text-amber-300" }
                      : ["Failed", "Bounced", "Complained"].includes(e.status)
                        ? { text: e.status === "Bounced" ? "ما وصلت: ارتدت، والعنوان انمنع من المراسلة الجاية" : e.status === "Complained" ? "ما وصلت: العميل اشتكى، والعنوان انمنع من المراسلة الجاية" : "ما وصلت: فشل الإرسال قبل ما تطلع", cls: "text-destructive" }
                        : overflowById.has(e.id)
                        ? { text: `${overflowById.get(e.id)!.label} · ${overflowById.get(e.id)!.scheduledLabel} — معتمدة وتبقى معتمدة، تطلع لحالها بلا اعتماد جديد`, cls: "text-amber-800 dark:text-amber-300" }
                        : laneOf === "awaiting" && !draftNeedsOwnerApproval(e.campaign?.mode)
                          ? { text: "جاهزة للاعتماد الآلي، بتطلع لحالها ضمن حد اليوم · ما تحتاج اعتمادك", cls: "text-muted-foreground" }
                          : null;
              // One labeled date on the card face: the date that matters
              // for this state. The full labeled set lives in «التفاصيل».
              // When the state sentence already carries the date, no second
              // date competes with it.
              const sentenceHasDate = laneOf === "scheduled_later"
                || (isHeld(e) && !!e.holdUntil && new Date(e.holdUntil) > new Date());
              const primaryDate = sentenceHasDate
                ? null
                : messageDateRows(e).find((r) => r.primary) ?? messageDateRows(e)[0] ?? null;
              const showMenu = editable || (!frozen && canReleaseHold(e) && laneOf !== "scheduled_later");
              return (
                <div key={e.id} className="group relative animate-in rounded-[22px] border border-border bg-card p-4 shadow-sm transition-colors focus-within:ring-2 focus-within:ring-primary/40 hover:border-primary/30 sm:p-5">
                  {e.opportunityId ? (
                    <Link href={`/opportunities/${e.opportunityId}`} aria-label={`فتح الفرصة: ${subject}`} className="absolute inset-0 z-0 rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary/50" />
                  ) : null}
                  <div className="flex items-start gap-3">
                    {e.companyId ? (
                      <Link href={`/targeting/${e.companyId}`} aria-label={`ملف العميل المحتمل: ${companyName}`} className="relative z-10 flex size-11 shrink-0 items-center justify-center text-xl font-extrabold text-[#046077] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">
                        {(companyName || "؟").replace(/[^\p{L}\p{N}]/u, "").charAt(0) || "؟"}
                      </Link>
                    ) : (
                      <span aria-hidden className="flex size-11 shrink-0 items-center justify-center text-xl font-extrabold text-[#046077]">
                        {(companyName || "؟").replace(/[^\p{L}\p{N}]/u, "").charAt(0) || "؟"}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        {e.companyId ? (
                          <Link href={`/targeting/${e.companyId}`} className="relative z-10 min-w-0 truncate text-[15px] font-extrabold hover:text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40">{companyName}</Link>
                        ) : (
                          <span className="min-w-0 truncate text-[15px] font-extrabold">{companyName}</span>
                        )}
                        {/* Single badge, only where it adds information the
                            tab does not already state: frozen campaigns,
                            and sent/failed delivery outcomes. */}
                        {frozen ? (
                          <span className="shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground">واقفة — الحملة موقوفة</span>
                        ) : tab === "sent" ? (
                          <span className="flex shrink-0 flex-wrap justify-end gap-1.5">
                            {isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus }) ? <ReplyStoppedSticker /> : null}
                            <EmailStatusBadge status={e.status} />
                          </span>
                        ) : null}
                      </div>
                      <p className="pointer-events-none mt-0.5 truncate text-sm font-semibold text-foreground/90">{subject}</p>
                      <p className="pointer-events-none mt-1 flex min-w-0 flex-wrap items-center gap-x-1.5 text-[13px] text-muted-foreground">
                        <span dir="ltr" className="max-w-full truncate">{e.toEmail}</span>
                        <span aria-hidden>·</span>
                        <span>{e.language === "en" ? "إنجليزي" : "عربي"}</span>
                        {pos.total > 1 ? (<><span aria-hidden>·</span><span>الخطوة {pos.position} من {pos.total}</span></>) : null}
                        {(!campaignId || campaignId === ALL_CAMPAIGNS || campaignId === ACTIVE_CAMPAIGNS) && e.campaign?.name ? (<><span aria-hidden>·</span><span className="truncate">{e.campaign.name}</span></>) : null}
                      </p>
                      <p className="pointer-events-none mt-1 line-clamp-1 text-[13px] leading-relaxed text-muted-foreground">{bodySnippet(applyMergeTags(e.body, ctx)) || "لا محتوى بعد"}</p>
                    </div>
                  </div>

                  {stateSentence ? (
                    <p className={`pointer-events-none relative mt-3 w-full whitespace-normal break-words rounded-[14px] bg-muted/50 px-3.5 py-2.5 text-[13px] font-bold leading-relaxed ${stateSentence.cls}`}>{stateSentence.text}</p>
                  ) : null}
                  {tab === "unwritten" && generationById.has(e.id) ? (
                    <div className="pointer-events-none relative mt-2 space-y-1.5">
                      <CountdownTimer target={generationById.get(e.id)!.generationAt.toISOString()} label="سيتم توليد المحتوى خلال" kind="generation" size="sm" />
                      <p className="text-[13px] text-muted-foreground">
                        موعد التوليد: <time dateTime={generationById.get(e.id)!.generationAt.toISOString()} className="font-semibold text-foreground/80" dir="ltr">{formatDateTime(generationById.get(e.id)!.generationAt)}</time>
                        {" · "}موعد الخطوة: <time dateTime={generationById.get(e.id)!.dueAt.toISOString()} className="font-semibold text-foreground/80" dir="ltr">{formatDateTime(generationById.get(e.id)!.dueAt)}</time>
                      </p>
                    </div>
                  ) : null}
                  {tab === "outgoing" && (laneOf === "scheduled_later" && e.holdUntil ? (
                    <div className="pointer-events-none relative mt-2"><CountdownTimer target={new Date(e.holdUntil).toISOString()} size="sm" /></div>
                  ) : slotById.has(e.id) ? (
                    <div className="pointer-events-none relative mt-2"><CountdownTimer target={slotById.get(e.id)!.at} size="sm" estimated={slotById.get(e.id)!.estimated} /></div>
                  ) : null)}

                  <div className="relative z-10 mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
                    {primaryDate ? (
                      <span className="me-auto text-[13px] text-muted-foreground">
                        {primaryDate.label}:{" "}
                        <time dateTime={primaryDate.at.toISOString()} title={formatDateTime(primaryDate.at)} className="font-semibold text-foreground/80">{primaryDate.relative}</time>
                      </span>
                    ) : (
                      <span className="me-auto" />
                    )}
                    <div className="relative z-10 flex min-w-0 flex-wrap items-center gap-2">
                      {!frozen && (e.status === "Draft" || e.status === "Failed") ? (
                        <MessageActions id={e.id} status={e.status} contentGenerated={e.contentGenerated} held={classifyQueueLane(e) === "held"} scheduledLater={classifyQueueLane(e) === "scheduled_later"} />
                      ) : null}
                      <MessagePreview variant="outline" subject={subject} html={renderEmailHtml(applyMergeTags(e.body, ctx), media, { language: e.language, signature, unsubscribeUrl: unsubscribeUrl(e.toEmail) })} toEmail={e.toEmail} fromEmail={e.fromEmail} language={e.language} attachments={attachments} />
                      {editable ? (
                        <DraftEditor
                          mode="edit"
                          trigger={<Button variant="outline" className="min-h-11 px-4 text-sm"><Pencil className="size-4" />تعديل</Button>}
                          email={{ id: e.id, subject: e.subject, body: e.body, language: e.language, media: e.media, attachments: e.attachments, campaignId: e.campaignId, inheritCampaignAssets: e.inheritCampaignAssets, languageReason: e.languageReason, companyAnalysis: e.companyAnalysis, formatRationale: e.formatRationale, targetingAdvice: e.targetingAdvice, targetingReason: e.targetingReason }}
                        />
                      ) : null}
                      {showMenu ? (
                        <MessageMoreMenu label={`إجراءات إضافية لرسالة ${companyName}`}>
                          {editable && e.status === "Approved" && !isHeld(e) ? (
                            <MessageActions id={e.id} status={e.status} contentGenerated={e.contentGenerated} held={classifyQueueLane(e) === "held"} scheduledLater={classifyQueueLane(e) === "scheduled_later"} placement="menu" />
                          ) : null}
                          {editable && !isHeld(e) ? (
                            <form action={deferDraftAction}>
                              <input type="hidden" name="id" value={e.id} />
                              <button type="submit" className={MENU_ITEM}>تأجيل 3 أيام</button>
                            </form>
                          ) : null}
                          {canReleaseHold(e) && classifyQueueLane(e) !== "scheduled_later" ? (
                            <ConfirmAction
                              action={releaseHoldAction}
                              fields={{ id: e.id }}
                              title="فك إيقاف الرسالة؟"
                              description={subject}
                              consequence="ستعود الرسالة مسودة غير معتمدة في الطابور بانتظار قرارك (اعتماد/تعديل/رفض). التحرير لا يرسل شيئاً بنفسه."
                              confirmLabel="حرّر الحجز"
                              trigger={<button type="button" className={MENU_ITEM}>تحرير الحجز</button>}
                            />
                          ) : null}
                          {editable ? (
                            <ConfirmAction
                              action={rejectDraftAction}
                              fields={{ id: e.id }}
                              title="رفض المسودة"
                              description={subject}
                              consequence="ستُحذف المسودة من الطابور نهائياً ولن تُرسل. ما تقدر ترجعها — إن كنت متردداً أجّلها بدلاً من رفضها."
                              confirmLabel="ارفض واحذف"
                              variant="destructive"
                              trigger={<button type="button" className={`${MENU_ITEM} text-destructive hover:bg-destructive/5`}>رفض</button>}
                            />
                          ) : null}
                        </MessageMoreMenu>
                      ) : null}
                    </div>
                  </div>

                  <details className="relative z-10 mt-2 border-t border-border/70">
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 [&::-webkit-details-marker]:hidden">
                      التفاصيل
                      <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
                    </summary>
                    <div className="space-y-3 pb-1 pt-1">
                      <MessageJourneyPositionStrip pos={pos} />
                      <MessageDates email={e} />
                      <EmailPipeline status={e.status} events={e.deliveryEvents} sentAt={e.sentAt} replyStopped={isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus })} />
                      {media.length ? (
                        <div className="flex flex-wrap gap-2">
                          {media.map((m, i) =>
                            m.type === "image" ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img key={i} src={m.url} alt={m.caption ?? ""} className="h-16 w-16 rounded-[14px] border border-border object-cover" />
                            ) : (
                              <a key={i} href={m.url} target="_blank" rel="noreferrer" className="flex h-16 items-center gap-1.5 rounded-[14px] border border-border px-3 text-xs hover:bg-accent">
                                ▶ {m.caption || "فيديو"}
                              </a>
                            ),
                          )}
                        </div>
                      ) : null}
                      {attachments.length ? (
                        <div className="flex flex-wrap gap-2">
                          {attachments.map((a, i) => (
                            <a key={i} href={a.url} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex min-h-11 items-center gap-1.5 rounded-[14px] border border-border px-3 text-xs hover:bg-accent">
                              <Paperclip className="size-3.5 text-primary" />{a.filename}
                            </a>
                          ))}
                        </div>
                      ) : null}
                      {hasAnalysis ? (
                        <div className="space-y-2 rounded-[16px] bg-gradient-to-l from-[#046077]/[0.06] to-transparent p-4">
                          <p className="text-xs font-bold text-primary">ليش اخترنا هالرسالة؟</p>
                          <Rationale icon={<Languages className="size-3.5" />} label="ليش هاللغة؟" value={e.languageReason} />
                          <Rationale icon={<Building2 className="size-3.5" />} label="وضع العميل المحتمل" value={e.companyAnalysis} />
                          <Rationale icon={<Type className="size-3.5" />} label="ليش هالصياغة؟" value={e.formatRationale} />
                          <Rationale icon={<Lightbulb className="size-3.5" />} label="نصايح الاستهداف" value={e.targetingAdvice} />
                        </div>
                      ) : null}
                    </div>
                  </details>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="rounded-[22px] border border-border bg-card p-2 shadow-sm">
            <EmptyState
              icon={<Mail className="size-6" />}
              title={`لا شيء في «${MESSAGE_TABS.find((t) => t.key === tab)!.label}»`}
              description={MESSAGE_TABS.find((t) => t.key === tab)!.hint}
            />
          </div>
        )}
        <Pagination
          total={outboundTotal}
          page={page}
          pageSize={QUEUE_PAGE_SIZE}
          basePath="/messages"
          params={{ view: searchParams.view, campaignId, q, tab, filter: sentFilter !== "all" ? sentFilter : undefined }}
        />
        <details className="rounded-[22px] border border-border bg-card px-5 py-1 shadow-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">
            صحة الإرسال والممنوعين من المراسلة
            <span aria-hidden className="text-muted-foreground">▾</span>
          </summary>
          <div className="pb-4">
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Sending health */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />كيف الإرسال ماشي؟ <span className="text-xs font-medium text-muted-foreground">كل الوقت</span></CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid flex-1 grid-cols-3 gap-2 text-center lg:max-w-md">
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums">{health.sent}</div><div className="text-xs text-muted-foreground">مُرسلة</div></div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{health.deliveryRate}%</div><div className="text-xs text-muted-foreground">تسليم</div></div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums text-primary">{health.openRate}%</div><div className="text-xs text-muted-foreground">فتح</div></div>
              </div>
              <div className="space-y-1.5 pt-1">
                {[
                  { label: "نسبة الارتداد", value: health.bounceRate, level: health.bounceLevel, count: health.bounced },
                  { label: "نسبة الشكاوى", value: health.complaintRate, level: health.complaintLevel, count: health.complained },
                ].map((r) => {
                  const cls = r.level === "critical" ? "text-destructive" : r.level === "warn" ? "text-amber-800 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300";
                  const dot = r.level === "critical" ? "bg-destructive" : r.level === "warn" ? "bg-amber-500" : "bg-emerald-500";
                  return (
                    <div key={r.label} className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground"><span className={`size-1.5 rounded-full ${dot}`} />{r.label}</span>
                      <span className={`font-bold tabular-nums ${cls}`}>{r.value}% <span className="text-xs font-normal text-muted-foreground">({r.count})</span></span>
                    </div>
                  );
                })}
              </div>
              {(health.bounceLevel !== "ok" || health.complaintLevel !== "ok") ? (
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">ارتفاع الارتداد أو الشكاوى يضرّ سمعة الإرسال — راجِع جودة القوائم والمحتوى.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldOff className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />الممنوعين من المراسلة <span className="text-xs font-medium text-muted-foreground">({health.suppressions})</span></CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-3 grid grid-cols-3 gap-2 text-center" aria-label="ملخص أسباب المنع">
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums">{suppressionCounts.bounced}</div><div className="text-xs text-muted-foreground">ارتدت رسائلهم</div></div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums">{suppressionCounts.complained}</div><div className="text-xs text-muted-foreground">اشتكوا</div></div>
                <div className="rounded-[16px] bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-2 py-3"><div className="text-lg font-extrabold tabular-nums">{suppressionCounts.unsubscribed}</div><div className="text-xs text-muted-foreground">ألغوا اشتراكهم</div></div>
              </div>
              {(suppressionCounts.manual + suppressionCounts.other) > 0 ? (
                <p className="mb-3 text-xs text-muted-foreground">منع يدوي أو سبب آخر: {suppressionCounts.manual + suppressionCounts.other}</p>
              ) : null}
              {suppressions.length ? (
                <ul className="space-y-1.5">
                  {suppressions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 rounded-[14px] bg-muted/40 px-3 py-1.5 text-sm">
                      <span dir="ltr" className="truncate font-medium">{s.email}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-xs font-semibold">{SUPPRESSION_REASON_AR[suppressionKind(s.reason)]}</span>
                        <ConfirmAction
                          action={removeSuppressionAction}
                          fields={{ email: s.email }}
                          title="إزالة من الممنوعين من المراسلة"
                          description={s.email}
                          consequence={`سيُسمح بمراسلة ${s.email} مجدداً في الحملات والمتابعات. لا تُزِله إلا إن كان المنع خاطئاً — فمن اشتكى أو ألغى الاشتراك يجب أن يبقى ممنوعاً.`}
                          confirmLabel="إزالة"
                          trigger={
                            <button type="button" title="إزالة من الممنوعين من المراسلة" className="inline-flex size-11 items-center justify-center rounded-lg text-muted-foreground hover:bg-background hover:text-foreground transition-colors">
                              <X className="size-3.5" />
                            </button>
                          }
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-muted-foreground leading-relaxed">
                  لا عناوين ممنوعة. تُضاف العناوين تلقائياً عند الارتداد أو الشكوى، وتُستثنى من أي إرسال.
                </p>
              )}
              <Pagination total={health.suppressions} page={clampPage(parsePage(searchParams.suppressionPage), health.suppressions, 25)} pageSize={25} basePath="/messages" params={{ view: searchParams.view, campaignId: searchParams.campaignId, q: searchParams.q, tab, filter: sentFilter !== "all" ? sentFilter : undefined, page: searchParams.page }} paramName="suppressionPage" />
            </CardContent>
          </Card>
        </div>
          </div>
        </details>
      </div>
      </>
      )}
    </div>
  );
}
