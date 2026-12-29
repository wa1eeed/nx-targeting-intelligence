import Link from "next/link";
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
  Music2,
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
import { latestLabel } from "@/lib/metrics";
import { Timeline } from "@/components/ui/timeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CompletenessBar } from "@/components/ui/completeness-bar";
import { FitBadge, OpportunityStatusBadge, PriorityBadge, EmailStatusBadge, opportunityStatusLabel } from "@/lib/labels";
import { formatDate, formatDateTime, timeAgo } from "@/lib/utils";
import { getCompany } from "@/lib/services/companies";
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
import { AlertTriangle, ArrowLeft } from "lucide-react";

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
  tiktok: { icon: Music2, label: "تيك توك", color: "#69c9d0" },
};

function normUrl(u?: string | null) {
  if (!u) return undefined;
  return u.startsWith("http") ? u : `https://${u}`;
}

function Channel({ icon, label, value, href }: { icon: React.ReactNode; label: string; value?: string | null; href?: string }) {
  const has = !!value;
  const body = (
    <div className={`flex items-center gap-3 rounded-lg border p-3 transition-colors ${has ? "border-border hover:border-primary/50 hover:bg-accent" : "border-dashed border-border/70"}`}>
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

  // Per-company mini funnel
  const stages = ["Qualified", "Contacted", "Replied", "Won"] as const;
  const stageCount = (s: string) => c.opportunities.filter((o) => o.status === s).length;
  const maxStage = Math.max(1, ...stages.map(stageCount));

  const nextStep = companyNextStep({
    archived: c.archived,
    outreachStoppedAt: (c as any).outreachStoppedAt,
    hasEmail: !!companyEmail,
    hasWhatsapp: !!waHref,
    opportunities: c.opportunities.map((o: any) => ({ status: o.status, nextAction: o.nextAction, followupAt: o.followupAt })),
  });
  const blocked = nextStep.kind === "archived" || nextStep.kind === "stopped";
  // Journey clarity: the most urgent opportunity step, with its due moment
  // and trigger/block condition — not just a generic «الخطوة التالية» label.
  const journeyStep = blocked ? null : mostUrgentJourneyStep(
    c.opportunities.map((o: any) => opportunityJourneyNextStep({
      status: o.status, nextAction: o.nextAction, followupAt: o.followupAt,
      outreachStoppedAt: o.outreachStoppedAt, outreachStoppedReason: o.outreachStoppedReason,
      campaignFrozen: !!o.campaign && (o.campaign.sendingPaused || o.campaign.status !== "Active"),
      emails: c.emails.filter((e: any) => e.opportunityId === o.id),
      scheduled: scheduledSends.filter((x) => x.opportunityId === o.id),
    })),
  );

  const RoundLink = ({ href, title, children, color }: { href: string; title: string; children: React.ReactNode; color?: string }) => (
    <a href={href} target="_blank" rel="noreferrer" title={title}
      className="flex size-9 items-center justify-center rounded-full border border-border bg-card hover:bg-accent transition-colors"
      style={color ? { color } : undefined}>
      {children}
    </a>
  );

  return (
    <div className="animate-in">
      <Link href="/targeting" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-4">
        <ArrowRight className="size-4" />عودة إلى الشركات
      </Link>

      {/* Hero */}
      <div className="mb-5 overflow-hidden rounded-3xl border border-border/70 bg-card card-elev">
        {/* Cover band + top actions */}
        <div className="relative h-24 sm:h-28 grad-bg">
          <div className="absolute inset-0 opacity-[0.12] mix-blend-overlay" style={{ backgroundImage: "radial-gradient(circle at 20% 30%, #fff 0, transparent 40%), radial-gradient(circle at 80% 70%, #fff 0, transparent 35%)" }} />
          <div className="absolute top-3 left-3 flex items-center gap-1">
            <form action={archiveCompanyAction}>
              <input type="hidden" name="id" value={c.id} />
              <input type="hidden" name="archived" value={c.archived ? "false" : "true"} />
              <Button type="submit" variant="ghost" size="icon" className="size-11 text-white/90 hover:bg-white/15 hover:text-white" aria-label={c.archived ? "استعادة" : "أرشفة"} title={c.archived ? "استعادة" : "أرشفة"}>
                {c.archived ? <ArchiveRestore className="size-4" /> : <Archive className="size-4" />}
              </Button>
            </form>
            <EditCompany company={c} trigger={<Button variant="ghost" size="icon" className="size-11 text-white/90 hover:bg-white/15 hover:text-white" aria-label="تعديل"><Pencil className="size-4" /></Button>} />
            <DeleteCompany id={c.id} redirectTo="/targeting" trigger={<Button variant="ghost" size="icon" className="size-11 text-white/90 hover:bg-white/15 hover:text-white" aria-label="حذف"><Trash2 className="size-4" /></Button>} />
          </div>
        </div>

        <div className="px-4 sm:px-6 pb-5">
          {/* Avatar + completeness */}
          <div className="flex items-end justify-between gap-3 -mt-11">
            <div className="flex size-20 sm:size-24 shrink-0 items-center justify-center rounded-2xl border-4 border-card bg-primary/10 text-primary shadow-pop">
              <span className="text-3xl font-extrabold">{String(c.nameAr || c.nameEn || "؟").trim().charAt(0) || "؟"}</span>
            </div>
            {/* Desktop: completeness rides beside the avatar. On mobile it moves below
                the cover (see the identity block) so it never overlaps the gradient. */}
            <div className="mb-1 hidden w-44 shrink-0 sm:block">
              <div className="text-xs text-muted-foreground mb-1 text-left tabular-nums">اكتمال البيانات · {c.dataCompleteness}٪</div>
              <CompletenessBar value={c.dataCompleteness} />
            </div>
          </div>

          {/* Mobile completeness — full width, clear of the cover */}
          <div className="mt-3 flex items-center gap-2 sm:hidden">
            <span className="text-xs text-muted-foreground tabular-nums shrink-0">اكتمال البيانات · {c.dataCompleteness}٪</span>
            <div className="flex-1"><CompletenessBar value={c.dataCompleteness} /></div>
          </div>

          {/* Identity */}
          <div className="mt-3">
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight text-balance">{c.nameAr || c.nameEn}</h1>
            {c.nameAr && c.nameEn ? <p className="text-sm text-muted-foreground mt-0.5" dir="ltr">{c.nameEn}</p> : null}
            <div className="flex items-center gap-2 flex-wrap mt-2.5">
              {c.archived ? <Badge variant="muted"><Archive className="size-3 ml-1" />مؤرشفة</Badge> : null}
              <FitBadge rating={c.fitRating} />
              {c.sector ? <Badge variant="secondary">{c.sector}</Badge> : null}
              {c.city || c.country ? <Badge variant="muted"><MapPin className="size-3 ml-1" />{[c.city, c.country].filter(Boolean).join("، ")}</Badge> : null}
              {c.companySize ? <Badge variant="muted"><Users className="size-3 ml-1" />{c.companySize}</Badge> : null}
              {c.campaigns?.length ? (
                c.campaigns.map((cm: any) => (
                  <Link key={cm.id} href={`/campaigns/${cm.id}`} className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary">
                    <Megaphone className="size-3" />{cm.name}
                  </Link>
                ))
              ) : c.discoverySource ? (
                <Badge variant="muted"><Sparkles className="size-3 ml-1" />{c.discoverySource}</Badge>
              ) : null}
            </div>
            {c.activity ? <p className="text-sm text-muted-foreground mt-2.5 max-w-2xl leading-relaxed">{c.activity}</p> : null}
          </div>

          {/* Quick actions */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            {!companyEmail && !blocked ? (
              <EditCompany company={c} trigger={<Button size="sm" variant="outline" className="min-h-11"><Mail className="size-4" />أضف بريداً</Button>} />
            ) : null}
            {siteHref ? (
              <a href={siteHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-sm font-medium hover:border-primary/40 hover:bg-accent transition-colors"><Globe className="size-4 text-primary" />الموقع</a>
            ) : null}
            {mapsHref ? (
              <a href={mapsHref} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded-xl border border-border/70 bg-card px-3 py-2 text-sm font-medium hover:border-primary/40 hover:bg-accent transition-colors"><MapPin className="size-4" style={{ color: "#1a73e8" }} />الخريطة</a>
            ) : null}
            <div className="flex items-center gap-1.5">
              {socialEntries.map(([k, v]) => {
                const S = SOCIAL[k];
                const Icon = S.icon;
                return <RoundLink key={k} href={normUrl(v)!} title={S.label} color={S.color}><Icon className="size-4" /></RoundLink>;
              })}
              {c.contactFormUrl ? <RoundLink href={normUrl(c.contactFormUrl)!} title="نموذج التواصل"><ClipboardList className="size-4" /></RoundLink> : null}
            </div>
          </div>
        </div>
      </div>

      {/* Wave 6: one next step by state — owns the email/WhatsApp actions */}
      <div role={blocked ? "alert" : undefined} className={`mb-5 flex flex-wrap items-center gap-3 rounded-2xl border px-5 py-4 ${nextStep.tone === "danger" ? "border-destructive/35 bg-destructive/[0.06]" : nextStep.tone === "warning" ? "border-amber-500/35 bg-amber-500/[0.07]" : nextStep.tone === "success" ? "border-emerald-500/35 bg-emerald-500/[0.06]" : "border-primary/25 bg-primary/[0.04]"}`}>
        {blocked ? <AlertTriangle className="size-5 shrink-0 text-destructive" /> : <ArrowLeft className="size-5 shrink-0 text-primary" />}
        <div className="min-w-0 flex-1">
          <div className="font-bold">الخطوة التالية: {journeyStep?.title ?? nextStep.title}</div>
          <div className="text-sm text-muted-foreground">{journeyStep?.detail ?? nextStep.detail}</div>
          {journeyStep ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
              <span className="inline-flex items-center gap-1 rounded-full bg-background/70 px-2 py-0.5 font-semibold">
                الموعد: {journeyStep.whenLabel}{journeyStep.dueAt ? ` · ${formatDateTime(journeyStep.dueAt)}` : ""}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-background/70 px-2 py-0.5 text-muted-foreground">
                الشرط: {journeyStep.conditionLabel}
              </span>
            </div>
          ) : null}
        </div>
        {!blocked && companyEmail ? (
          <DraftEditor mode="create" initial={{ companyId: c.id, toEmail: companyEmail }}
            trigger={<Button size="sm" className="min-h-11"><Mail className="size-4" />راسِل بريد</Button>} />
        ) : null}
        {!blocked && !companyEmail ? (
          <EditCompany company={c} trigger={<Button size="sm" className="min-h-11"><Mail className="size-4" />أضف بريداً</Button>} />
        ) : null}
        {!blocked && waHref ? (
          <a href={waHref} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-white transition-all hover:brightness-110" style={{ background: "#25D366" }}>
            <MessageCircle className="size-4" />واتساب
          </a>
        ) : null}
      </div>

      {/* Quick stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-5">
        {[
          { label: "الفرص (الكل)", value: c._count.opportunities, tone: "text-primary", icon: Target },
          { label: "الرسائل (الكل)", value: c._count.emails, tone: "text-emerald-700 dark:text-emerald-300", icon: Mail },
          { label: "جهات الاتصال (الكل)", value: c._count.contacts, tone: "", icon: Users },
          { label: "درجة الملاءمة", value: `${c.fitScore}٪`, tone: "text-amber-800 dark:text-amber-300", icon: Target },
        ].map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.label} className="rounded-2xl border border-border/70 bg-card px-5 py-4 card-elev">
              <div className={`text-xl font-extrabold tabular-nums ${s.tone} flex items-center gap-1.5`}><Icon className="size-4 opacity-70" />{s.value}</div>
              <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
            </div>
          );
        })}
      </div>

      {/* Company-wide outreach stop/resume */}
      <div className="mb-5 flex items-center gap-2 flex-wrap">
        <OutreachControl
          companyId={c.id}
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
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Phone className="size-4 text-primary" />قنوات التواصل</CardTitle></CardHeader>
            <CardContent>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <Channel icon={<Globe className="size-4" />} label="الموقع الإلكتروني" value={c.website} href={siteHref} />
                <Channel icon={<MapPin className="size-4" />} label="الموقع على الخريطة" value={mapsHref ? "خرائط قوقل" : null} href={mapsHref} />
                <Channel icon={<Mail className="size-4" />} label="البريد الأساسي" value={c.email} href={c.email ? `mailto:${c.email}` : undefined} />
                <Channel icon={<Mail className="size-4" />} label="بريد المبيعات" value={c.salesEmail} href={c.salesEmail ? `mailto:${c.salesEmail}` : undefined} />
                <Channel icon={<Mail className="size-4" />} label="بريد المشتريات" value={c.procurementEmail} href={c.procurementEmail ? `mailto:${c.procurementEmail}` : undefined} />
                <Channel icon={<Mail className="size-4" />} label="بريد الإدارة" value={c.adminEmail} href={c.adminEmail ? `mailto:${c.adminEmail}` : undefined} />
                <Channel icon={<Phone className="size-4" />} label="الهاتف الثابت" value={c.phone} href={c.phone ? `tel:${c.phone}` : undefined} />
                <Channel icon={<Smartphone className="size-4" />} label="الجوال" value={c.mobile} href={c.mobile ? `tel:${c.mobile}` : undefined} />
                <Channel icon={<MessageCircle className="size-4" />} label="واتساب" value={c.whatsapp} href={waHref} />
                <Channel icon={<FileText className="size-4" />} label="السجل التجاري" value={c.commercialReg} />
              </div>
              {(() => {
                const ce: any[] = Array.isArray((c as any).contactEmails) ? (c as any).contactEmails : [];
                const cp: any[] = Array.isArray((c as any).contactPhones) ? (c as any).contactPhones : [];
                if (!ce.length && !cp.length) return null;
                return (
                  <div className="mt-3 pt-3 border-t border-border">
                    <div className="text-xs text-muted-foreground mb-1.5">طرق تواصل ثانية لقيناها</div>
                    <div className="flex flex-wrap gap-1.5">
                      {ce.map((x: any, i: number) => (
                        <a key={`e${i}`} href={`mailto:${x.value}`} dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:bg-accent">
                          <Mail className="size-3" />{x.value}{x.label ? <span className="text-muted-foreground">· {x.label}</span> : null}
                        </a>
                      ))}
                      {cp.map((x: any, i: number) => (
                        <a key={`p${i}`} href={`tel:${x.value}`} dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:bg-accent">
                          <Phone className="size-3" />{x.value}{x.label ? <span className="text-muted-foreground">· {x.label}</span> : null}
                        </a>
                      ))}
                    </div>
                  </div>
                );
              })()}
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><CheckCircle2 className="size-4 text-primary" />تقييم الشركة</CardTitle></CardHeader>
              <CardContent>
                <QualificationBar fitScore={c.fitScore} qualification={(c as any).qualification} hasOpportunity={c.opportunities.length > 0} />
              </CardContent>
            </Card>

            {/* Mini funnel */}
            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Target className="size-4 text-primary" />فرصها حسب المرحلة</CardTitle></CardHeader>
              <CardContent>
                {c.opportunities.length ? (
                  <div className="space-y-2.5">
                    <p className="text-xs leading-relaxed text-muted-foreground">كل مرحلة بعدد الفرص فيها الآن، من التأهيل حتى الإغلاق. الصفر يعني لا فرصة في هذه المرحلة بعد.</p>
                    {stages.map((s) => {
                      const n = stageCount(s);
                      const cls = s === "Won" ? "grad-bg" : s === "Replied" ? "bg-emerald-500/75" : s === "Contacted" ? "bg-primary/70" : "bg-foreground/25";
                      const pct = n ? Math.max(14, (n / maxStage) * 100) : 0;
                      return (
                        <div key={s} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-2">
                          <span className="text-xs font-semibold text-muted-foreground">{opportunityStatusLabel[s]}</span>
                          <div className="h-6 min-w-0 overflow-hidden rounded-lg bg-muted" role="img" aria-label={`${opportunityStatusLabel[s]}: ${n}`}>
                            <div className={`h-full rounded-lg ${cls} transition-all`} style={{ width: `${pct}%` }} />
                          </div>
                          <span className="text-center text-sm font-extrabold tabular-nums">{n}</span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">ما فيه فرص للحين عشان نعرض مراحلها.</p>
                )}
              </CardContent>
            </Card>
          </div>

          {c.claudeAnalysis ? (
            <CollapsibleCard title="تحليل Claude" icon={<Sparkles className="size-4 text-primary" />}>
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-muted-foreground">{c.claudeAnalysis}</p>
            </CollapsibleCard>
          ) : null}

          <Card>
            <CardContent className="pt-5 sm:pt-6">
              <TabsLite
                tabs={[
                  {
                    key: "opportunities",
                    label: "فرص هذه الشركة",
                    count: c._count.opportunities,
                    content: (
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          {c.opportunities.length ? (
                            <Link href={`/opportunities?companyId=${c.id}`} className="text-xs text-primary hover:underline inline-flex items-center gap-1">
                              عرض في صفحة الفرص<ArrowRight className="size-3.5" />
                            </Link>
                          ) : <span />}
                          <AddOpportunity companyId={c.id} />
                        </div>
                        {c.opportunities.length ? (
                          <div className="space-y-3">
                            {c.opportunities.map((o) => (
                              <Link key={o.id} href={`/opportunities/${o.id}`} className="block rounded-lg border border-border p-3 hover:border-primary/50 hover:bg-accent/40 transition-colors">
                                <div className="flex items-center justify-between gap-2 mb-1">
                                  <div className="font-medium text-sm">{o.need}</div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="text-xs text-muted-foreground tabular-nums">{o.qualificationScore}٪</span>
                                    <PriorityBadge priority={o.priority} />
                                    <OpportunityStatusBadge status={o.status} />
                                  </div>
                                </div>
                                {o.nextAction ? <div className="text-xs text-muted-foreground">الإجراء التالي: {o.nextAction}{o.followupAt ? ` (${formatDate(o.followupAt)})` : ""}</div> : null}
                              </Link>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-muted-foreground">لا فرص لهذه الشركة بعد. الفرصة مسعى بيع داخل حملة أو منتج — أضف أول فرصة من الزر أعلاه، وتبقى بيانات الشركة وتواصلها هنا.</p>
                        )}
                      </div>
                    ),
                  },
                  {
                    key: "messages",
                    label: "الرسائل",
                    count: c._count.emails,
                    content: (
                      <div className="space-y-5">
                        <div className="grid sm:grid-cols-2 gap-4">
                          <div className="rounded-xl border border-border p-4">
                            <div className="text-sm font-semibold mb-2 flex items-center gap-2"><Mail className="size-4 text-primary" />مسودّة بريد</div>
                            {companyEmail ? (
                              <DraftEditor
                                mode="create"
                                initial={{ companyId: c.id, toEmail: companyEmail }}
                                trigger={<Button size="sm"><Mail className="size-4" />إنشاء مسودّة بريد</Button>}
                              />
                            ) : (
                              <div className="space-y-2"><p className="text-xs text-muted-foreground">ما عندنا إيميل مؤكد. ضف إيميل للشركة عشان نقدر نكتب لها رسالة.</p><EditCompany company={c} trigger={<Button size="sm" variant="outline" className="min-h-11"><Mail className="size-4" />أضف بريداً</Button>} /></div>
                            )}
                          </div>
                          <div className="rounded-xl border border-border p-4">
                            <div className="text-sm font-semibold mb-2 flex items-center gap-2"><MessageCircle className="size-4" style={{ color: "#25D366" }} />رسالة واتساب</div>
                            <WhatsAppComposer
                              number={waNumber}
                              defaultText={`مرحباً${(c.nameAr || c.nameEn) ? ` ${c.nameAr || c.nameEn}` : ""}، معكم فريق NX Solutions.`}
                            />
                          </div>
                        </div>

                        <div>
                          <div className="text-sm font-semibold mb-2">السجل ({latestLabel(50, c._count.emails)})</div>
                          {c.emails.length ? (
                            <div className="divide-y divide-border/60">
                              {c.emails.map((e) => (
                                <div key={e.id} className="py-3 flex items-start gap-3">
                                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${e.direction === "Inbound" ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" : "bg-primary/10 text-primary"}`}>
                                    {e.direction === "Inbound" ? <Reply className="size-4" /> : <Mail className="size-4" />}
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium truncate">{applyMergeTags(e.subject, mergeCtx)}</div>
                                    <div className="text-xs text-muted-foreground truncate" dir="ltr">
                                      {e.direction === "Inbound" ? `وارد من ${(e as any).fromEmail || "—"}` : `إلى ${e.toEmail}`} · {formatDateTime(e.createdAt)}
                                    </div>
                                    {e.direction === "Inbound" && e.body ? (
                                      <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-muted-foreground" dir="auto">{e.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 180)}</p>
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
                    count: scheduledSends.length,
                    content: (
                      <div className="space-y-3">
                        <p className="text-xs text-muted-foreground">
                          ما سيرسله محرّك المسار تلقائياً لهذه الشركة — مع عدّاد تنازلي ومعاينة للرسالة كما ستصل.
                        </p>
                        <ScheduledSends items={scheduledSends} signature={signature} showCampaign runNow />
                      </div>
                    ),
                  },
                ]}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle className="flex items-center gap-2"><Users className="size-4 text-primary" />جهات الاتصال ({c.contacts.length})</CardTitle>
              <AddContact companyId={c.id} />
            </CardHeader>
            <CardContent>
              {c.contacts.length ? (
                <div className="divide-y divide-border/60">
                  {c.contacts.map((ct) => (
                    <div key={ct.id} className="flex items-start gap-3 py-3 first:pt-0">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary text-sm font-bold">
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
                            <a href={`mailto:${ct.email}`} dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:border-primary/40 hover:text-primary transition-colors"><Mail className="size-3" />{ct.email}</a>
                          ) : null}
                          {ct.mobile ? (
                            <a href={`tel:${ct.mobile}`} dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:border-primary/40 hover:text-primary transition-colors"><Phone className="size-3" />{ct.mobile}</a>
                          ) : null}
                          {ct.whatsapp ? (
                            <a href={`https://wa.me/${ct.whatsapp.replace(/[^0-9]/g, "")}`} target="_blank" rel="noreferrer" dir="ltr" className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs hover:border-[#25d366]/50 transition-colors" style={{ color: "#1da851" }}><MessageCircle className="size-3" />واتساب</a>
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
          <Card>
            <CardHeader><CardTitle className="flex items-center gap-2"><Info className="size-4 text-primary" />معلومات</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border/60">
              <InfoRow icon={<MapPin className="size-4" />} label="العنوان" value={c.address || [c.city, c.region, c.country].filter(Boolean).join("، ")} href={mapsHref} />
              <InfoRow icon={<Globe className="size-4" />} label="الموقع" value={c.website} href={siteHref} />
              <InfoRow icon={<Users className="size-4" />} label="الحجم" value={c.companySize} />
              <InfoRow icon={<Building2 className="size-4" />} label="النشاط" value={c.activity} />
              <InfoRow icon={<FileText className="size-4" />} label="السجل التجاري" value={c.commercialReg} />
              <InfoRow icon={<Link2 className="size-4" />} label="تسجيل موردين" value={c.supplierRegUrl} href={normUrl(c.supplierRegUrl)} />
              <InfoRow icon={<Sparkles className="size-4" />} label="الاكتشاف" value={`${c.discoverySource || "—"} · ${formatDate(c.discoveredAt)}`} />
            </CardContent>
          </Card>

          <CollapsibleCard title="كل اللي صار مع الشركة — خط واحد" icon={<ActivityIcon className="size-4 text-primary" />} defaultOpen>
            <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
              رسائل وردود ومكالمات وواتساب ومهام وحجوزات وأحداث كل فرص الشركة في خط واحد، الأحدث أولاً، وبفلاتر حسب النوع. ردّ بشري واحد يوقف المتابعات الآلية عن الشركة كلها.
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
                  detail: [l.summary, l.nextAction ? `الخطوة الجاية: ${l.nextAction}` : null].filter(Boolean).join(" · ") || null,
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
              ].sort((x, y) => new Date(y.at).getTime() - new Date(x.at).getTime()).slice(0, 120);
              return items.length ? <CompanyTimeline items={items} />
                : <p className="text-sm text-muted-foreground leading-relaxed">ما صار شي مع هذي الشركة للحين. أول رسالة أو مكالمة أو حدث بيظهر هنا.</p>;
            })()}
          </CollapsibleCard>

          {c.activities.length ? (
            <CollapsibleCard title={`سجل اللي صار (${latestLabel(50, c._count.activities)})`} icon={<ActivityIcon className="size-4 text-primary" />}>
              <Timeline items={c.activities.map((a) => ({ id: a.id, type: a.type, summary: a.summary, createdAt: a.createdAt, source: a.source as string | null }))} />
            </CollapsibleCard>
          ) : null}

          {socialEntries.length ? (
            <CollapsibleCard title="حساباتهم">
              <div className="space-y-2">
                {socialEntries.map(([k, v]) => {
                  const S = SOCIAL[k];
                  const Icon = S.icon;
                  return (
                    <a key={k} href={normUrl(v)!} target="_blank" rel="noreferrer" className="flex items-center gap-2.5 text-sm hover:text-primary">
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
