import Link from "next/link";
import { isHumanReplyEmail } from "@/lib/reply-classify";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Building2,
  Target,
  Mail,
  ListChecks,
  Activity as ActivityIcon,
  Sparkles,
  CheckCircle2,
  FileText,
  StickyNote,
  RefreshCw,
  Phone,
  MessageCircle,
  Megaphone,
  Send,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible-card";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { OpportunityStatusBadge, TaskStatusBadge, EmailStatusBadge, outreachState, priorityLabel } from "@/lib/labels";
import { opportunityDisplayName, companyContextLine } from "@/lib/opportunity-display";
import { Button } from "@/components/ui/button";
import { formatDate, formatDateTime, timeAgo, formatMoney } from "@/lib/utils";
import { getOpportunity } from "@/lib/services/opportunities";
import { getBriefingBounds, roundForDate } from "@/lib/services/briefings";
import { OpportunityContext } from "@/components/opportunity-context";
import { OpportunityReplies } from "./replies";
import { listCampaigns } from "@/lib/services/campaigns";
import { getSettings, getEmailSignature } from "@/lib/services/settings";
import { EditOpportunity, DeleteOpportunity, AddTask, AddNote, LogWhatsappContact, FollowupActions, QuickStatus, RecordDeal, RecordLoss } from "./opportunity-actions";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { unparkOpportunityAction } from "@/lib/actions/opportunities";
import { WhatsAppButton } from "@/components/whatsapp-button";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { MessageActions } from "@/app/(app)/messages/message-actions";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";
import { Timeline } from "@/components/ui/timeline";
import { TabsLite } from "@/components/ui/tabs-lite";
import { EmailJourneyPanel } from "@/components/outreach/email-journey-panel";
import { WhatsAppPanel } from "@/components/outreach/whatsapp-panel";
import { WhatsAppFromEmail } from "@/components/outreach/whatsapp-from-email";
import { buildWhatsappVariants } from "@/lib/services/whatsapp";
import { OutreachControl, type OutreachStop } from "@/components/outreach/outreach-control";
import { getScheduledSends } from "@/lib/services/outreach-journey";
import { opportunityJourneyNextStep } from "@/lib/journey-next-step";
import { NextStepCard } from "@/components/outreach/next-step-card";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import { isReplyStopped } from "@/lib/reply-stopped";

export const dynamic = "force-dynamic";

const activityIcon: Record<string, React.ReactNode> = {
  created: <Sparkles className="size-3.5" />,
  status_change: <RefreshCw className="size-3.5" />,
  note: <StickyNote className="size-3.5" />,
  email: <Mail className="size-3.5" />,
  task: <ListChecks className="size-3.5" />,
  update: <RefreshCw className="size-3.5" />,
};

function Detail({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="py-2">
      <div className="text-xs text-muted-foreground mb-0.5">{label}</div>
      <div className="text-sm leading-relaxed whitespace-pre-wrap">{value}</div>
    </div>
  );
}

export default async function OpportunityDetail({ params }: { params: { id: string } }) {
  const [o, campaigns, settings, signature, briefingBounds] = await Promise.all([
    getOpportunity(params.id),
    listCampaigns(),
    getSettings(),
    getEmailSignature(),
    getBriefingBounds(),
  ]);
  if (!o) notFound();
  const scheduledSends = await getScheduledSends({ opportunityId: o.id }).catch(() => []);
  // Journey clarity: one next step + when it is due + its trigger/block
  // condition, from the actual emails and scheduled journey actions.
  const journeyStep = opportunityJourneyNextStep({
    status: o.status, nextAction: o.nextAction, followupAt: o.followupAt,
    outreachStoppedAt: (o.company as any)?.outreachStoppedAt ?? (o as any).outreachStoppedAt,
    outreachStoppedReason: (o.company as any)?.outreachStoppedReason ?? (o as any).outreachStoppedReason,
    emails: o.emails as any,
    campaignFrozen: !!o.campaign && ((o.campaign as any).sendingPaused || (o.campaign as any).status !== "Active"),
    scheduled: scheduledSends,
  });

  const evidence = Array.isArray(o.evidence) ? (o.evidence as any[]) : [];
  const addedRound = roundForDate(o.createdAt, briefingBounds);
  const discoverySource =
    (o.company as any)?.discoverySource ||
    (Array.isArray((o.company as any)?.dataSources) ? (o.company as any).dataSources[0]?.label : null) ||
    null;

  // Build a richer merged timeline: activities + correspondence + per-email
  // engagement milestones (delivered / opened / clicked / bounced / complained),
  // each at its own event time, so the history shows real engagement moments.
  const engagementLabel: Record<string, string> = {
    delivered: "وصلت الرسالة",
    opened: "فُتحت الرسالة",
    clicked: "نُقر على رابط في الرسالة",
    bounced: "ارتدّت الرسالة",
    complained: "بلاغ إزعاج على الرسالة",
  };
  const emailEvents = o.emails.flatMap((e) => {
    const evs = Array.isArray(e.deliveryEvents) ? (e.deliveryEvents as any[]) : [];
    return evs
      .filter((ev) => ev && ev.at && engagementLabel[ev.type])
      .map((ev) => ({ at: ev.at as string, type: ev.type as string, summary: `${engagementLabel[ev.type]} — ${e.subject}`, source: null as string | null }));
  });
  const timeline = [
    ...o.activities.map((a) => ({ at: a.createdAt, type: a.type, summary: a.summary, source: a.source as string | null })),
    ...o.emails.map((e) => ({
      // Sent/received date, never the draft creation date (2027-01-01).
      at: e.direction === "Inbound" ? ((e as any).receivedAt ?? e.createdAt) : ((e as any).sentAt ?? e.createdAt),
      type: e.direction === "Inbound" ? "inbound" : "email",
      summary: `${e.direction === "Inbound" ? "رسالة واردة" : "رسالة صادرة"}: ${e.subject}`,
      source: null as string | null,
    })),
    ...emailEvents,
  ].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())
    // Dedupe: the inbound email and its «ردّ وارد» activity are one event.
    .filter((item, i, arr) => !(
      item.summary.startsWith("ردّ وارد") &&
      arr.some((x, j) => j !== i && x.type === "inbound" && Math.abs(new Date(x.at).getTime() - new Date(item.at).getTime()) < 120000)
    ));

  return (
    <div className="animate-in">
      <Link href="/opportunities" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />
        عودة إلى الفرص
      </Link>

      <PageHeader
        icon={<Target className="size-5" />}
        title={opportunityDisplayName(o as any)}
        description={o.company ? `فرصة عند ${companyContextLine(o.company as any)}` : undefined}
        action={
          <div className="flex items-center gap-1">
            <EditOpportunity opp={o} campaigns={campaigns.map((c) => ({ id: c.id, name: c.name }))} />
            <DeleteOpportunity id={o.id} />
          </div>
        }
      />

      {/* Stage + the few facts that belong to the opportunity itself */}
      <div className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm">
        <OpportunityStatusBadge status={o.status} />
        {isReplyStopped({ status: o.status, journeyStatus: (o as any).journeyStatus, hasInboundReply: o.emails.some((e) => isHumanReplyEmail(e as any)) }) ? <ReplyStoppedSticker /> : null}
        <span className="text-muted-foreground">أولوية {priorityLabel[o.priority] ?? o.priority}</span>
        {o.estimatedValue ? <span className="money font-semibold">{formatMoney(o.estimatedValue, o.currency)}</span> : null}
        <span className="text-muted-foreground tabular-nums">تأهيل {o.qualificationScore}% · ثقة {o.confidence}%</span>
        {o.campaign ? (
          <Link href={`/campaigns/${o.campaignId}`} className="inline-flex min-h-11 items-center gap-1 font-medium text-muted-foreground hover:text-primary hover:underline">
            <Megaphone className="size-4" />{o.campaign.name}
          </Link>
        ) : null}
      </div>

      {/* Why this opportunity exists — added when / round / source / rationale */}
      <OpportunityContext
        createdAt={o.createdAt}
        round={addedRound}
        source={discoverySource}
        targetingReason={o.targetingReason}
        evidenceCount={evidence.length}
      />

      {/* One situation, plain words: الوضع الحين / وش تسوي / متى */}
      <NextStepCard step={journeyStep}>
        {journeyStep.kind === "awaiting-approval" ? (
          <Button asChild size="sm" className="min-h-11">
            <Link href={`/messages${o.campaignId ? `?campaignId=${o.campaignId}` : ""}`}>افتح الرسائل واعتمدها</Link>
          </Button>
        ) : null}
        {journeyStep.kind === "replied" ? (
          <Button asChild size="sm" className="min-h-11">
            <Link href="/inbox">افتح ردود العملاء</Link>
          </Button>
        ) : null}
      </NextStepCard>

      {/* Company: separate section, secondary to the opportunity */}
      {o.company ? (
        <div className="mb-6 flex flex-wrap items-center gap-3 rounded-[22px] border border-border bg-card bg-gradient-to-l from-[#046077]/[0.07] to-transparent px-4 py-3 shadow-sm">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[10px] text-[#046077]"><Building2 className="size-5" /></span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{o.company.nameAr || o.company.nameEn}</div>
            <div className="truncate text-[13px] text-muted-foreground">
              {[o.company.sector, o.company.city].filter(Boolean).join(" · ") || "بيانات العميل المحتمل وطرق التواصل معه"}
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href={`/targeting/${o.companyId}`}>صفحة العميل المحتمل</Link>
          </Button>
        </div>
      ) : null}

      {/* Quick status changer + record deal + outreach stop/resume */}
      <div className="flex items-center gap-2 flex-wrap mb-6">
        <span className="text-xs font-semibold text-muted-foreground">الحالة:</span>
        <QuickStatus opportunityId={o.id} current={o.status} />
        {o.status !== "Won" && o.status !== "Lost" ? <RecordDeal opportunityId={o.id} defaultProduct={o.product} /> : null}
        {o.status !== "Won" && o.status !== "Lost" ? <RecordLoss opportunityId={o.id} /> : null}
        {o.status === "OnHold" ? (
          <form action={unparkOpportunityAction} className="inline-flex items-center gap-2">
            <input type="hidden" name="id" value={o.id} />
            <span className="text-xs font-semibold text-amber-800 dark:text-amber-300">واقفة، ومتابعتها موقفة</span>
            <Button type="submit" size="sm" variant="outline" className="min-h-11">إلغاء التعليق والعودة للمتابعة</Button>
          </form>
        ) : null}
        <span className="ms-auto">
          {(() => {
            const stop: OutreachStop = (o.company as any)?.outreachStoppedAt
              ? { reason: (o.company as any).outreachStoppedReason, at: (o.company as any).outreachStoppedAt, by: (o.company as any).outreachStoppedBy, scope: "company" }
              : (o as any).outreachStoppedAt
                ? { reason: (o as any).outreachStoppedReason, at: (o as any).outreachStoppedAt, by: (o as any).outreachStoppedBy, scope: "opportunity" }
                : null;
            return <OutreachControl opportunityId={o.id} stop={stop} replyStopped={isReplyStopped({ status: o.status, journeyStatus: (o as any).journeyStatus, hasInboundReply: o.emails.some((e) => isHumanReplyEmail(e as any)) })} />;
          })()}
        </span>
      </div>

      {/* Won-deal summary */}
      {(o as any).dealValue != null || o.status === "Won" ? (
        (() => {
          const v = (o as any).dealValue as number | null;
          const ct = (o as any).dealContractType as string | null;
          const ctLabel = ct === "monthly" ? "اشتراك شهري" : ct === "yearly" ? "اشتراك سنوي" : ct === "one_time" ? "مرة واحدة" : null;
          const sar = v != null ? (v / 100).toLocaleString("en") : null;
          const yearly = v != null && ct === "monthly" ? ((v * 12) / 100).toLocaleString("en") : null;
          return (
            <div className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[22px] border border-emerald-500/30 bg-emerald-500/[0.06] px-5 py-4">
              <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 dark:text-emerald-400"><CheckCircle2 className="size-4" />صفقة رابحة</span>
              {sar ? <span className="text-sm">القيمة: <span className="font-extrabold tabular-nums">{sar}</span> ر.س{ctLabel ? ` · ${ctLabel}` : ""}</span> : null}
              {yearly ? <span className="text-xs text-muted-foreground">القيمة السنوية ≈ {yearly} ر.س</span> : null}
              {(o as any).dealProduct ? <span className="text-xs text-muted-foreground">{(o as any).dealProduct}</span> : null}
              {(o as any).dealClosedAt ? <span className="text-xs text-muted-foreground">أُغلقت {formatDate((o as any).dealClosedAt)}</span> : null}
              <span className="ms-auto"><RecordDeal opportunityId={o.id} defaultProduct={(o as any).dealProduct || o.product} /></span>
            </div>
          );
        })()
      ) : null}

      {/* Quick stats: one divided strip */}
      <div className="mb-6 grid grid-cols-3 gap-px overflow-hidden rounded-[22px] border border-border bg-border shadow-sm">
        {(() => {
          const out = o.emails.filter((e) => e.direction === "Outbound").length;
          const opened = o.emails.filter((e) => ["Opened", "Clicked"].includes(e.status)).length;
          const t = outreachTiming(o.emails);
          return [
            { label: "مراسلات صادرة", value: out },
            { label: "فُتحت", value: opened },
            { label: "منذ آخر تواصل", value: t.daysSince != null ? `${t.daysSince} يوم` : "—" },
          ].map((x) => (
            <div key={x.label} className="bg-card bg-gradient-to-b from-[#046077]/[0.06] to-transparent px-4 py-3.5">
              <div className="num text-xl font-extrabold tabular-nums text-[#046077]">{x.value}</div>
              <div className="mt-0.5 text-[13px] text-muted-foreground">{x.label}</div>
            </div>
          ));
        })()}
      </div>

      {(() => {
        const st = outreachState(o.company, o.emails);
        const toEmail =
          o.company?.email || o.company?.salesEmail || o.company?.procurementEmail || o.company?.adminEmail || "";
        const phone = o.company?.whatsapp || o.company?.mobile || o.company?.phone || "";
        const waNumber = o.company?.whatsapp || o.company?.mobile || o.company?.phone || "";
        const companyName = o.company?.nameAr || o.company?.nameEn || "";
        const waText = `مرحباً${companyName ? ` ${companyName}` : ""}، معكم ${signature.team || signature.brand || "فريقنا"}.${o.product ? ` نوفّر ${o.product}.` : ""} هل يناسبكم التعرّف على التفاصيل؟`;
        if (st === "draft" || st === "contacted") {
          const timing = outreachTiming(o.emails);
          const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
          const recChip = rec
            ? rec.tone === "cold"
              ? "bg-destructive/15 text-destructive"
              : rec.tone === "due"
                ? "grad-bg text-white"
                : "bg-amber-500/15 text-amber-800 dark:text-amber-300"
            : "";
          return (
            <div className="mb-6 rounded-[16px] border border-border bg-muted/30 px-4 py-3 space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <div className="text-sm flex items-center gap-2 flex-wrap">
                  <Mail className="size-4 text-primary shrink-0" />
                  {st === "draft"
                    ? "لهذه الفرصة مسودّة بريد — راجِعها واعتمِدها وأرسِلها من الرسائل."
                    : "تواصلنا مع هالعميل المحتمل."}
                  {timing.awaitingReply ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2 py-0.5 text-xs">
                      بانتظار الرد منذ {timing.daysSince} يوم
                    </span>
                  ) : null}
                  {rec ? <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${recChip}`}>{rec.label}</span> : null}
                </div>
                <Link href="/messages" className="inline-flex min-h-11 shrink-0 items-center text-sm font-bold text-primary hover:underline">فتح الرسائل</Link>
              </div>
              {rec ? <FollowupActions opportunityId={o.id} /> : null}
            </div>
          );
        }
        if (st === "ready") {
          return (
            <div className="mb-6 flex items-center justify-between gap-3 rounded-[16px] border border-amber-500/30 bg-amber-500/5 px-4 py-3">
              <div className="text-sm flex items-center gap-2 min-w-0">
                <Mail className="size-4 text-amber-800 dark:text-amber-300 shrink-0" />
                <span className="truncate">بريد مؤكّد (<span dir="ltr">{toEmail}</span>) ولا مسودّة بعد.</span>
              </div>
              <DraftEditor
                mode="create"
                initial={{ toEmail, companyId: o.companyId, opportunityId: o.id, campaignId: o.campaignId ?? undefined }}
                trigger={<Button size="sm"><Mail className="size-4" />أنشئ مسودّة</Button>}
              />
            </div>
          );
        }
        return (
          <div className="mb-6 flex items-center justify-between gap-3 flex-wrap rounded-[16px] border border-border bg-muted/30 px-4 py-3 text-sm">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-0.5">
                <Phone className="size-4 text-muted-foreground shrink-0" />
                لا يوجد بريد مؤكّد — القناة المتاحة: {phone ? <span dir="ltr">{phone}</span> : "—"}
              </div>
              <div className="text-xs text-muted-foreground">راسِل عبر واتساب مباشرةً من جهازك، أو خلي الذكاء الاصطناعي يتحقق من بريد رسمي.</div>
            </div>
            {waNumber ? (
              <div className="flex items-center gap-2 shrink-0">
                <WhatsAppButton number={waNumber} text={waText} />
                <LogWhatsappContact opportunityId={o.id} />
              </div>
            ) : null}
          </div>
        );
      })()}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <OpportunityReplies emails={o.emails as any} companyId={o.companyId} opportunityId={o.id} />
          {(() => {
            const outEmails = o.emails.filter((m) => m.direction === "Outbound").length;
            const waNum = o.company?.whatsapp || o.company?.mobile || o.company?.phone || "";
            const waDraft = buildWhatsappVariants({ emails: o.emails, company: o.company, need: o.need, product: o.product, signature });
            const waLog = o.activities
              .filter((a) => /واتساب|whatsapp/i.test(a.summary))
              .map((a) => ({ id: a.id, type: a.type, summary: a.summary, createdAt: a.createdAt, source: a.source as string | null }));
            return (
              <Card className="rounded-[22px] shadow-sm">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Send className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />الرسائل والرحلة</CardTitle>
                </CardHeader>
                <CardContent>
                  <TabsLite
                    tabs={[
                      {
                        key: "email",
                        label: "الإيميل",
                        icon: <Mail className="size-4" />,
                        content: <EmailJourneyPanel opportunityId={o.id} signature={signature} />,
                      },
                      {
                        key: "wa",
                        label: "الواتساب",
                        icon: <MessageCircle className="size-4" />,
                        content: (
                          <div className="space-y-4">
                            <WhatsAppFromEmail
                              number={waNum || undefined}
                              variants={waDraft.variants}
                              media={waDraft.media}
                              sourceSubject={waDraft.sourceSubject}
                            />
                            <WhatsAppPanel
                              waNumber={waNum || undefined}
                              log={waLog}
                              actionsSlot={<LogWhatsappContact opportunityId={o.id} />}
                            />
                          </div>
                        ),
                      },
                    ]}
                  />
                </CardContent>
              </Card>
            );
          })()}
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle>التفاصيل</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <Detail label="الاحتياج كامل" value={o.need} />
              <Detail label="المنتج/الخدمة المناسبة" value={o.product} />
              <Detail label="سبب الاستهداف" value={o.targetingReason} />
              <Detail label="استراتيجية التواصل" value={o.outreachStrategy} />
              <Detail label="سبب الكسب / الخسارة" value={o.outcomeReason} />
              <Detail label="ملاحظات" value={o.notes} />
            </CardContent>
          </Card>

          {evidence.length ? (
            <CollapsibleCard title="وش يثبت احتياجهم" icon={<FileText className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />}>
              <ul className="space-y-2">
                {evidence.map((ev, i) => (
                  <li key={i} className="text-sm">
                    <span>{ev.text}</span>
                    {ev.url ? <a href={ev.url} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline mr-2 break-all">{ev.url}</a> : null}
                    {ev.date ? <span className="text-xs text-muted-foreground"> · {ev.date}</span> : null}
                  </li>
                ))}
              </ul>
            </CollapsibleCard>
          ) : null}

          <CollapsibleCard title="المهام" icon={<ListChecks className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />}>
            <div className="space-y-3">
              <AddTask opportunityId={o.id} />
              {o.tasks.length ? (
                <div className="divide-y divide-border">
                  {o.tasks.map((t) => (
                    <div key={t.id} className="py-2.5 flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm">{t.instructions}</div>
                        <div className="text-xs text-muted-foreground" title={new Date(t.createdAt).toISOString()}>{timeAgo(t.createdAt)}</div>
                      </div>
                      <TaskStatusBadge status={t.status} />
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">ما فيه مهام للحين.</p>
              )}
            </div>
          </CollapsibleCard>

          <CollapsibleCard title="سجل الرسائل" icon={<Mail className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />}>
            {o.emails.length ? (
              <div className="divide-y divide-border">
                {o.emails.map((e) => (
                  <div key={e.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm truncate">{e.subject}</div>
                      <div className="text-xs text-muted-foreground" dir="ltr">
                        {e.direction === "Inbound" ? "← " : "→ "}{e.toEmail} · {formatDateTime(e.createdAt)}
                      </div>
                    </div>
                    <EmailStatusBadge status={e.status} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">ما فيه رسائل على هذي الفرصة للحين.</p>
            )}
          </CollapsibleCard>
        </div>

        {/* Timeline */}
        <div className="space-y-5">
          <CollapsibleCard title="سجل اللي صار" icon={<ActivityIcon className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />} defaultOpen>
            <div className="space-y-4">
              <AddNote opportunityId={o.id} />
              <Timeline
                items={timeline.map((ev, i) => ({ id: String(i), type: ev.type, summary: ev.summary, createdAt: ev.at }))}
                empty="ما صار شيء للحين. تغييرات الحالة والملاحظات والرسائل تظهر هنا."
              />
            </div>
          </CollapsibleCard>

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle>معلومات</CardTitle></CardHeader>
            <CardContent className="text-sm space-y-1.5">
              <div className="flex justify-between"><span className="text-muted-foreground">أُنشئت</span><span title={new Date(o.createdAt).toISOString()}>{formatDateTime(o.createdAt)}</span></div>
              <div className="flex justify-between"><span className="text-muted-foreground">آخر تحديث</span><span title={new Date(o.updatedAt).toISOString()}>{timeAgo(o.updatedAt)}</span></div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
