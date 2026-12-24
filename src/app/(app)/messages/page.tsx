import Link from "next/link";
import { Mail, Inbox, ShieldOff, Languages, Building2, Type, Lightbulb, MessagesSquare, Paperclip, Send, Megaphone, Layers, ArrowRight, MailOpen, MousePointerClick, FileEdit, Activity, X } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { EmailStatusBadge, deliveryEventLabel } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { EmailPipeline } from "@/components/ui/email-pipeline";
import { CompanyCardHead } from "@/components/ui/company-card-head";
import { formatDateTime, timeAgo } from "@/lib/utils";
import { getEmailProvider } from "@/lib/email/provider";
import { renderEmailHtml, effectiveEmailAssets, getSendingHealth } from "@/lib/services/emails";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import { unsubscribeUrl } from "@/lib/unsubscribe";
import { getEmailSignature } from "@/lib/services/settings";
import { getScheduledSends, getCampaignMessageGroups } from "@/lib/services/outreach-journey";
import { ScheduledSends } from "@/components/outreach/scheduled-sends";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { MessageActions } from "./message-actions";
import { MessagePreview } from "./message-preview";
import { QueueFilters } from "./queue-filters";
import { BulkSend } from "./bulk-send";
import { removeSuppressionAction, releaseHoldAction } from "@/lib/actions/emails";
import { holdReasonAr, canReleaseHold, isHeld } from "@/lib/services/campaign-gates";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Pagination, parsePage } from "@/components/ui/pagination";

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

export default async function MessagesPage({ searchParams }: { searchParams: { view?: string; campaignId?: string; q?: string; status?: string; page?: string } }) {
  const campaignId = searchParams.campaignId?.trim() || undefined;
  const q = searchParams.q?.trim() || undefined;
  const page = parsePage(searchParams.page);
  const statusFilter = searchParams.status === "pending" || searchParams.status === "sent" ? searchParams.status : undefined;
  let view: "queue" | "scheduled" | "campaigns" = "queue";
  if (!campaignId) {
    if (searchParams.view === "campaigns") view = "campaigns";
    else if (searchParams.view === "scheduled") view = "scheduled";
  }
  const where: Prisma.EmailMessageWhereInput = { direction: "Outbound" };
  if (campaignId === "__none__") where.campaignId = null;
  else if (campaignId) where.campaignId = campaignId;
  if (q) {
    where.OR = [
      { subject: { contains: q, mode: "insensitive" } },
      { toEmail: { contains: q, mode: "insensitive" } },
      { company: { is: { OR: [{ nameAr: { contains: q, mode: "insensitive" } }, { nameEn: { contains: q, mode: "insensitive" } }] } } },
    ];
  }
  if (statusFilter === "pending") where.status = { in: ["Draft", "Approved"] };
  else if (statusFilter === "sent") where.status = { in: ["Sent", "Delivered", "Opened", "Clicked"] };

  const QUEUE_PAGE_SIZE = 40;
  const [outbound, outboundTotal, inboundCount, suppressions, campaignOptions, pendingCount, pendingTotal, ungeneratedTotal, heldTotal] = await Promise.all([
    prisma.emailMessage.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: QUEUE_PAGE_SIZE,
      skip: (page - 1) * QUEUE_PAGE_SIZE,
      include: { company: true, campaign: true, opportunity: true, contact: true },
    }),
    prisma.emailMessage.count({ where }),
    prisma.emailMessage.count({ where: { direction: "Inbound" } }),
    prisma.suppression.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
    prisma.campaign.findMany({ where: { status: { not: "Archived" } }, select: { id: true, name: true }, orderBy: { createdAt: "desc" } }),
    campaignId && campaignId !== "__none__"
      ? prisma.emailMessage.count({ where: { direction: "Outbound", campaignId, status: { in: ["Draft", "Approved"] } } })
      : Promise.resolve(0),
    // One trusted queue number: ALL pending outbound, not the current page.
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] } } }),
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, contentGenerated: false } }),
    // Held decision list: closing/overdue holds awaiting an owner decision.
    prisma.emailMessage.count({ where: { direction: "Outbound", status: { in: ["Draft", "Approved"] }, sendHoldReason: { in: ["closing_held", "human_review_overdue"] } } }),
  ]);
  const [signature, scheduledSends, health] = await Promise.all([getEmailSignature(), getScheduledSends(), getSendingHealth()]);
  const groups = view === "campaigns" ? await getCampaignMessageGroups() : [];
  const activeCampaignName = campaignId === "__none__" ? "بدون حملة" : campaignId ? outbound.find((e) => e.campaignId === campaignId)?.campaign?.name : null;
  const providerReady = getEmailProvider().configured;

  return (
    <div>
      <PageHeader
        icon={<Mail className="size-5" />}
        title="طابور الإرسال والمتابعة"
        description="تُنشأ المسودّات وتُحرَّر من داخل كل فرصة. هنا تتابع الطابور: راجِع، اعتمِد، أرسِل، وتابِع التسليم والردود وقائمة المنع."
        action={<Link href="/messages/threads" className="hidden sm:inline-flex"><span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"><MessagesSquare className="size-4" />المحادثات</span></Link>}
      />

      {!providerReady ? (
        <Card className="mb-5 border-amber-500/40">
          <CardContent className="pt-5 text-sm text-amber-600 dark:text-amber-400">
            مزوّد البريد (Resend) غير مهيأ. يمكن إنشاء المسودات واعتمادها، لكن الإرسال معطّل حتى تضيف
            <code className="mx-1 font-mono">RESEND_API_KEY</code> في الإعدادات.
          </CardContent>
        </Card>
      ) : null}

      {/* View tabs */}
      <div className="mb-4 flex flex-wrap items-center gap-1 rounded-xl border border-border/70 bg-card/60 p-1 card-elev w-fit">
        {[
          { key: "scheduled", href: "/messages?view=scheduled", label: "الإرسال الآلي المجدول", icon: <Send className="size-4" />, count: scheduledSends.length, tone: "amber" },
          { key: "queue", href: "/messages", label: "طابور المراجعة والإرسال", icon: <FileEdit className="size-4" />, count: pendingTotal, tone: "primary" },
          { key: "campaigns", href: "/messages?view=campaigns", label: "حسب الحملة", icon: <Megaphone className="size-4" /> },
        ].map((t) => {
          const on = view === t.key && !campaignId;
          return (
            <Link
              key={t.key}
              href={t.href}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${on ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent"}`}
            >
              {t.icon}
              {t.label}
              {t.count ? (
                <span className={`rounded-full px-1.5 text-[10px] font-bold tabular-nums ${on ? "bg-primary/15" : t.tone === "amber" ? "bg-amber-500/15 text-amber-600 dark:text-amber-400" : "bg-muted"}`}>{t.count}</span>
              ) : null}
            </Link>
          );
        })}
      </div>

      {campaignId ? (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Megaphone className="size-4 text-primary shrink-0" />
            <span className="text-sm font-semibold truncate">مراسلات حملة: {activeCampaignName || "—"}</span>
            <span className="rounded-full bg-primary/12 text-primary px-2 py-0.5 text-[11px] font-semibold tabular-nums">{outboundTotal}</span>
          </div>
          <Link href="/messages?view=campaigns" className="inline-flex items-center gap-1 text-xs text-primary hover:underline shrink-0">
            كل الحملات <ArrowRight className="size-3.5" />
          </Link>
        </div>
      ) : null}

      {view === "campaigns" ? (
        groups.length ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {groups.map((g) => (
              <div key={g.campaignId ?? "none"} className="rounded-2xl border border-border/70 bg-card p-4 card-elev flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <Megaphone className="size-4 text-primary shrink-0" />
                      <span className="text-sm font-semibold truncate">{g.name}</span>
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">{g.total} رسالة · {g.sent} مُرسلة</div>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-lg bg-muted/40 py-1.5">
                    <div className="text-sm font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400 flex items-center justify-center gap-1"><MailOpen className="size-3" />{g.opened}</div>
                    <div className="text-[10px] text-muted-foreground">فُتحت</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 py-1.5">
                    <div className="text-sm font-extrabold tabular-nums text-primary flex items-center justify-center gap-1"><MousePointerClick className="size-3" />{g.clicked}</div>
                    <div className="text-[10px] text-muted-foreground">نُقر</div>
                  </div>
                  <div className="rounded-lg bg-muted/40 py-1.5">
                    <div className="text-sm font-extrabold tabular-nums text-amber-600 dark:text-amber-400 flex items-center justify-center gap-1"><FileEdit className="size-3" />{g.drafts}</div>
                    <div className="text-[10px] text-muted-foreground">مسودات</div>
                  </div>
                </div>
                {g.campaignId ? (
                  <div className="flex items-center gap-2 mt-auto">
                    <Link href={`/messages?campaignId=${g.campaignId}`} className="flex-1">
                      <Button size="sm" variant="outline" className="w-full"><Layers className="size-4" />تفاصيل المراسلات</Button>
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
          <EmptyState icon={<Megaphone className="size-6" />} title="لا مراسلات بعد" description="عند إرسال رسائل مرتبطة بحملات تظهر هنا مجمّعة بكرت لكل حملة." />
        )
      ) : view === "scheduled" ? (
        <Card className="border-amber-500/25">
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Send className="size-4 text-amber-500" />الإرسال الآلي المجدول</CardTitle>
          </CardHeader>
          <CardContent>
            {scheduledSends.length ? (
              <>
                <p className="mb-3 text-[12px] leading-relaxed text-muted-foreground">
                  رسائل المسار الآلي القادمة لكل فرصة — بعدّاد تنازلي، موعد الإرسال، وترقيم الرسالة (N من M). تُرسَل تلقائياً في موعدها وتتوقّف فور ردّ العميل. اضغط «الآن» للإرسال الفوري.
                </p>
                <ScheduledSends items={scheduledSends} signature={signature} showCampaign runNow />
              </>
            ) : (
              <EmptyState icon={<Send className="size-6" />} title="لا إرسال آلي مجدول" description="عندما يجدول المسار الآلي رسالة متابعة لفرصة، تظهر هنا بعدّادها التنازلي قبل إرسالها." />
            )}
          </CardContent>
        </Card>
      ) : (
      <>
      <QueueFilters campaigns={campaignOptions} campaignId={campaignId} q={q} status={searchParams.status} />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <CardTitle className="flex items-center gap-2"><FileEdit className="size-4 text-primary" />طابور المراجعة والإرسال</CardTitle>
                {campaignId && campaignId !== "__none__" && pendingCount ? <BulkSend campaignId={campaignId} count={pendingCount} /> : null}
              </div>
            </CardHeader>
            <CardContent>
              {pendingTotal ? (
                <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px]">
                  <span className="rounded-full bg-primary/10 text-primary px-2.5 py-1 font-semibold tabular-nums">بانتظار الإرسال: {pendingTotal}</span>
                  {ungeneratedTotal ? <span className="rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400 px-2.5 py-1 font-semibold tabular-nums">منها بانتظار توليد المحتوى: {ungeneratedTotal} — لا تُعتمد ولا تُرسل قبل التوليد</span> : null}
                  {pendingTotal - ungeneratedTotal > 0 ? <span className="rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 px-2.5 py-1 font-semibold tabular-nums">مولّدة تنتظر اعتمادك أو إرسالك: {pendingTotal - ungeneratedTotal}</span> : null}
                  {heldTotal ? <span className="rounded-full bg-destructive/10 text-destructive px-2.5 py-1 font-semibold tabular-nums">محجوبة تنتظر قرارك (ختامية/متأخرة): {heldTotal} — حرّر الحجز من بطاقة الرسالة</span> : null}
                </div>
              ) : null}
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
                    return (
                      <div key={e.id} className="animate-in rounded-xl border border-border/60 bg-card/40 p-3 hover:border-border transition-colors">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <CompanyCardHead
                              companyId={e.companyId}
                              name={e.company ? e.company.nameAr || e.company.nameEn : e.toEmail}
                              subtitle={subject}
                              opportunityId={e.opportunityId}
                              campaignId={e.campaignId}
                              campaignName={e.campaign?.name}
                            />
                            <div className="mt-1.5 flex items-center gap-1 text-[11px] text-muted-foreground" dir="ltr"><span className="truncate">{e.toEmail}</span><span>·</span><Timestamp value={e.createdAt} /><span>·</span><span>{e.language === "en" ? "EN" : "عربي"}</span></div>
                          </div>
                          <div className="flex flex-col items-end gap-2 shrink-0">
                            <EmailStatusBadge status={e.status} />
                            {/* Hold wins over every other badge: a held approved
                                message must never read «جاهزة للإرسال». */}
                            {isHeld(e) && ["Draft","Approved"].includes(e.status) ? (
                              <span className="rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-[11px] font-bold">محجوبة: {holdReasonAr(e.sendHoldReason)}{e.holdUntil && new Date(e.holdUntil) > new Date() ? ` · حتى ${formatDateTime(e.holdUntil)}` : ""}</span>
                            ) : !e.contentGenerated && ["Draft","Approved"].includes(e.status) ? (
                              <span className="rounded-full bg-amber-500/12 text-amber-700 dark:text-amber-400 px-2 py-0.5 text-[11px] font-bold">بانتظار توليد المحتوى</span>
                            ) : e.status === "Approved" && e.contentGenerated ? (
                              <span className="rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 px-2 py-0.5 text-[11px] font-bold">جاهزة للإرسال</span>
                            ) : null}
                            {canReleaseHold(e) ? (
                              <ConfirmAction
                                action={releaseHoldAction}
                                fields={{ id: e.id }}
                                title="تحرير حجز الرسالة"
                                description={subject}
                                consequence="ستعود الرسالة مسودة غير معتمدة في الطابور بانتظار قرارك (اعتماد/تعديل/رفض). التحرير لا يرسل شيئاً بنفسه."
                                confirmLabel="حرّر الحجز"
                                trigger={<button type="button" className="inline-flex min-h-11 items-center rounded-lg border border-destructive/30 px-3 text-xs font-semibold text-destructive hover:bg-destructive/5">تحرير الحجز</button>}
                              />
                            ) : null}
                            <div className="flex items-center gap-1.5">
                              <MessagePreview subject={subject} html={renderEmailHtml(applyMergeTags(e.body, ctx), media, { language: e.language, signature, unsubscribeUrl: unsubscribeUrl(e.toEmail) })} toEmail={e.toEmail} fromEmail={e.fromEmail} language={e.language} attachments={attachments} />
                              <MessageActions id={e.id} status={e.status} />
                            </div>
                          </div>
                        </div>

                        <div className="mt-2.5"><EmailPipeline status={e.status} events={e.deliveryEvents} sentAt={e.sentAt} /></div>

                        {media.length ? (
                          <div className="flex flex-wrap gap-2 mt-2">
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
                          <div className="flex flex-wrap gap-2 mt-2">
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
                              <span key={i} className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground" title={ev.at ? formatDateTime(ev.at) : ""}>
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                {deliveryEventLabel[ev.type] ?? ev.type}
                                {ev.at ? <span className="opacity-70">· {timeAgo(ev.at)}</span> : null}
                              </span>
                            ))}
                          </div>
                        ) : null}

                        {hasAnalysis ? (
                          <details className="mt-2 rounded-lg bg-muted/40 p-3">
                            <summary className="text-xs font-medium cursor-pointer text-primary">تحليل Claude ونصائح الاستهداف</summary>
                            <div className="space-y-2 mt-2.5">
                              <Rationale icon={<Languages className="size-3.5" />} label="سبب اختيار اللغة" value={e.languageReason} />
                              <Rationale icon={<Building2 className="size-3.5" />} label="تحليل وضع الشركة" value={e.companyAnalysis} />
                              <Rationale icon={<Type className="size-3.5" />} label="سبب اختيار الصيغة" value={e.formatRationale} />
                              <Rationale icon={<Lightbulb className="size-3.5" />} label="نصائح الاستهداف" value={e.targetingAdvice} />
                            </div>
                          </details>
                        ) : (
                          <p className="text-[11px] text-muted-foreground mt-1.5">لا تحليل مرفق — عدّل الرسالة لإضافة سبب اللغة وتحليل الشركة ونصائح الاستهداف.</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <EmptyState
                  icon={<Mail className="size-6" />}
                  title="لا توجد رسائل صادرة"
                  description="يعدّ Claude المسودات المخصصة بعد تأهيل الفرص. تظهر هنا للمراجعة والاعتماد."
                />
              )}
              <Pagination
                total={outboundTotal}
                page={page}
                pageSize={QUEUE_PAGE_SIZE}
                basePath="/messages"
                params={{ view: searchParams.view, campaignId, q, status: searchParams.status }}
              />
            </CardContent>
          </Card>

          {/* Replies live in the dedicated inbox — link, don't duplicate the list here. */}
          <Link href="/inbox" className="group flex items-center justify-between gap-3 rounded-2xl border border-border/70 bg-card p-4 card-elev card-hover press">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"><Inbox className="size-5" /></span>
              <div className="min-w-0">
                <div className="text-sm font-bold">الردود الواردة</div>
                <div className="text-[11px] text-muted-foreground">
                  {inboundCount ? `${inboundCount} ردّ — افتح صندوق الوارد للقراءة والردّ والتصنيف` : "تظهر ردود العملاء في صندوق الوارد فور وصولها"}
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary group-hover:underline shrink-0">
              {inboundCount ? <span className="rounded-full bg-primary/12 px-2 py-0.5 tabular-nums">{inboundCount}</span> : null}
              صندوق الوارد <ArrowRight className="size-3.5" />
            </span>
          </Link>
        </div>

        <div className="space-y-5">
          {/* Sending health */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Activity className="size-4 text-primary" />صحة الإرسال</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-3 gap-2 text-center">
                <div><div className="text-lg font-extrabold tabular-nums">{health.sent}</div><div className="text-[10px] text-muted-foreground">مُرسلة</div></div>
                <div><div className="text-lg font-extrabold tabular-nums text-emerald-600 dark:text-emerald-400">{health.deliveryRate}٪</div><div className="text-[10px] text-muted-foreground">تسليم</div></div>
                <div><div className="text-lg font-extrabold tabular-nums text-primary">{health.openRate}٪</div><div className="text-[10px] text-muted-foreground">فتح</div></div>
              </div>
              <div className="space-y-1.5 pt-1">
                {[
                  { label: "معدّل الارتداد", value: health.bounceRate, level: health.bounceLevel, count: health.bounced },
                  { label: "معدّل الشكاوى", value: health.complaintRate, level: health.complaintLevel, count: health.complained },
                ].map((r) => {
                  const cls = r.level === "critical" ? "text-destructive" : r.level === "warn" ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400";
                  const dot = r.level === "critical" ? "bg-destructive" : r.level === "warn" ? "bg-amber-500" : "bg-emerald-500";
                  return (
                    <div key={r.label} className="flex items-center justify-between gap-2 text-sm">
                      <span className="inline-flex items-center gap-1.5 text-muted-foreground"><span className={`size-1.5 rounded-full ${dot}`} />{r.label}</span>
                      <span className={`font-bold tabular-nums ${cls}`}>{r.value}٪ <span className="text-[11px] font-normal text-muted-foreground">({r.count})</span></span>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between gap-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground"><ShieldOff className="size-3.5" />قائمة المنع</span>
                  <span className="font-bold tabular-nums">{health.suppressions}</span>
                </div>
              </div>
              {(health.bounceLevel !== "ok" || health.complaintLevel !== "ok") ? (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 leading-relaxed">ارتفاع الارتداد أو الشكاوى يضرّ سمعة الإرسال — راجِع جودة القوائم والمحتوى.</p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldOff className="size-4 text-primary" />قائمة المنع</CardTitle>
            </CardHeader>
            <CardContent>
              {suppressions.length ? (
                <ul className="space-y-1.5">
                  {suppressions.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-2 rounded-lg bg-muted/40 px-2.5 py-1.5 text-sm">
                      <span dir="ltr" className="truncate font-medium">{s.email}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="rounded-full bg-destructive/10 text-destructive px-2 py-0.5 text-[10px] font-semibold">{s.reason || "يدوي"}</span>
                        <ConfirmAction
                          action={removeSuppressionAction}
                          fields={{ email: s.email }}
                          title="إزالة من قائمة المنع"
                          description={s.email}
                          consequence={`سيُسمح بمراسلة ${s.email} مجدداً في الحملات والمتابعات. لا تُزِله إلا إن كان المنع خاطئاً — فمن اشتكى أو ألغى الاشتراك يجب أن يبقى ممنوعاً.`}
                          confirmLabel="إزالة"
                          trigger={
                            <button type="button" title="إزالة من قائمة المنع" className="inline-flex size-5 items-center justify-center rounded-md text-muted-foreground hover:bg-background hover:text-foreground transition-colors">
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
            </CardContent>
          </Card>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
