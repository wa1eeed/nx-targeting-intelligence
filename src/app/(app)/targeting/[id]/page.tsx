import Link from "next/link";
import { isHumanReplyEmail } from "@/lib/reply-classify";
import { displayNextAction, isReplyStopped } from "@/lib/reply-stopped";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  Globe,
  Mail,
  Phone,
  Smartphone,
  MessageCircle,
  MapPin,
  Users,
  Target,
  Sparkles,
  Link2,
  Building2,
  FileText,
  Linkedin,
  Twitter,
  Instagram,
  Facebook,
  Youtube,
  Ghost,
  ClipboardList,
  ExternalLink,
  Activity as ActivityIcon,
  RefreshCw,
  StickyNote,
  CheckCircle2,
  Archive,
  ArchiveRestore,
  Megaphone,
  Pencil,
  Trash2,
  Reply,
  Info,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CollapsibleCard } from "@/components/ui/collapsible-card";
import { TabsLite } from "@/components/ui/tabs-lite";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompletenessBar } from "@/components/ui/completeness-bar";
import { FitBadge, EmailStatusBadge } from "@/lib/labels";
import { OpportunityCard } from "@/app/(app)/opportunities/opportunity-card";
import { formatDate, formatDateTime, timeAgo } from "@/lib/utils";
import { getCompany } from "@/lib/services/companies";
import { retargetWarning } from "@/lib/services/campaign-lifecycle";
import { getEmailSignature } from "@/lib/services/settings";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";
import { applyMergeTags, type MergeContext } from "@/lib/merge-tags";
import { getScheduledSends } from "@/lib/services/outreach-journey";
import { ScheduledSends } from "@/components/outreach/scheduled-sends";
import { OutreachControl } from "@/components/outreach/outreach-control";
import { CompanySummary } from "@/components/outreach/company-summary";
import { CompanyTimeline, type TimelineItem } from "@/components/outreach/company-timeline";
import { getCompanySummary } from "@/lib/services/growth";
import { listCallLogs, CALL_OUTCOME_LABEL } from "@/lib/services/phone";
import { listChannelTasks, CHANNEL_TASK_LABEL } from "@/lib/services/channel-tasks";
import { prisma } from "@/lib/prisma";
import { AddContact } from "./add-contact";
import { AddOpportunity } from "./add-opportunity";
import { QualificationBar } from "@/components/qualification-bar";
import { WhatsAppComposer } from "@/components/whatsapp-composer";
import { DraftEditor } from "@/app/(app)/messages/draft-editor";
import { MessageActions } from "@/app/(app)/messages/message-actions";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { EditCompany } from "./edit-company";
import { DeleteCompany } from "./delete-company";
import { archiveCompanyAction } from "@/lib/actions/companies";
import { companyNextStep } from "@/lib/company-next-step";
import { opportunityJourneyNextStep, mostUrgentJourneyStep } from "@/lib/journey-next-step";
import { NextStepCard } from "@/components/outreach/next-step-card";
import { MessageStatusStrip } from "@/components/outreach/message-status-strip";
import { ContactChannelIcons } from "@/components/outreach/contact-channel-icons";
import { LeadAnalysisCard } from "@/components/outreach/lead-analysis-card";
import { leadTabCounts } from "@/lib/lead-page";

const actIcon: Record<string, React.ReactNode> = {
  created: <Sparkles className="size-3.5" />,
  update: <RefreshCw className="size-3.5" />,
  status_change: <RefreshCw className="size-3.5" />,
  note: <StickyNote className="size-3.5" />,
  email: <Mail className="size-3.5" />,
  task: <Target className="size-3.5" />,
};

export const dynamic = "force-dynamic";

const SOCIAL: Record<string, { icon: any; label: string; color: string }> = {
  linkedin: { icon: Linkedin, label: "لينكدإن", color: "#0a66c2" },
  x: { icon: Twitter, label: "X", color: "#1d9bf0" },
  instagram: { icon: Instagram, label: "إنستغرام", color: "#e1306c" },
  facebook: { icon: Facebook, label: "فيسبوك", color: "#1877f2" },
  youtube: { icon: Youtube, label: "يوتيوب", color: "#ff0000" },
  snapchat: { icon: Ghost, label: "سناب شات", color: "#f7b500" },
};

function normUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith("http") ? u : `https://${u}`;
}

function Channel({ icon, label, value, href }: { icon: React.ReactNode; label: string; value?: string | null; href?: string }) {
  const has = !!value;
  const body = (
    <div className={`flex items-center gap-3 rounded-[16px] border p-3 transition-colors ${has ? "border-border hover:border-primary/50 hover:bg-[#046077]/[0.06]" : "border-dashed border-border/70"}`}>
      <span className={has ? "text-primary" : "text-muted-foreground"}>{icon}</span>
      <div className="min-w-0">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`text-sm truncate ${has ? "" : "text-muted-foreground"}`} dir={has ? "ltr" : "rtl"}>{value || "غير متوفر"}</div>
      </div>
    </div>
  );
  return has && href ? <a href={href} target="_blank" rel="noreferrer" className="block">{body}</a> : body;
}

function InfoRow({ icon, label, value, href }: { icon: React.ReactNode; label: string; value?: string | null; href?: string }) {
  return (
    <div className="flex items-start gap-2.5 text-sm py-1.5">
      <span className="text-muted-foreground shrink-0 mt-0.5">{icon}</span>
      <span className="text-muted-foreground w-20 shrink-0">{label}</span>
      {href && value ? (
        <a href={href} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline truncate">{value}</a>
      ) : (
        <span dir="auto" className={value ? "truncate" : "text-muted-foreground"}>{value || "—"}</span>
      )}
    </div>
  );
}

export default async function CompanyProfile({ params }: { params: { id: string } }) {
  const c = await getCompany(params.id);
  if (!c) notFound();
  const [signature, scheduledSends, summary, callLogs, channelTasks, waMessages, companyBookings] = await Promise.all([
    getEmailSignature(),
    getScheduledSends({ companyId: params.id }),
    getCompanySummary(params.id).catch(() => null),
    listCallLogs({ companyId: params.id, take: 50 }).catch(() => []),
    listChannelTasks({ companyId: params.id, take: 50 }).catch(() => []),
    prisma.whatsAppMessage.findMany({ where: { companyId: params.id }, orderBy: { createdAt: "desc" }, take: 50 }).catch(() => []),
    prisma.booking.findMany({ where: { companyId: params.id }, orderBy: { startsAt: "desc" }, take: 20 }).catch(() => []),
  ]);
  const companyEmail = c.email || c.salesEmail || c.procurementEmail || c.adminEmail || "";
  const waNumber = c.whatsapp || c.mobile || c.phone || "";
  const mergeCtx: MergeContext = { company: c.nameAr || c.nameEn, city: c.city, sector: c.sector };

  const sources = Array.isArray(c.dataSources) ? (c.dataSources as any[]) : [];
  const social = (c.socialLinks ?? {}) as Record<string, string>;
  const socialEntries = Object.entries(social).filter(([k, v]) => SOCIAL[k] && v);
  const waHref = c.whatsappLink || (c.whatsapp ? `https://wa.me/${c.whatsapp.replace(/[^0-9]/g, "")}` : undefined);
  const siteHref = normUrl(c.website);
  const mapsHref =
    c.mapsUrl ||
    (c.city || c.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          [c.nameEn, c.address || c.city, c.country].filter(Boolean).join(" "),
        )}`
      : undefined);

  const nextStep = companyNextStep({
    archived: c.archived,
    outreachStoppedAt: (c as any).outreachStoppedAt,
    hasEmail: !!companyEmail,
    hasWhatsapp: !!waHref,
    opportunities: c.opportunities.map((o: any) => ({ status: o.status, nextAction: o.nextAction, followupAt: o.followupAt })),
  });
  const blocked = nextStep.kind === "archived" || nextStep.kind === "stopped";
  // Situation card: the most urgent opportunity step in plain human lines.
  const journeyStep = blocked ? null : mostUrgentJourneyStep(
    c.opportunities.map((o: any) => opportunityJourneyNextStep({
      status: o.status, nextAction: o.nextAction, followupAt: o.followupAt,
      outreachStoppedAt: o.outreachStoppedAt, outreachStoppedReason: o.outreachStoppedReason,
      campaignFrozen: !!o.campaign && (o.campaign.sendingPaused || o.campaign.status !== "Active"),
      emails: c.emails.filter((e: any) => e.opportunityId === o.id),
      scheduled: scheduledSends.filter((x) => x.opportunityId === o.id),
    })),
  );

  const tabCounts = leadTabCounts({
    opportunities: c.opportunities.length,
    messagesTotal: (c as any)._count?.emails ?? c.emails.length,
    scheduled: scheduledSends.length,
  });
  // Earliest inbound reply per outbound message (threaded, else first reply
  // received after it was sent) for the status strip's «ردّ» step.
  const inboundReplies = c.emails.filter((e: any) => isHumanReplyEmail(e));
  const companyReplyStopped = c.opportunities.some((o: any) => isReplyStopped({ status: o.status, journeyStatus: o.journeyStatus, hasInboundReply: inboundReplies.length > 0 }));
  const repliedAtFor = (e: any): Date | null => {
    const threaded = inboundReplies.find((r: any) => r.inReplyToId === e.id);
    if (threaded) return new Date(threaded.receivedAt ?? threaded.createdAt);
    if (!e.sentAt) return null;
    const after = inboundReplies
      .filter((r: any) => new Date(r.receivedAt ?? r.createdAt) > new Date(e.sentAt))
      .sort((a: any, b: any) => +new Date(a.receivedAt ?? a.createdAt) - +new Date(b.receivedAt ?? b.createdAt))[0];
    return after ? new Date(after.receivedAt ?? after.createdAt) : null;
  };

  const RoundLink = ({ href, title, children, color }: { href: string; title: string; children: React.ReactNode; color?: string }) => (
    <a href={href} target="_blank" rel="noreferrer" title={title}
      aria-label={title} className="flex size-11 items-center justify-center rounded-full border border-border bg-card shadow-sm transition-colors hover:border-primary/40 hover:bg-[#046077]/[0.06]"
      style={color ? { color } : undefined}>
      {children}
    </a>
  );

  return (
    <div className="animate-in">
      <Link href="/targeting" className="mb-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-muted-foreground hover:text-foreground">
        <ArrowRight className="size-4" />عودة إلى العملاء المحتملين
      </Link>

      {/* Entity header: who this company is, one fit badge, quiet actions */}
      <div className="mb-5 rounded-[22px] border border-border bg-card bg-gradient-to-l from-[#046077]/[0.07] to-transparent p-4 shadow-sm sm:p-5">
        <div className="flex items-start gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center text-2xl font-extrabold text-[#046077]">
            {String(c.nameAr || c.nameEn || "؟").trim().charAt(0) || "؟"}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold leading-tight sm:text-2xl">{c.nameAr || c.nameEn}</h1>
              <FitBadge rating={c.fitRating} />
              {companyReplyStopped ? <ReplyStoppedSticker /> : null}
              {c.archived ? <Badge variant="muted"><Archive className="size-3 ml-1" />مؤرشفة</Badge> : null}
            </div>
            {c.nameAr && c.nameEn ? <p className="mt-0.5 truncate text-sm text-muted-foreground" dir="ltr">{c.nameEn}</p> : null}
            <div className="mt-2"><ContactChannelIcons company={c} /></div>
            <p className="mt-1 text-sm text-muted-foreground">
              {[c.sector, [c.city, c.country].filter(Boolean).join("، "), c.companySize].filter(Boolean).join(" · ") || "—"}
              {c.campaigns?.length ? (
                <> · {c.campaigns.map((cm: any, i: number) => (
                  <span key={cm.id}>{i > 0 ? "، " : null}<Link href={`/campaigns/${cm.id}`} className="font-medium hover:text-primary hover:underline">{cm.name}</Link></span>
                ))}</>
              ) : c.discoverySource ? ` · ${c.discoverySource}` : null}
            </p>
            {c.activity ? <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">{c.activity}</p> : null}
            {(() => { const w = retargetWarning((c as any).lastContactedAt, (c as any).sourceCampaignNames); return w.message ? (
              <p className={`mt-2 max-w-2xl rounded-lg px-3 py-2 text-[13px] font-semibold ${w.inCooldown ? "bg-amber-500/10 text-amber-800 dark:text-amber-300" : "bg-muted text-muted-foreground"}`}>{w.message}</p>
            ) : (Array.isArray((c as any).sourceCampaignNames) && (c as any).sourceCampaignNames.length ? (
              <p className="mt-2 text-[13px] text-muted-foreground">جت من حملة: {(c as any).sourceCampaignNames.join("، ")} · ما انراسلت أبداً</p>
            ) : null); })()}
            {c.dataCompleteness < 100 ? (
              <div className="mt-3 flex max-w-sm items-center gap-2">
                <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">اكتمال البيانات {c.dataCompleteness}%</span>
                <div className="flex-1"><CompletenessBar value={c.dataCompleteness} /></div>
              </div>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center">
            <form action={archiveCompanyAction}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="archived" value={c.archived ? "false" : "true"} />
              <Button type="submit" variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-foreground" aria-label={c.archived ? "استعادة العميل المحتمل" : "أرشفة العميل المحتمل"} title={c.archived ? "استعادة" : "أرشفة"}>
                {c.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              </Button>
            </form>
            <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-11 text-muted-foreground" aria-label="تعديل العميل المحتمل"><Pencil className="size-4" /></Button>} />
            <DeleteCompany id={c.id} redirectTo="/targeting" trigger={<Button variant="ghost" size="icon" className="size-11 text-muted-foreground hover:text-destructive" aria-label="حذف العميل المحتمل"><Trash2 className="size-4" /></Button>} />
          </div>
        </div>
        {(siteHref || mapsHref || socialEntries.length || c.contactFormUrl) ? (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/60 pt-3">
            {siteHref ? (
              <a href={siteHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-[16px] border border-border bg-card px-3 text-sm font-medium shadow-sm transition-colors hover:border-primary/40 hover:bg-[#046077]/[0.06]"><Globe className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />الموقع</a>
            ) : null}
            {mapsHref ? (
              <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-[16px] border border-border bg-card px-3 text-sm font-medium shadow-sm transition-colors hover:border-primary/40 hover:bg-[#046077]/[0.06]"><MapPin className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />الخريطة</a>
            ) : null}
            {socialEntries.map(([k, v]) => {
              const S = SOCIAL[k];
              const Icon = S.icon;
              return <RoundLink key={k} href={normUrl(v)!} title={S.label} color={S.color}><Icon className="size-4" /></RoundLink>;
            })}
            {c.contactFormUrl ? <RoundLink href={normUrl(c.contactFormUrl)!} title="نموذج التواصل"><ClipboardList className="size-4" /></RoundLink> : null}
          </div>
        ) : null}
      </div>

      {/* One situation, plain words: الوضع الحين / وش تسوي / متى.
          The email button only shows when sending is actually the next
          action — never next to «لا ترسل لهم شي جديد الحين». */}
      {(() => {
        const step = journeyStep ?? nextStep;
        const sendIsNext = !blocked && ["create-draft", "draft", "replied", "meeting", "followup"].includes(step.kind);
        return (
          <NextStepCard step={step} alert={blocked}>
            {sendIsNext && companyEmail ? (
              <DraftEditor mode="create" initial={{ companyId: c.id, toEmail: companyEmail }}
                trigger={<Button size="sm" className="min-h-11"><Mail className="size-4" />راسلهم بريد</Button>} />
            ) : null}
            {!blocked && !companyEmail ? (
              <EditCompany company={c} trigger={<Button size="sm" className="min-h-11"><Mail className="size-4" />أضف بريد العميل المحتمل</Button>} />
            ) : null}
            {!blocked && waHref && sendIsNext ? (
              <Button asChild variant="secondary" size="sm" className="min-h-11">
                <a href={waHref} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4 text-emerald-600" aria-hidden />واتساب
                </a>
              </Button>
            ) : null}
          </NextStepCard>
        );
      })()}

      {/* Company-wide outreach stop/resume */}
      <div className="mb-5 flex items-center gap-2 flex-wrap">
        <OutreachControl
          companyId={c.id}
          replyStopped={companyReplyStopped}
          stop={(c as any).outreachStoppedAt ? { reason: (c as any).outreachStoppedReason, at: (c as any).outreachStoppedAt, by: (c as any).outreachStoppedBy, scope: "company" } : null}
        />
      </div>

      {summary ? (
        <CompanySummary
          companyId={c.id}
          phone={c.mobile || c.phone || c.whatsapp || ""}
          whatsappHref={waHref ?? null}
          data={{
            interest: summary.interest, email: summary.email,
            pendingChannelTasks: summary.pendingChannelTasks,
            upcomingBookings: summary.upcomingBookings, callLogs: summary.callLogs,
            nextFollowupAt: summary.opportunities.nextFollowupAt ? new Date(summary.opportunities.nextFollowupAt).toISOString() : null,
          }}
        />
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Contact channels */}
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><Phone className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />قنوات التواصل</CardTitle></CardHeader>
            <CardContent>
              {(() => {
                const channels = [
                  { icon: <Mail className="size-4" />, label: "البريد الأساسي", value: c.email, href: c.email ? `mailto:${c.email}` : undefined },
                  { icon: <Mail className="size-4" />, label: "بريد المبيعات", value: c.salesEmail, href: c.salesEmail ? `mailto:${c.salesEmail}` : undefined },
                  { icon: <Mail className="size-4" />, label: "بريد المشتريات", value: c.procurementEmail, href: c.procurementEmail ? `mailto:${c.procurementEmail}` : undefined },
                  { icon: <Mail className="size-4" />, label: "بريد الإدارة", value: c.adminEmail, href: c.adminEmail ? `mailto:${c.adminEmail}` : undefined },
                  { icon: <Phone className="size-4" />, label: "الهاتف الثابت", value: c.phone, href: c.phone ? `tel:${c.phone}` : undefined },
                  { icon: <Smartphone className="size-4" />, label: "الجوال", value: c.mobile, href: c.mobile ? `tel:${c.mobile}` : undefined },
                  { icon: <MessageCircle className="size-4" />, label: "واتساب", value: c.whatsapp, href: waHref },
                ].filter((ch) => ch.value);
                return channels.length ? (
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {channels.map((ch) => <Channel key={ch.label} {...ch} />)}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">ما عندنا أي قناة تواصل للحين. أضف بريداً أو جوالاً من تعديل العميل المحتمل.</p>
                );
              })()}
              {(() => {
                const ce: any[] = Array.isArray((c as any).contactEmails) ? (c as any).contactEmails : [];
                const cp: any[] = Array.isArray((c as any).contactPhones) ? (c as any).contactPhones : [];
                if (!ce.length && !cp.length) return null;
                return (
                  <div className="mt-3 pt-3 border-t border-border">
                    <div className="text-xs text-muted-foreground mb-1.5">طرق تواصل ثانية لقيناها</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ce.map((x: any, i: number) => (
                        <a key={`e${i}`} href={`mailto:${x.value}`} dir="ltr" className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-[13px] hover:bg-[#046077]/[0.06]">
                          <Mail className="size-3" />{x.value}{x.label ? <span className="text-muted-foreground">· {x.label}</span> : null}
                        </a>
                      ))}
                      {cp.map((x: any, i: number) => (
                        <a key={`p${i}`} href={`tel:${x.value}`} dir="ltr" className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-[13px] hover:bg-[#046077]/[0.06]">
                          <Phone className="size-3" />{x.value}{x.label ? <span className="text-muted-foreground">· {x.label}</span> : null}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />تقييم العميل المحتمل</CardTitle></CardHeader>
            <CardContent>
              <QualificationBar fitScore={c.fitScore} qualification={(c as any).qualification} hasOpportunity={c.opportunities.length > 0} />
            </CardContent>
          </Card>

          {c.claudeAnalysis ? (
            <LeadAnalysisCard
              analysis={c.claudeAnalysis}
              sources={sources}
              nextStepLines={(() => { const st: any = journeyStep ?? nextStep; return [st.title, st.action, st.timing].filter(Boolean); })()}
            />
          ) : null}

          <Card className="rounded-[22px] shadow-sm">
            <CardContent className="pt-5 sm:pt-6">
              <TabsLite
                tabs={[
                  {
                    key: "opportunities",
                    label: "فرص العميل المحتمل",
                    count: tabCounts.opportunities,
                    content: (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          {c.opportunities.length ? (
                            <Link href={`/opportunities?companyId=${c.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-bold text-primary hover:underline">
                              عرض في صفحة الفرص<ArrowRight className="size-3.5" />
                            </Link>
                          ) : <span />}
                          <AddOpportunity companyId={c.id} />
                        </div>
                        {c.opportunities.length ? (
                          <div className="space-y-2">
                            {c.opportunities.map((o) => (
                              <OpportunityCard
                                key={o.id}
                                o={o as any}
                                hideCompany
                                meta={o.campaign ? [o.campaign.name] : undefined}
                                nextStep={o.nextAction ? <>{displayNextAction(o.nextAction)}{o.followupAt ? ` · ${formatDate(o.followupAt)}` : ""}</> : "ما حددت خطوة جاية"}
                              />
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">لا فرص لهالعميل المحتمل بعد. الفرصة مسعى بيع داخل حملة أو منتج — أضف أول فرصة من الزر أعلاه، وتبقى بيانات العميل المحتمل وتواصله هنا.</p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: "messages",
                    label: "الرسائل",
                    count: tabCounts.messages,
                    content: (
                      <div className="space-y-5">
                        <div className="grid sm:grid-cols-2 gap-4">
                          <div className="rounded-[22px] border border-border p-4">
                            <div className="text-sm font-semibold mb-2 flex items-center gap-2"><Mail className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />مسودّة بريد</div>
                            {companyEmail ? (
                              <DraftEditor
                                mode="create"
                                initial={{ companyId: c.id, toEmail: companyEmail }}
                                trigger={<Button size="sm"><Mail className="size-4" />إنشاء مسودّة بريد</Button>}
                              />
                            ) : (
                              <div className="space-y-2"><p className="text-xs text-muted-foreground">ما عندنا إيميل مؤكد. ضف إيميل للعميل المحتمل عشان نقدر نكتب له رسالة.</p><EditCompany company={c} trigger={<Button size="sm" variant="outline" className="min-h-11"><Mail className="size-4" />أضف بريداً</Button>} /></div>
                            )}
                          </div>
                          <div className="rounded-[22px] border border-border p-4">
                            <div className="text-sm font-semibold mb-2 flex items-center gap-2"><MessageCircle className="size-4" style={{ color: "#25D366" }} />رسالة واتساب</div>
                            <WhatsAppComposer
                              number={waNumber}
                              defaultText={`مرحباً${(c.nameAr || c.nameEn) ? ` ${c.nameAr || c.nameEn}` : ""}، معكم ${signature.team || signature.brand || "فريقنا"}.`}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="text-sm font-semibold mb-2">سجل الرسائل</div>
                          {c.emails.length ? (
                            <div className="divide-y divide-border/60">
                              {c.emails.map((e) => (
                                <div key={e.id} className="py-3 flex items-start gap-3">
                                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${e.direction === "Inbound" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "text-[#046077]"}`}>
                                    {e.direction === "Inbound" ? <Reply className="size-4" /> : <Mail className="size-4" />}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium truncate">{applyMergeTags(e.subject, mergeCtx)}</div>
                                    <div className="text-xs text-muted-foreground truncate" dir="ltr">
                                      {e.direction === "Inbound" ? `وارد من ${(e as any).fromEmail || "—"}` : `إلى ${e.toEmail}`} · {e.direction === "Outbound" && (e as any).sentAt ? `أُرسلت ${formatDateTime((e as any).sentAt)}` : formatDateTime((e as any).receivedAt ?? e.createdAt)}
                                    </div>
                                    {e.direction === "Inbound" && e.body ? (
                                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground" dir="auto">{e.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180)}</p>
                                    ) : null}
                                    {e.direction === "Outbound" && repliedAtFor(e) ? (
                                      <div className="mt-1.5"><ReplyStoppedSticker /></div>
                                    ) : null}
                                    {e.direction === "Outbound" ? (
                                      <MessageStatusStrip email={{ ...(e as any), repliedAt: repliedAtFor(e) }} />
                                    ) : null}
                                  </div>
                                  <div className="flex flex-col items-end gap-2 shrink-0">
                                    <EmailStatusBadge status={e.status} />
                                    {e.direction === "Inbound" ? (
                                      <Button asChild size="sm" variant="outline" className="min-h-11">
                                        <Link href={`/inbox?q=${encodeURIComponent((e as any).fromEmail || e.subject || "")}`}><Reply className="size-4" />معالجة في الوارد</Link>
                                      </Button>
                                    ) : null}
                                    {e.direction === "Outbound" ? (
                                      <div className="flex items-center gap-1.5">
                                        <MessagePreview subject={applyMergeTags(e.subject, mergeCtx)} html={renderEmailHtml(applyMergeTags(e.body, mergeCtx), effectiveEmailAssets(e).media, { language: e.language, signature })} toEmail={e.toEmail} fromEmail={e.fromEmail} language={e.language} attachments={effectiveEmailAssets(e).attachments} />
                                        <MessageActions id={e.id} status={e.status} />
                                      </div>
                                    ) : null}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="text-sm text-muted-foreground">ما فيه رسائل للحين. سو مسودة إيميل أو راسلهم واتساب.</p>
                          )}
                        </div>
                      </div>
                    ),
                  },
                  {
                    key: "scheduled",
                    label: "الإرسال الآلي",
                    count: tabCounts.scheduled,
                    content: (
                      <div className="space-y-3">
                        {companyReplyStopped ? (
                          <p className="flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
                            <ReplyStoppedSticker />
                            ما فيه إرسال آلي قادم لهالعميل المحتمل — التواصل الجاي قرارك اليدوي.
                          </p>
                        ) : (
                          <p className="text-xs text-muted-foreground">
                            ما سيرسله محرّك المسار تلقائياً لهالعميل المحتمل — مع عدّاد تنازلي ومعاينة للرسالة كما ستصل.
                          </p>
                        )}
                        <ScheduledSends items={scheduledSends} signature={signature} showCampaign runNow />
                      </div>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2"><Users className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />جهات الاتصال</CardTitle>
              <AddContact companyId={c.id} />
            </CardHeader>
            <CardContent>
              {c.contacts.length ? (
                <div className="divide-y divide-border/60">
                  {c.contacts.map((ct) => (
                    <div key={ct.id} className="flex items-start gap-3 py-3 first:pt-0">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full text-[#046077] text-sm font-bold">
                        {String(ct.name || "؟").trim().charAt(0) || "؟"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold truncate">{ct.name}</div>
                          <Badge variant={ct.emailEligibility === "Eligible" ? "success" : ct.emailEligibility === "Unsubscribed" ? "danger" : "muted"}>
                            {ct.emailEligibility === "Eligible" ? "بريد مؤهل" : ct.emailEligibility === "Unsubscribed" ? "ملغى الاشتراك" : "غير محددة"}
                          </Badge>
                        </div>
                        {[ct.title, ct.department].filter(Boolean).length ? (
                          <div className="text-xs text-muted-foreground truncate">{[ct.title, ct.department].filter(Boolean).join(" · ")}</div>
                        ) : null}
                        <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                          {ct.email ? (
                            <a href={`mailto:${ct.email}`} dir="ltr" className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-[13px] hover:border-primary/40 hover:text-primary transition-colors"><Mail className="size-3" />{ct.email}</a>
                          ) : null}
                          {ct.mobile ? (
                            <a href={`tel:${ct.mobile}`} dir="ltr" className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-[13px] hover:border-primary/40 hover:text-primary transition-colors"><Phone className="size-3" />{ct.mobile}</a>
                          ) : null}
                          {ct.whatsapp ? (
                            <a href={`https://wa.me/${ct.whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex min-h-11 items-center gap-1 rounded-full border border-border px-3 text-[13px] hover:border-[#25d366]/50 transition-colors" style={{ color: "#1da851" }}><MessageCircle className="size-3" />واتساب</a>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">ما فيه جهات اتصال مسجلة.</p>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <Card className="rounded-[22px] shadow-sm">
            <CardHeader><CardTitle className="flex items-center gap-2"><Info className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />معلومات</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <InfoRow icon={<MapPin className="size-4" />} label="العنوان" value={c.address || [c.city, c.region, c.country].filter(Boolean).join("، ")} href={mapsHref} />
              <InfoRow icon={<Users className="size-4" />} label="الحجم" value={c.companySize} />
              <InfoRow icon={<Building2 className="size-4" />} label="النشاط" value={c.activity} />
              <InfoRow icon={<FileText className="size-4" />} label="السجل التجاري" value={c.commercialReg} />
              <InfoRow icon={<Link2 className="size-4" />} label="تسجيل موردين" value={c.supplierRegUrl} href={normUrl(c.supplierRegUrl)} />
              <InfoRow icon={<Sparkles className="size-4" />} label="الاكتشاف" value={`${c.discoverySource || "—"} · ${formatDate(c.discoveredAt)}`} />
            </CardContent>
          </Card>

          <CollapsibleCard title="كل اللي صار مع العميل المحتمل — خط واحد" icon={<ActivityIcon className="size-5 text-[#046077]" strokeWidth={1.7} aria-hidden />} defaultOpen>
            <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
              رسائل وردود ومكالمات وواتساب ومهام وحجوزات وأحداث كل فرص العميل المحتمل في خط واحد، الأحدث أولاً، وبفلاتر حسب النوع. ردّ بشري واحد يوقف المتابعات الآلية عن العميل المحتمل كله.
            </p>
            {(() => {
              const items: TimelineItem[] = [
                ...c.activities.map((a: any) => ({ id: `a-${a.id}`, kind: a.type === "email" ? "other" : a.type, summary: a.summary, at: new Date(a.createdAt).toISOString() })),
                ...c.emails.map((e: any) => ({
                  id: `e-${e.id}`, kind: e.direction === "Inbound" ? "reply" : "email",
                  summary: e.direction === "Inbound" ? `ردّ وارد: ${e.subject || "(بلا موضوع)"}` : `رسالة ${e.status === "Clicked" ? "نُقرت" : e.status === "Opened" ? "فُتحت" : e.status === "Bounced" ? "ارتدت" : "أُرسلت/جُهزت"}: ${e.subject || "(بلا موضوع)"}${e.abVariant ? ` · نسخة ${e.abVariant}` : ""}`,
                  at: new Date(e.receivedAt ?? e.sentAt ?? e.createdAt).toISOString(),
                })),
                ...(callLogs as any[]).map((l: any) => ({
                  id: `call-${l.id}`, kind: "call",
                  summary: `مكالمة ${l.direction === "inbound" ? "واردة" : "صادرة"}${l.outcome ? ` — ${l.outcomeLabel ?? CALL_OUTCOME_LABEL[l.outcome] ?? l.outcome}` : ""}${l.durationSec ? ` (${Math.round(l.durationSec / 60)} دقيقة)` : ""}`,
                  detail: [l.summary, l.nextAction ? `وش بعدها: ${l.nextAction}` : null].filter(Boolean).join(" · ") || null,
                  at: new Date(l.startedAt ?? l.createdAt).toISOString(),
                })),
                ...(waMessages as any[]).map((w: any) => ({
                  id: `wa-${w.id}`, kind: "whatsapp",
                  summary: `واتساب ${w.direction === "inbound" ? "وارد" : "صادر"} (${w.provider === "manual" ? "يدوي" : w.provider}) — ${{ queued: "بانتظار الإرسال", sent: "أُرسل", delivered: "وصل", read: "قُرئ", failed: "فشل", received: "استُلم" }[w.status as string] ?? w.status}`,
                  detail: w.body || null,
                  at: new Date(w.createdAt).toISOString(),
                })),
                ...(channelTasks as any[]).map((t: any) => ({
                  id: `task-${t.id}`, kind: t.channel === "call" ? "call" : t.channel === "whatsapp" ? "whatsapp" : "task",
                  summary: `${t.label ?? CHANNEL_TASK_LABEL[t.channel] ?? t.channel}: ${t.title} — ${{ pending: "مفتوحة", snoozed: "مؤجلة", done: "منجزة", cancelled: "ملغاة" }[t.status as string] ?? t.status}`,
                  detail: t.result || t.cancelReason || null,
                  at: new Date(t.completedAt ?? t.cancelledAt ?? t.dueAt).toISOString(),
                })),
                ...(companyBookings as any[]).map((b: any) => ({
                  id: `bk-${b.id}`, kind: "booking",
                  summary: `حجز اجتماع: ${b.name} — ${b.status === "cancelled" ? "ملغي" : "مؤكد"}`,
                  detail: b.notes || null,
                  at: new Date(b.startsAt).toISOString(),
                })),
              ].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime())
                .filter((item, i, arr) => !(
                  item.summary.startsWith("ردّ وارد") && !item.id.startsWith("e-") &&
                  arr.some((x) => x.id.startsWith("e-") && x.kind === "reply" && Math.abs(new Date(x.at).getTime() - new Date(item.at).getTime()) < 120000)
                ))
                .slice(0, 120);
              return items.length ? <CompanyTimeline items={items} />
                : <p className="text-sm text-muted-foreground leading-relaxed">ما صار شي مع هالعميل المحتمل للحين. أول رسالة أو مكالمة أو حدث بيظهر هنا.</p>;
            })()}
          </CollapsibleCard>

          {socialEntries.length ? (
            <CollapsibleCard title="حساباتهم">
              <div className="space-y-2">
                {socialEntries.map(([k, v]) => {
                  const S = SOCIAL[k];
                  const Icon = S.icon;
                  return (
                    <a key={k} href={normUrl(v)!} target="_blank" rel="noreferrer" className="flex min-h-11 items-center gap-2.5 text-sm hover:text-primary">
                      <Icon className="size-4" style={{ color: S.color }} />
                      <span>{S.label}</span>
                      <ExternalLink className="size-3 text-muted-foreground mr-auto" />
                    </a>
                  );
                })}
              </div>
            </CollapsibleCard>
          ) : null}

          <CollapsibleCard title="من وين جبنا البيانات">
            {sources.length ? (
              <ul className="space-y-2">
                {sources.map((s, i) => (
                  <li key={i} className="text-sm">
                    <a href={s.url} target="_blank" rel="noreferrer" dir="ltr" className="text-primary hover:underline break-all">{s.label || s.url}</a>
                    {s.verifiedAt ? <span className="text-xs text-muted-foreground"> · {formatDate(s.verifiedAt)}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">ما فيه مصادر مسجلة للحين.</p>
            )}
          </CollapsibleCard>

          {c.notes ? (
            <CollapsibleCard title="ملاحظات">
              <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">{c.notes}</p>
            </CollapsibleCard>
          ) : null}
        </div>
      </div>
    </div>
  );
}
