import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail, Inbox, ShieldOff, Languages, Building2, Type, Lightbulb, MessagesSquare, Paperclip, Send, Megaphone, Layers, ArrowRight, MailOpen, MousePointerClick, FileEdit, Activity, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EmailStatusBadge, deliveryEventLabel } from "@/lib/labels";
import { MessageDates } from "@/components/ui/message-dates";
import { MessageJourneyPositionStrip } from "@/components/ui/message-journey-position";
import { journeyPositionFor } from "@/lib/message-journey-position";
import { parseJourney } from "@/lib/services/journey";
import { EmailPipeline } from "@/components/ui/email-pipeline";
import { CompanyCardHead } from "@/components/ui/company-card-head";
import { formatDateTime } from "@/lib/utils";
import { getEmailProvider } from "@/lib/email/provider";
import { renderEmailHtml, effectiveEmailAssets, getSendingHealth } from "@/lib/services/emails";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import { unsubscribeUrl } from "@/lib/unsubscribe";
import { getEmailSignature } from "@/lib/services/settings";
import { getCampaignMessageGroups } from "@/lib/services/outreach-journey";
import { countUnifiedQueue } from "@/lib/services/unified-queue";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { MessageActions } from "./message-actions";
import { OutreachTabs } from "@/components/outreach/outreach-tabs";
import { MessagePreview } from "./message-preview";
import { QueueFilters } from "./queue-filters";
import { BulkSend } from "./bulk-send";
import { BulkApprove } from "./bulk-approve";
import { ALL_CAMPAIGNS, ACTIVE_CAMPAIGNS, NO_CAMPAIGN, resolveQueueCampaignFilter } from "@/lib/queue-default";
import { removeSuppressionAction, releaseHoldAction, rejectDraftAction, deferDraftAction } from "@/lib/actions/emails";
import { DraftEditor } from "./draft-editor";
import { latestLabel } from "@/lib/metrics";
import { holdReasonAr, canReleaseHold, isHeld, classifyQueueLane, QUEUE_LANES, queueLaneWhere, type QueueLane } from "@/lib/services/campaign-gates";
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

export const dynamic = "force-dynamic";

const LANE_KEYS = QUEUE_LANES.map((l) => l.key) as string[];
type PageLane = QueueLane;

/** Lane where — single source of truth in campaign-gates.queueLaneWhere,
 *  shared with Settings live-status so counts and rows always agree. */
function laneWhere(lane: PageLane, now: Date): Prisma.EmailMessageWhereInput {
  // Frozen campaigns never sit in decision lanes promising action/auto-send
  // (audit 2026-12-27): paused/archived/draft-campaign pending mail is
  // excluded from awaiting/ready/scheduled-later/held/ungenerated and
  // surfaced via the frozen counter. Sent/failed are history, kept.
  const base = queueLaneWhere(lane, now) as Prisma.EmailMessageWhereInput;
  if (lane === "sent" || lane === "failed") return base;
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

export default async function MessagesPage({ searchParams }: { searchParams: { view?: string; campaignId?: string; q?: string; status?: string; lane?: string; page?: string; suppressionPage?: string } }) {
  const explicitCampaignId = searchParams.campaignId?.trim() || undefined;
  // Default filter (owner 2026-12-26): no ?campaignId= lands on the ACTIVE
  // contractors campaign, not «كل الحملات». «كل الحملات» is the explicit
  // __all__ choice in the picker; the campaigns overview stays unfiltered.
  const campaignOptions = await prisma.campaign.findMany({
    where: { status: { not: "Archived" } },
    select: { id: true, name: true, status: true, createdAt: true, updatedAt: true },
    orderBy: { createdAt: "desc" },
  });
  const resolvedFilter = resolveQueueCampaignFilter(explicitCampaignId, campaignOptions);
  const campaignId = searchParams.view === "campaigns" && !explicitCampaignId
    ? undefined
    : resolvedFilter.campaignId;
  const isDefaultCampaign = !!campaignId && resolvedFilter.isDefault;
  const q = searchParams.q?.trim() || undefined;
  const page = parsePage(searchParams.page);
  // Decision lane (Wave 1). Legacy ?status=pending/sent links still land
  // somewhere truthful: pending → awaiting, sent → sent.
  // Legacy ?lane=decision links land on awaiting — the only lane where the
  // owner must act now (held messages wait for their date, see lane hints).
  const lane: PageLane = LANE_KEYS.includes(searchParams.lane ?? "")
    ? (searchParams.lane as PageLane)
    : searchParams.status === "sent" ? "sent" : "awaiting";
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
  where.AND = [laneWhere(lane, new Date())]; // AND so lane OR never clobbers search OR

  const QUEUE_PAGE_SIZE = 40;
  const laneCountsPromise = Promise.all(
    QUEUE_LANES.map(async (l) => [l.key, await prisma.emailMessage.count({ where: { ...baseWhere, AND: [laneWhere(l.key, new Date())] } })] as const),
  ).then((rows) => Object.fromEntries(rows) as Record<QueueLane, number>);
  const [outbound, outboundTotal, inboundCount, suppressions, pendingTotal, laneCounts, bulkApproveCount] = await Promise.all([
    prisma.emailMessage.findMany({
      where,
      orderBy: lane === "scheduled_later" ? [{ holdUntil: "asc" }, { createdAt: "asc" }] : { createdAt: "desc" },
      take: QUEUE_PAGE_SIZE,
      skip: (page - 1) * QUEUE_PAGE_SIZE,
      include: { company: true, campaign: true, opportunity: true, contact: true },
    }),
    prisma.emailMessage.count({ where }),
    prisma.emailMessage.count({ where: { direction: "Inbound" } }),
    prisma.suppression.findMany({ orderBy: { createdAt: "desc" }, take: 25, skip: (parsePage(searchParams.suppressionPage) - 1) * 25 }),
    // One trusted queue number: ALL pending outbound, not the current page.
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] } } }),
    laneCountsPromise,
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
  const [signature, unifiedCount, health] = await Promise.all([getEmailSignature(), countUnifiedQueue(), getSendingHealth()]);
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
          select: { opportunityId: true, stepId: true },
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
    })] as const;
  }));
  const providerReady = getEmailProvider().configured;

  return (
    <div>
      <PageHeader
        icon={<Mail className="size-5" />}
        title="الرسائل"
        description="راجع كل رسالة، واعتمدها أو عدلها أو ارفضها من نفس المكان."
      />
      <OutreachTabs active="messages" />

      {!providerReady ? (
        <p role="alert" className="mb-4 rounded-[10px] border border-amber-500/40 bg-amber-500/[0.08] px-3.5 py-2.5 text-sm leading-relaxed text-amber-900 dark:text-amber-200">
          الإرسال معطّل: مزوّد البريد (Resend) ما انضبط للحين. تقدر تجهّز المسودات وتعتمدها، والإرسال يشتغل بعد إضافة
          <code className="mx-1 font-mono" dir="ltr">RESEND_API_KEY</code> في الإعدادات.
        </p>
      ) : null}

      {/* View tabs */}
      <div className="mb-4 grid w-full grid-cols-3 gap-1 rounded-[10px] border border-border bg-muted/70 p-1 sm:w-fit">
        {[
          { key: "scheduled", href: "/followups?tab=queue", label: "المتابعات", icon: <Send className="size-4" />, count: unifiedCount, tone: "amber" },
          { key: "queue", href: "/messages", label: "الطابور", icon: <FileEdit className="size-4" />, count: pendingTotal, tone: "primary" },
          { key: "campaigns", href: "/messages?view=campaigns", label: "حسب الحملة", icon: <Megaphone className="size-4" /> },
        ].map((t) => {
          const on = view === t.key && (t.key !== "campaigns" || !explicitCampaignId);
          return (
            <Link scroll={false}
              key={t.key}
              href={t.href}
              className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-center text-sm font-bold transition-colors ${on ? "bg-card text-primary shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground"}`}
            >
              {t.icon}
              {t.label}
              {t.count ? (
                <span className={`rounded-full px-1.5 text-xs font-bold tabular-nums ${on ? "bg-primary/15" : t.tone === "amber" ? "bg-amber-500/15 text-amber-800 dark:text-amber-300" : "bg-muted"}`}>{t.count}</span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {campaignId && campaignId !== ALL_CAMPAIGNS ? (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-accent/70 px-3.5 py-2">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="size-4 text-primary shrink-0" />
            <span className="text-sm font-bold truncate">حملة: {activeCampaignName || "—"}{isDefaultCampaign ? <span className="font-medium text-primary"> · الافتراضي عند فتح الطابور</span> : null}</span>
            <span className="rounded-full bg-primary/12 text-primary px-2 py-0.5 text-xs font-semibold tabular-nums">{outboundTotal}</span>
          </div>
          <span className="flex items-center gap-3 shrink-0">
            <Link href={`/messages?campaignId=${ALL_CAMPAIGNS}`} className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              كل الحملات <ArrowRight className="size-3.5" />
            </Link>
            <Link href="/messages?view=campaigns" className="inline-flex items-center gap-1 text-xs text-primary hover:underline">
              حسب الحملة
            </Link>
          </span>
        </div>
      ) : null}

      {view === "campaigns" ? (
        groups.length ? (
          <div className="space-y-3">
            {groups.map((g) => (
              <div key={g.campaignId ?? "none"} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-5 shadow-xs lg:flex-row lg:items-center">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Megaphone className="size-4 text-primary shrink-0" />
                      <span className="text-sm font-semibold truncate">{g.name}</span>
                    </div>
                    <div className="text-xs text-muted-foreground mt-0.5">{g.total} رسالة · {g.sent} مُرسلة</div>
                  </div>
                </div>
                <div className="grid flex-1 grid-cols-3 gap-px overflow-hidden rounded-[10px] border border-border bg-border text-center lg:max-w-md">
                  <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5">
                    <div className="text-sm font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300 flex items-center justify-center gap-1"><MailOpen className="size-3" />{g.opened}</div>
                    <div className="text-xs text-muted-foreground">فُتحت</div>
                  </div>
                  <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5">
                    <div className="text-sm font-extrabold tabular-nums text-primary flex items-center justify-center gap-1"><MousePointerClick className="size-3" />{g.clicked}</div>
                    <div className="text-xs text-muted-foreground">نُقر</div>
                  </div>
                  <div className="bg-[hsl(var(--surface-2))] px-2 py-2.5">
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
      <QueueFilters campaigns={campaignOptions} campaignId={campaignId} q={q} lane={lane} isDefaultCampaign={isDefaultCampaign} />
      <details className="mb-4 rounded-[10px] border border-border bg-card px-3.5 py-1">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">وش يصير للرسالة؟<span aria-hidden className="text-muted-foreground">▾</span></summary>
        <p className="pb-3 text-sm leading-relaxed text-muted-foreground">
          1) تنتظر اعتمادك. 2) إذا اعتمدتها تطلع لحالها في وقت الإرسال. 3) طلعت.
          كل رسالة تلقاها في قسم واحد بس، فلا تجمع أعداد الأقسام. «مجدولة لاحقاً» نوعين: رسالة أخيرة تنتظر موعدها وبتطلع لحالها إذا العميل ما رد،
          ورسالة أنت أجلتها وبترجع تنتظر اعتمادك. وسبب كل رسالة واقفة أو ناقصها محتوى أو ما وصلت مكتوب في بطاقتها.
        </p>
      </details>
      {/* Mutually exclusive lanes — one lane per message, no overlap. Side
          lanes (held/ungenerated/failed) hide at zero: no tab for a scenario
          that does not currently exist (owner 2026-12-26). */}
      <nav aria-label="أقسام الرسائل حسب حالتها" className="mb-4 grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {QUEUE_LANES.filter((l) => ["awaiting", "ready", "sent", "scheduled_later"].includes(l.key) || lane === l.key || (laneCounts[l.key] ?? 0) > 0).map((l) => {
          const params = new URLSearchParams();
          if (campaignId) params.set("campaignId", campaignId);
          if (q) params.set("q", q);
          params.set("lane", l.key);
          const on = lane === l.key;
          return (
            <Link scroll={false}
              key={l.key}
              href={`/messages?${params.toString()}`}
              aria-current={on ? "page" : undefined}
              title={l.hint}
              className={`inline-flex min-h-11 min-w-0 items-center justify-between gap-2 rounded-[10px] border px-3 text-sm font-bold transition-colors sm:justify-start sm:px-3.5 ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
            >
              <span className="min-w-0 leading-tight">{l.label}</span>
              <span className={`num shrink-0 rounded-full px-2 py-0.5 text-xs font-bold ${on ? "bg-white/20" : "bg-muted"}`}>{laneCounts[l.key] ?? 0}</span>
            </Link>
          );
        })}
      </nav>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <CardTitle className="flex items-center gap-2"><FileEdit className="size-4 text-primary" />{QUEUE_LANES.find((l) => l.key === lane)?.label} <span className="text-xs font-medium text-muted-foreground">{QUEUE_LANES.find((l) => l.key === lane)?.hint}</span></CardTitle>
                <span className="flex flex-wrap items-start gap-2">
                  {lane === "awaiting" && campaignId && bulkApproveCount ? (
                    <BulkApprove campaignId={campaignId} count={bulkApproveCount} scopeLabel={campaignId === ALL_CAMPAIGNS ? "كل الحملات (عدا الموقوفة وبحث بس، بدون رسائل)" : `حملة «${activeCampaignName || "—"}»`} />
                  ) : null}
                  {/* Bulk-send preview lives in the ready lane only (owner
                      2026-12-27): in «يحتاج اعتمادك» it previewed 70 pending
                      with 0 eligible (43 unapproved + 27 held closings) — a
                      useless popup. Awaiting's door is BulkApprove above;
                      once approved, messages land here ready to dispatch. */}
                  {lane === "ready" && campaignId && campaignId !== NO_CAMPAIGN && campaignId !== ALL_CAMPAIGNS && laneCounts.ready ? <BulkSend campaignId={campaignId} count={laneCounts.ready} /> : null}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {outbound.length ? (
                <div className="space-y-2">
                  {outbound.map((e) => {
                    const assets = effectiveEmailAssets(e);
                    const media = assets.media;
                    const attachments = assets.attachments;
                    const events = Array.isArray(e.deliveryEvents) ? (e.deliveryEvents as any[]) : [];
                    const hasAnalysis = e.languageReason || e.companyAnalysis || e.formatRationale || e.targetingAdvice;
                    const ctx = mergeContextFromEmail(e, { brand: signature.brand, sender: signature.team });
                    const subject = applyMergeTags(e.subject, ctx);
                    const frozen = !!e.campaign && ((e.campaign as any).sendingPaused || (e.campaign as any).status !== "Active")
                      && ["Draft", "Approved"].includes(e.status);
                    return (
                      <div key={e.id} className="group relative animate-in min-h-11 rounded-xl border border-border bg-card p-4 focus-within:ring-2 focus-within:ring-primary/40 transition-colors hover:border-primary/30">
                        {e.opportunityId ? (
                          <Link href={`/opportunities/${e.opportunityId}`} aria-label={`فتح الفرصة: ${subject}`} className="absolute inset-0 z-0 rounded-xl focus-visible:outline-none" />
                        ) : null}
                        <div className="flex flex-col gap-3 xl:flex-row xl:items-start xl:justify-between">
                          <div className="relative min-w-0 flex-1">
                            <div className="relative z-10"><CompanyCardHead
                              companyId={e.companyId}
                              name={e.company ? e.company.nameAr || e.company.nameEn : e.toEmail}
                              subtitle={subject}
                              opportunityId={e.opportunityId}
                              campaignId={e.campaignId}
                              campaignName={e.campaign?.name}
                            /></div>
                            <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5 text-xs text-muted-foreground"><span dir="ltr" className="truncate">{e.toEmail}</span><span aria-hidden>·</span><span>{e.language === "en" ? "إنجليزي" : "عربي"}</span></div>
                            <p className="pointer-events-none mt-1.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{bodySnippet(applyMergeTags(e.body, ctx)) || "لا محتوى بعد"}</p>
                            {e.opportunityId ? <span className="pointer-events-none mt-1.5 flex items-center gap-1 text-xs font-semibold text-primary">فتح الفرصة<ArrowRight className="size-3.5 -scale-x-100" /></span> : null}
                          </div>
                          <div className="relative z-10 flex min-w-0 flex-col items-stretch gap-2 xl:w-[340px] xl:shrink-0 xl:items-end">
                            <EmailStatusBadge status={e.status} />
                            {/* Hold wins over every other badge: a held approved
                                message must never read «جاهزة للإرسال». */}
                            {frozen ? (
                              <span className="w-full whitespace-normal break-words rounded-lg px-3 py-2 text-start text-[13px] font-bold leading-relaxed bg-muted text-muted-foreground">واقفة لأن الحملة موقوفة، وما لها موعد إرسال لين تشغّل الحملة</span>
                            ) : classifyQueueLane(e) === "scheduled_later" ? (
                              <span className="w-full whitespace-normal break-words rounded-lg px-3 py-2 text-start text-[13px] font-bold leading-relaxed bg-amber-500/12 text-amber-800 dark:text-amber-300">{e.sendHoldReason === "deferred_by_owner"
                                ? `مؤجلة بقرارك حتى ${e.holdUntil ? formatDateTime(e.holdUntil) : "موعدها"} · بعدها تعود لتاب يحتاج اعتمادك · لن ترسل وحدها`
                                : `رسالة أخيرة تنتظر موعدها${e.holdUntil ? ` · تستحق ${formatDateTime(e.holdUntil)}` : " · تستحق بعد 7 أيام من إرسال المتابعة"} · بتطلع لحالها إذا العميل ما رد · ما عليك شيء الحين`}</span>
                            ) : isHeld(e) && ["Draft","Approved"].includes(e.status) ? (
                              <span className="w-full whitespace-normal break-words rounded-lg px-3 py-2 text-start text-[13px] font-bold leading-relaxed bg-destructive/10 text-destructive">واقفة: {holdReasonAr(e.sendHoldReason)}{e.holdUntil && new Date(e.holdUntil) > new Date() ? ` · حتى ${formatDateTime(e.holdUntil)}` : ""}</span>
                            ) : !e.contentGenerated && ["Draft","Approved"].includes(e.status) ? (
                              <span className="w-full whitespace-normal break-words rounded-lg px-3 py-2 text-start text-[13px] font-bold leading-relaxed bg-amber-500/12 text-amber-700 dark:text-amber-400">بانتظار توليد المحتوى</span>
                            ) : e.status === "Approved" && e.contentGenerated ? (
                              <span className="w-full whitespace-normal break-words rounded-lg px-3 py-2 text-start text-[13px] font-bold leading-relaxed bg-emerald-500/12 text-emerald-700 dark:text-emerald-400">جاهزة للإرسال</span>
                            ) : null}
                            {!frozen && canReleaseHold(e) && classifyQueueLane(e) !== "scheduled_later" ? (
                              <ConfirmAction
                                action={releaseHoldAction}
                                fields={{ id: e.id }}
                                title="فك إيقاف الرسالة؟"
                                description={subject}
                                consequence="ستعود الرسالة مسودة غير معتمدة في الطابور بانتظار قرارك (اعتماد/تعديل/رفض). التحرير لا يرسل شيئاً بنفسه."
                                confirmLabel="حرّر الحجز"
                                trigger={<button type="button" className="inline-flex min-h-11 items-center rounded-[10px] border border-destructive/30 px-3 text-[13px] font-bold text-destructive hover:bg-destructive/5">تحرير الحجز</button>}
                              />
                            ) : null}
                            <div className="flex flex-wrap items-center justify-start gap-1.5 xl:justify-end">
                              <MessagePreview subject={subject} html={renderEmailHtml(applyMergeTags(e.body, ctx), media, { language: e.language, signature, unsubscribeUrl: unsubscribeUrl(e.toEmail) })} toEmail={e.toEmail} fromEmail={e.fromEmail} language={e.language} attachments={attachments} />
                              {!frozen && ["Draft", "Approved"].includes(e.status) && classifyQueueLane(e) !== "scheduled_later" ? (
                                <>
                                  <DraftEditor mode="edit" email={{ id: e.id, subject: e.subject, body: e.body, language: e.language, media: e.media, attachments: e.attachments, campaignId: e.campaignId, inheritCampaignAssets: e.inheritCampaignAssets, languageReason: e.languageReason, companyAnalysis: e.companyAnalysis, formatRationale: e.formatRationale, targetingAdvice: e.targetingAdvice, targetingReason: e.targetingReason }} />
                                  {!isHeld(e) ? (
                                    <form action={deferDraftAction}>
                                      <input type="hidden" name="id" value={e.id} />
                                      <button type="submit" className="inline-flex min-h-11 items-center rounded-[10px] border border-input bg-card px-3 text-[13px] font-bold text-muted-foreground hover:bg-accent hover:text-foreground">تأجيل 3 أيام</button>
                                    </form>
                                  ) : null}
                                  <ConfirmAction
                                    action={rejectDraftAction}
                                    fields={{ id: e.id }}
                                    title="رفض المسودة"
                                    description={subject}
                                    consequence="ستُحذف المسودة من الطابور نهائياً ولن تُرسل. ما تقدر ترجعها — إن كنت متردداً أجّلها بدلاً من رفضها."
                                    confirmLabel="ارفض واحذف"
                                    variant="destructive"
                                    trigger={<button type="button" className="inline-flex min-h-11 items-center rounded-[10px] border border-destructive/30 px-3 text-[13px] font-bold text-destructive hover:bg-destructive/5">رفض</button>}
                                  />
                                </>
                              ) : null}
                              {frozen ? null : <MessageActions id={e.id} status={e.status} contentGenerated={e.contentGenerated} held={classifyQueueLane(e) === "held"} scheduledLater={classifyQueueLane(e) === "scheduled_later"} holdReason={e.sendHoldReason} />}
                            </div>
                          </div>
                        </div>

                        <div className="pointer-events-none relative mt-3 space-y-2"><MessageJourneyPositionStrip pos={positionById.get(e.id)!} /><MessageDates email={e} /></div>
                        <div className="pointer-events-none relative mt-2.5"><EmailPipeline status={e.status} events={e.deliveryEvents} sentAt={e.sentAt} /></div>

                        {media.length ? (
                          <div className="relative z-10 flex flex-wrap gap-2 mt-2">
                            {media.map((m, i) =>
                              m.type === "image" ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img key={i} src={m.url} alt={m.caption ?? ""} className="h-16 w-16 object-cover rounded-md border border-border" />
                              ) : (
                                <a key={i} href={m.url} target="_blank" rel="noreferrer" className="h-16 px-3 flex items-center gap-1.5 rounded-md border border-border text-xs hover:bg-accent">
                                  ▶ {m.caption || "فيديو"}
                                </a>
                              ),
                            )}
                          </div>
                        ) : null}

                        {attachments.length ? (
                          <div className="relative z-10 flex flex-wrap gap-2 mt-2">
                            {attachments.map((a, i) => (
                              <a key={i} href={a.url} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex items-center gap-1.5 rounded-md border border-border px-2.5 py-1.5 text-xs hover:bg-accent">
                                <Paperclip className="size-3.5 text-primary" />{a.filename}
                              </a>
                            ))}
                          </div>
                        ) : null}

                        {events.length ? (
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {events.map((ev, i) => (
                              <span key={i} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground" title={ev.at ? formatDateTime(ev.at) : ""}>
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                {deliveryEventLabel[ev.type] ?? ev.type}
                                {ev.at ? <span className="opacity-70 tabular-nums">· {formatDateTime(ev.at)}</span> : null}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        {hasAnalysis ? (
                          <details className="relative z-10 mt-2 rounded-lg bg-muted/40 p-3">
                            <summary className="text-xs font-medium cursor-pointer text-primary">ليش اخترنا هالرسالة؟</summary>
                            <div className="space-y-2 mt-2.5">
                              <Rationale icon={<Languages className="size-3.5" />} label="ليش هاللغة؟" value={e.languageReason} />
                              <Rationale icon={<Building2 className="size-3.5" />} label="وضع الشركة" value={e.companyAnalysis} />
                              <Rationale icon={<Type className="size-3.5" />} label="ليش هالصياغة؟" value={e.formatRationale} />
                              <Rationale icon={<Lightbulb className="size-3.5" />} label="نصايح الاستهداف" value={e.targetingAdvice} />
                            </div>
                          </details>
                        ) : (
                          <p className="text-xs text-muted-foreground mt-1.5">لا تحليل مرفق — عدّل الرسالة لإضافة سبب اللغة وتحليل الشركة ونصايح الاستهداف.</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={<Mail className="size-6" />}
                  title={`لا شيء في «${QUEUE_LANES.find((l) => l.key === lane)?.label}»`}
                  description={lane === "awaiting" ? "المسودات المخصصة تظهر هنا بعد تأهيل الفرص، للمراجعة والاعتماد." : "هذا القسم فارغ الحين — جرّب قسماً ثاني أو امسح البحث وفلتر الحملة."}
                />
              )}
              <Pagination
                total={outboundTotal}
                page={page}
                pageSize={QUEUE_PAGE_SIZE}
                basePath="/messages"
                params={{ view: searchParams.view, campaignId, q, lane }}
              />
            </CardContent>
          </Card>

          {/* Replies live in the dedicated inbox — link, don't duplicate the list here. */}
          <Link href="/inbox" className="group flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-4 shadow-xs card-hover press">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-700 dark:text-emerald-300"><Inbox className="size-5" /></span>
              <div className="min-w-0">
                <div className="text-sm font-bold">الردود الواردة</div>
                <div className="text-xs text-muted-foreground">
                  {inboundCount ? `${inboundCount} رد ينتظرك — افتحها واقرأ ورد وصنّف` : "إذا رد عميل، بيظهر رده هنا على طول"}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline shrink-0">
              {inboundCount ? <span className="rounded-full bg-primary/12 px-2 py-0.5 tabular-nums">{inboundCount}</span> : null}
              ردود العملاء <ArrowRight className="size-3.5" />
            </span>
          </Link>
        </div>

        <div className="space-y-5">
          {/* Sending health */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />كيف الإرسال ماشي؟ <span className="text-xs font-medium text-muted-foreground">كل الوقت</span></CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid flex-1 grid-cols-3 gap-px overflow-hidden rounded-[10px] border border-border bg-border text-center lg:max-w-md">
                <div><div className="text-lg font-extrabold tabular-nums">{health.sent}</div><div className="text-xs text-muted-foreground">مُرسلة</div></div>
                <div><div className="text-lg font-extrabold tabular-nums text-emerald-700 dark:text-emerald-300">{health.deliveryRate}%</div><div className="text-xs text-muted-foreground">تسليم</div></div>
                <div><div className="text-lg font-extrabold tabular-nums text-primary">{health.openRate}%</div><div className="text-xs text-muted-foreground">فتح</div></div>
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
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground"><ShieldOff className="size-3.5" />الممنوعين من المراسلة</span>
                  <span className="font-bold tabular-nums">{health.suppressions}</span>
                </div>
              </div>
              {(health.bounceLevel !== "ok" || health.complaintLevel !== "ok") ? (
                <p className="text-xs text-amber-800 dark:text-amber-300 leading-relaxed">ارتفاع الارتداد أو الشكاوى يضرّ سمعة الإرسال — راجِع جودة القوائم والمحتوى.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldOff className="size-4 text-primary" />الممنوعين من المراسلة <span className="text-xs font-medium text-muted-foreground">({health.suppressions})</span></CardTitle>
            </CardHeader>
            <CardContent>
              {suppressions.length ? (
                <ul className="space-y-1.5">
                  {suppressions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-sm">
                      <span dir="ltr" className="truncate font-medium">{s.email}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-xs font-semibold">{s.reason || "يدوي"}</span>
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
              <Pagination total={health.suppressions} page={clampPage(parsePage(searchParams.suppressionPage), health.suppressions, 25)} pageSize={25} basePath="/messages" params={{ view: searchParams.view, campaignId: searchParams.campaignId, q: searchParams.q, status: searchParams.status, lane: searchParams.lane, page: searchParams.page }} paramName="suppressionPage" />
            </CardContent>
          </Card>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
