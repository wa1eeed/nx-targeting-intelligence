import Link from "next/link";
import { Plug, Mail, ShieldCheck, Settings as SettingsIcon, CheckCircle2, Circle, Stethoscope, Trash2, HardDrive, Music2, MessageCircle, ArrowLeft, PenLine, Building2, Globe } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { getSettings, getEmailSignature } from "@/lib/services/settings";
import { getMessageGuide } from "@/lib/services/message-guide";
import { getLandingGuide } from "@/lib/services/landing-guide";
import { GuideEditor } from "./guide-editor";
import { saveMessageGuideAction, restoreMessageGuideVersionAction } from "@/lib/actions/message-guide";
import { saveLandingGuideAction, restoreLandingGuideVersionAction } from "@/lib/actions/landing-guide";
import { getTiktokStatus } from "@/lib/services/tiktok";
import { getEmailProvider } from "@/lib/email/provider";
import { r2Configured, r2MissingKeys } from "@/lib/storage/r2";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { SettingsForm } from "./settings-form";
import { Diagnostics } from "./diagnostics";
import { saveResendFromAction, saveSignatureAction } from "@/lib/actions/diagnostics";
import { ResetData } from "./reset-data";
import { MaskedCopyField } from "@/components/ui/masked-copy-field";
import { HealthPanel } from "./health-panel";
import { getMcpPermissions } from "@/lib/services/settings";
import { getMcpLastActivity } from "@/lib/services/health";
import { MCP_PERMISSION_LABELS, maskToken, TOKEN_ROTATION_GUIDANCE } from "@/lib/mcp-permissions";
import { saveMcpPermissionsAction } from "@/lib/actions/settings";
import { formatDateTime } from "@/lib/utils";
import { SettingsShell } from "./settings-shell";
import { SchedulingForm } from "./scheduling-form";
import { LiveStatusPanel } from "@/components/outreach/live-status-panel";
import { getSchedulingConfig } from "@/lib/services/settings";
import { CalendarClock } from "lucide-react";
import { ResendDomains } from "./resend-domains";
import { ShieldCheck as ShieldCheckIcon, Zap, Webhook, Blocks, Phone, CalendarClock as CalendarClockIcon } from "lucide-react";
import { DeliverabilityCenter } from "@/components/settings-growth/deliverability-center";
import { TriggersPanel } from "@/components/settings-growth/triggers-panel";
import { WebhooksPanel } from "@/components/settings-growth/webhooks-panel";
import { ConnectorsPanel } from "@/components/settings-growth/connectors-panel";
import { PhonePanel } from "@/components/settings-growth/phone-panel";
import { WhatsAppPanel } from "@/components/settings-growth/whatsapp-panel";
import { BookingSettingsPanel } from "@/components/settings-growth/booking-settings-panel";
import { getDeliverabilityCenter } from "@/lib/services/deliverability-center";
import { listTriggerRules, listTriggerEvents } from "@/lib/services/triggers";
import { listWebhookEndpoints, listWebhookDeliveries } from "@/lib/services/webhooks-out";
import { listConnectors } from "@/lib/services/connectors";
import { listCallLogs } from "@/lib/services/phone";
import { getWhatsAppSettings, listWhatsAppTemplates, listWhatsAppOptIns, listWhatsAppMessages } from "@/lib/services/whatsapp-provider";
import { getBookingSettings, listBookings } from "@/lib/services/booking";
import { WhatsAppActivationGuide } from "./whatsapp-activation-guide";
import { BounceGuardPanel } from "./bounce-guard-panel";
import { TestDataPanel } from "./test-data-panel";
import { TemplatesEditor, LessonsEditor } from "./templates-editor";
import { SoundSettings } from "./sound-settings";
import { Volume2 } from "lucide-react";
import { LayoutTemplate, Images } from "lucide-react";
import { collectActivityImages } from "@/lib/activity-images";
import { getActivityImageRegistry } from "@/lib/services/settings";
import { approveActivityImageFormAction, removeActivityImageFormAction } from "@/lib/actions/settings";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "setup", label: "الربط والإعداد", icon: <SettingsIcon /> },
  { id: "scheduling", label: "وقت الإرسال وحدوده", icon: <CalendarClock /> },
  { id: "business", label: "وش تبيع NX ولمن", icon: <Building2 /> },
  { id: "writing", label: "دليل الرسائل", icon: <PenLine /> },
  { id: "landing", label: "دليل الهبوط", icon: <Globe /> },
  { id: "sending", label: "الإرسال والردود", icon: <Mail /> },
  { id: "deliverability", label: "سلامة الإرسال", icon: <ShieldCheckIcon /> },
  { id: "triggers", label: "المحفزات السعودية", icon: <Zap /> },
  { id: "booking", label: "حجز الاجتماعات", icon: <CalendarClockIcon /> },
  { id: "whatsapp", label: "واتساب", icon: <MessageCircle /> },
  { id: "phone", label: "الهاتف", icon: <Phone /> },
  { id: "connectors", label: "موصلات CRM", icon: <Blocks /> },
  { id: "webhooks", label: "Webhooks", icon: <Webhook /> },
  { id: "connect", label: "ربط Claude", icon: <Plug /> },
  { id: "storage", label: "التخزين وصور الأنشطة", icon: <HardDrive /> },
  { id: "tools", label: "الاختبار والصلاحيات", icon: <Stethoscope /> },
  { id: "sounds", label: "الأصوات والتنبيهات", icon: <Volume2 /> },
  { id: "templates", label: "القوالب والدروس", icon: <LayoutTemplate /> },
  { id: "danger", label: "حذف كل البيانات", icon: <Trash2 /> },
];

/** A titled settings section with an icon chip, heading, and one-line description. */
function Section({
  id,
  icon,
  title,
  desc,
  children,
  tone = "primary",
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  children: React.ReactNode;
  tone?: "primary" | "danger";
}) {
  return (
    <section data-section={id} aria-label={title} className="scroll-mt-36">
      <div className="mb-3 flex items-start gap-3">
        <span
          className={
            "flex size-10 shrink-0 items-center justify-center rounded-xl ring-1 " +
            (tone === "danger"
              ? "bg-destructive/10 text-destructive ring-destructive/15"
              : "bg-primary/10 text-primary ring-primary/15")
          }
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold leading-tight">{title}</h2>
          <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">{desc}</p>
        </div>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

export default async function SettingsPage() {
  const [settings, campaignCount, signature, tiktok, guide, landingGuide, scheduling, mcpPerms, mcpActivity] = await Promise.all([getSettings(), prisma.campaign.count(), getEmailSignature(), getTiktokStatus(), getMessageGuide(), getLandingGuide(), getSchedulingConfig(), getMcpPermissions(), getMcpLastActivity()]);
  const providerReady = getEmailProvider().configured;
  // Complete-growth settings data (deliverability/triggers/booking/whatsapp/
  // phone/connectors/webhooks). Each source fails soft to an empty state.
  const plain = (v: any) => JSON.parse(JSON.stringify(v ?? null));
  const [deliverability, triggerRules, triggerEvents, webhookEndpoints, webhookDeliveries, connectors, callLogs, waSettings, waTemplates, waOptIns, waMessages, bookingSettings, bookings, companyRows] = await Promise.all([
    getDeliverabilityCenter().catch(() => null),
    listTriggerRules().catch(() => []),
    listTriggerEvents({ take: 50 }).catch(() => []),
    listWebhookEndpoints().catch(() => []),
    listWebhookDeliveries({ take: 100 }).catch(() => []),
    listConnectors().catch(() => []),
    listCallLogs({ take: 50 }).catch(() => []),
    getWhatsAppSettings().catch(() => null),
    listWhatsAppTemplates().then((r) => r.templates).catch(() => []),
    listWhatsAppOptIns({ take: 100 }).catch(() => []),
    listWhatsAppMessages({ take: 50 }).catch(() => []),
    getBookingSettings("meeting").catch(() => null),
    listBookings({ status: "confirmed", from: new Date(), take: 50 }).catch(() => []),
    prisma.company.findMany({ where: { archived: false }, select: { id: true, nameAr: true, nameEn: true }, orderBy: { nameAr: "asc" }, take: 500 }).catch(() => []),
  ]);
  const companyOptions = (companyRows as any[]).map((c) => ({ id: c.id, name: c.nameAr || c.nameEn || "شركة" }));
  const companyName = (id: string | null | undefined) => companyOptions.find((c) => c.id === id)?.name ?? null;
  const approvedImages = await getActivityImageRegistry().catch(() => []);
  const activityImages = collectActivityImages(await prisma.emailMessage.findMany({ where: { direction: "Outbound" }, select: { media: true }, orderBy: { createdAt: "desc" }, take: 500 }));
  const r2Ready = r2Configured();
  const r2Missing = r2MissingKeys();
  const base = env.appUrl.replace(/\/$/, "");
  const connectorUrl = env.mcpToken ? `${base}/api/mcp/${env.mcpToken}` : `${base}/api/mcp/<MCP_TOKEN>`;
  const maskedConnectorUrl = env.mcpToken ? `${base}/api/mcp/${maskToken(env.mcpToken)}` : connectorUrl;

  const cp = (settings.companyProfile ?? {}) as Record<string, string>;
  const rs = (settings.resendSettings ?? {}) as Record<string, string>;
  const effectiveFrom = env.resendFrom || rs.from || "";
  const effectiveReplyTo = env.resendReplyTo || rs.replyTo || "";
  const offeringsCount = Array.isArray(settings.offerings) ? settings.offerings.length : 0;
  const checklist = [
    { label: "معلومات الشركة", done: !!cp.legalName },
    { label: "عرض/خدمة واحدة على الأقل", done: offeringsCount > 0 },
    { label: "ربط Claude عبر MCP", done: !!env.mcpToken },
    { label: "أول حملة استهداف", done: campaignCount > 0, href: "/campaigns/new" },
  ];
  const doneCount = checklist.filter((i) => i.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

  return (
    <div className="animate-in">
      {/* Hero */}
      <div className="relative mb-6 overflow-hidden rounded-3xl grad-bg sheen p-6 text-white shadow-pop">
        <div className="relative flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
              <SettingsIcon className="size-6" />
            </span>
            <div>
              <h1 className="text-2xl font-extrabold leading-tight">الإعدادات ووش تبيع NX ولمن</h1>
              <p className="mt-0.5 max-w-xl text-[13px] text-white/80">من هنا يعرف الذكاء الاصطناعي وش تبيع NX ووش حدودها. حدثها ويمشي عليها.</p>
            </div>
          </div>
          {/* Setup progress ring */}
          <div className="flex items-center gap-3 rounded-2xl bg-white/10 px-4 py-2.5 ring-1 ring-white/20 backdrop-blur">
            <div className="relative size-11">
              <svg viewBox="0 0 36 36" className="size-11 -rotate-90">
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="hsl(0 0% 100% / 0.25)" strokeWidth="4" />
                <circle cx="18" cy="18" r="15.5" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 97.4} 97.4`} />
              </svg>
              <span className="absolute inset-0 flex items-center justify-center text-xs font-extrabold tabular-nums">{pct}%</span>
            </div>
            <div className="text-[12px] leading-tight">
              <div className="font-bold">كم خلصت من الإعداد</div>
              <div className="text-white/75 tabular-nums">{doneCount} من {checklist.length} خطوات</div>
            </div>
          </div>
        </div>
      </div>

      <LiveStatusPanel />

      {/* Settings shell: NX Admin Hub-style pill nav, one section at a time */}
      <SettingsShell sections={SECTIONS} initialId="setup">
          {/* ── Setup & integrations ─────────────────────────────── */}
          <Section id="setup" icon={<Plug className="size-5" />} title="الربط والإعداد" desc="وش مربوط عندك، ووش باقي يحتاج إعداد.">
            {doneCount < checklist.length ? (
              <Card className="border-primary/20 bg-primary/[0.02]">
                <CardContent className="pt-5 sm:pt-6">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-sm font-bold">خطوات الإعداد</span>
                    <span className="text-xs font-semibold text-muted-foreground tabular-nums">{doneCount} من {checklist.length}</span>
                  </div>
                  <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full grad-bg transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {checklist.map((i, idx) => {
                      const content = (
                        <div className="flex items-center gap-2.5 text-sm">
                          {i.done ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <Circle className="size-4 text-muted-foreground shrink-0" />}
                          <span className={i.done ? "text-muted-foreground line-through" : ""}>{i.label}</span>
                          {!i.done && i.href ? <span className="text-xs text-primary mr-auto">إعداد ←</span> : null}
                        </div>
                      );
                      return !i.done && i.href ? (
                        <Link key={idx} href={i.href} className="hover:opacity-80">{content}</Link>
                      ) : (
                        <div key={idx}>{content}</div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader><CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />وش مربوط عندك</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    { name: "بريد الإرسال (Resend)", icon: Mail, color: "text-primary", badge: providerReady ? { v: "success", t: "متّصل" } : { v: "danger", t: "ما انضبط للحين" }, detail: providerReady ? effectiveFrom || "جاهز للإرسال" : "أضف RESEND_API_KEY" },
                    { name: "تيك توك", icon: Music2, wa: false, badge: tiktok.connected ? { v: "success", t: "مربوط" } : { v: "muted", t: tiktok.configured ? "غير مربوط" : "ما انضبط للحين" }, detail: tiktok.connected ? tiktok.nickname || "حساب مربوط" : "اربط من صفحة TikTok", href: "/social" },
                    { name: "واتساب", icon: MessageCircle, wa: true, badge: { v: "info", t: "يدوي افتراضياً" }, detail: "مهمة ونص جاهز ورابط wa.me يعمل الآن — المزود معطّل بقسم واتساب لين تفعّله بقرارك.", href: "/settings#whatsapp" },
                    { name: "ربط Claude (MCP)", icon: Plug, color: "text-primary", badge: env.mcpToken ? { v: "success", t: "جاهز" } : { v: "danger", t: "غير مُعد" }, detail: "الموصّل في بطاقة «ربط Claude»" },
                    { name: "حفظ الصور والمرفقات", icon: HardDrive, badge: r2Ready ? { v: "success", t: "متّصل" } : { v: "muted", t: "ما انضبط للحين" }, detail: r2Ready ? "جاهز للصور والمرفقات" : "أضف مفاتيح R2" },
                  ].map((it: any) => {
                    const Icon = it.icon;
                    const body = (
                      <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3 h-full hover:border-primary/40 hover:bg-accent/30 transition-colors">
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted ${it.color ?? ""}`} style={it.wa ? { color: "#25d366" } : undefined}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{it.name}</div>
                          <div className="text-xs text-muted-foreground truncate">{it.detail}</div>
                        </div>
                        <Badge variant={it.badge.v}>{it.badge.t}</Badge>
                        {it.href ? <ArrowLeft className="size-4 text-muted-foreground shrink-0" /> : null}
                      </div>
                    );
                    return it.href ? <Link key={it.name} href={it.href} className="block">{body}</Link> : <div key={it.name}>{body}</div>;
                  })}
                </div>
                <p className="mt-3 text-xs text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
                  كل قناة تربطها هنا تخصّ حسابك. عند تحويل المنصة إلى خدمة متعددة المستخدمين، سيربط كل مشترِك قنواته بشكل مستقل ومعزول.
                </p>
              </CardContent>
            </Card>
            <HealthPanel />
          </Section>

          {/* ── Readiness/health (Wave 5) — inside setup section ── */}

          {/* ── Scheduling & auto-send (Wave 2) ──────────────────── */}
          <Section id="scheduling" icon={<CalendarClock className="size-5" />} title="وقت الإرسال وحدوده" desc="هذي الإعدادات تمشي على كل الحملات، إلا إذا غيرتها داخل حملة معينة.">
            <SchedulingForm cfg={scheduling} />
          </Section>

          {/* ── Business knowledge ───────────────────────────────── */}
          <Section id="business" icon={<Building2 className="size-5" />} title="وش تبيع NX ولمن" desc="وش تبيع NX، ولمن، ووش الممنوع. الذكاء الاصطناعي يرجع لها قبل الاستهداف وكتابة الرسائل.">
            <SettingsForm settings={settings} />
          </Section>

          {/* ── Message writing guide (MCP-enforced rules engine) ──────── */}
          <Section id="writing" icon={<PenLine className="size-5" />} title="دليل صياغة الرسائل" desc="القواعد اللي يمشي عليها الذكاء الاصطناعي قبل ما يكتب أي رسالة.">
            <GuideEditor
              initial={guide}
              save={saveMessageGuideAction}
              restore={restoreMessageGuideVersionAction}
              channels={[{ value: "all", label: "كل القنوات" }, { value: "email", label: "البريد" }, { value: "whatsapp", label: "الواتساب" }]}
              previewTabs={[{ key: "email", label: "البريد", channel: "email" }, { key: "whatsapp", label: "الواتساب", channel: "whatsapp" }]}
              noun="صياغة رسائل"
              toolName="get_writing_guidelines"
            />
          </Section>

          {/* ── Landing page design guide (MCP-enforced rules engine) ───── */}
          <Section id="landing" icon={<Globe className="size-5" />} title="دليل تصميم صفحات العرض" desc="القواعد اللي يمشي عليها الذكاء الاصطناعي قبل ما يصمم أو ينشر صفحة هبوط.">
            <GuideEditor
              initial={landingGuide}
              save={saveLandingGuideAction}
              restore={restoreLandingGuideVersionAction}
              noun="تصميم صفحات هبوط"
              toolName="get_landing_guide"
            />
          </Section>

          {/* ── Sending & replies ────────────────────────────────── */}
          <Section id="sending" icon={<Mail className="size-5" />} title="الإرسال والردود" desc="من أي بريد نرسل، ووين توصل الردود، وشكل التوقيع.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />Resend — الإرسال والاستقبال</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">الحالة:</span>
                    {providerReady ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">ما انضبط للحين</Badge>}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">نرسل من:</span>
                      <span dir="ltr" className="text-xs">{effectiveFrom || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">الردود توصل إلى:</span>
                      <span dir="ltr" className="text-xs">{effectiveReplyTo || "—"}</span>
                    </div>
                  </div>
                  <form action={saveResendFromAction} className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">بريد الإرسال</label>
                      <Input name="from" defaultValue={rs.from ?? ""} dir="ltr" placeholder="NX <sales@nx.sa>" disabled={!!env.resendFrom} className="text-xs" />
                      {env.resendFrom ? <p className="text-xs text-muted-foreground">محطوط من إعدادات الخادم (RESEND_FROM)، ما يتغير من هنا.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">بريد الردود — ردود العملاء توصل هنا</label>
                      <Input name="replyTo" defaultValue={rs.replyTo ?? ""} dir="ltr" placeholder="sales@nx.sa" disabled={!!env.resendReplyTo} className="text-xs" />
                      {env.resendReplyTo ? <p className="text-xs text-muted-foreground">مضبوط من RESEND_REPLY_TO.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">نطاق الإرسال الموثق في Resend</label>
                      <Input name="sendingDomain" defaultValue={(rs as any).sendingDomain ?? ""} dir="ltr" placeholder="nx.sa" className="text-xs" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">نطاق استقبال الردود</label>
                      <Input name="replyDomain" defaultValue={(rs as any).replyDomain ?? ""} dir="ltr" placeholder="reply.nx.sa" className="text-xs" />
                      <p className="text-xs text-muted-foreground">عند ضبطه، كل رسالة تحصل على عنوان ردّ فريد <code className="font-mono">r-…@{(rs as any).replyDomain || "reply.nx.sa"}</code> يربط الردّ بالفرصة.</p>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">ارسل نسخة من كل رد إلى</label>
                      <Input name="forwardEmail" defaultValue={(rs as any).forwardEmail ?? ""} dir="ltr" placeholder="founder@nx.sa" className="text-xs" />
                    </div>
                    <Button type="submit" size="sm" variant="secondary">حفظ</Button>
                  </form>
                  <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2.5">
                    المفتاح يُضبط عبر <code className="font-mono">RESEND_API_KEY</code> في البيئة (سرّي، لا يُدار من هنا).
                    وجّه Webhook التسليم إلى <code className="font-mono">/api/webhooks/resend</code>.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />توقيع الرسائل</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="text-xs text-muted-foreground leading-relaxed">ينحط تحت كل رسالة من نفسه، عشان التوقيع يكون واحد دايم.</p>
                  <form action={saveSignatureAction} className="space-y-2.5">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input type="checkbox" name="enabled" defaultChecked={signature.enabled} className="size-4 accent-[hsl(var(--primary))]" />
                      تفعيل التوقيع التلقائي
                    </label>
                    <div className="space-y-1"><label className="text-xs text-muted-foreground">الختام</label><Input name="closing" defaultValue={signature.closing} placeholder="مع التحية،" className="text-xs" /></div>
                    <div className="space-y-1"><label className="text-xs text-muted-foreground">اسم الفريق</label><Input name="team" defaultValue={signature.team} placeholder="فريق إن إكس سولوشنز" className="text-xs" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><label className="text-xs text-muted-foreground">كلمة قبل رقم التواصل</label><Input name="contactLabel" defaultValue={signature.contactLabel} placeholder="للاستفسار والتواصل" className="text-xs" /></div>
                      <div className="space-y-1"><label className="text-xs text-muted-foreground">رقم التواصل</label><Input name="phone" defaultValue={signature.phone} dir="ltr" placeholder="0570009449" className="text-xs" /></div>
                    </div>
                    <div className="space-y-1"><label className="text-xs text-muted-foreground">الاسم التجاري</label><Input name="brand" defaultValue={signature.brand} dir="ltr" placeholder="NX Solutions" className="text-xs" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><label className="text-xs text-muted-foreground">البريد</label><Input name="email" defaultValue={signature.email} dir="ltr" placeholder="info@nx.sa" className="text-xs" /></div>
                      <div className="space-y-1"><label className="text-xs text-muted-foreground">الموقع</label><Input name="website" defaultValue={signature.website} dir="ltr" placeholder="www.nx.sa" className="text-xs" /></div>
                    </div>
                    <Button type="submit" size="sm" variant="secondary">حفظ التوقيع</Button>
                  </form>
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-xs leading-relaxed">
                    <span className="text-muted-foreground">ردود العملاء تصل إلى: </span>
                    <span dir="ltr" className="font-medium">{effectiveReplyTo || "— لم يُحدَّد Reply-To (اضبطه في بطاقة Resend أعلاه)"}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <p className="text-[13px] leading-relaxed text-muted-foreground">
              أرقام الارتداد والشكاوى وفحص SPF وDKIM وDMARC ونطاقات Resend كلها في قسم «سلامة الإرسال» اللي بعده.
            </p>
          </Section>

          {/* ── Deliverability center ─────────────────────────────── */}
          <Section id="deliverability" icon={<ShieldCheckIcon className="size-5" />} title="مركز سلامة الإرسال" desc="أرقام الارتداد والشكاوى والمنع بفترات 7 و30 و90 يوم، واتجاه يومي، وفحص SPF وDKIM وDMARC مع إصلاح خطوة بخطوة، ونطاقات Resend.">
            <BounceGuardPanel />
            <TestDataPanel />
            {deliverability ? (
              <DeliverabilityCenter
                periods={plain(deliverability.periods)}
                trend30={plain(deliverability.trend30)}
                alerts={deliverability.alerts}
                defaultDomain={(rs as any).sendingDomain || "nx.sa"}
              />
            ) : (
              <Card><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب أرقام سلامة الإرسال — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
            )}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Globe className="size-4 text-primary" />نطاقات Resend وسجلاتها</CardTitle>
              </CardHeader>
              <CardContent>
                <ResendDomains sendingDomain={(rs as any).sendingDomain} replyDomain={(rs as any).replyDomain} />
              </CardContent>
            </Card>
          </Section>

          {/* ── Saudi triggers ────────────────────────────────────── */}
          <Section id="triggers" icon={<Zap className="size-5" />} title="المحفزات السعودية" desc="قواعد تراقب انتهاء سجل أو ترخيص أو فرعاً جديداً على حقائق محفوظة عندنا — مصدر كل قاعدة وحدث مكتوب صراحة: موجودة في المنصة، إدخال يدوي، أو Webhook وارد.">
            <TriggersPanel
              rules={plain(triggerRules)}
              events={plain((triggerEvents as any[]).map((e) => ({ ...e, companyName: companyName(e.companyId) ?? "شركة" })))}
              companies={companyOptions}
            />
          </Section>

          {/* ── Booking ───────────────────────────────────────────── */}
          <Section id="booking" icon={<CalendarClockIcon className="size-5" />} title="حجز الاجتماعات" desc="صفحة حجز عامة بمواعيد حقيقية من دوامك — الحجز ينشئ مهمة تذكير وإشعاراً، وبدون بريد تأكيد تلقائي.">
            {bookingSettings ? (
              <BookingSettingsPanel settings={plain(bookingSettings)} bookings={plain(bookings)} appUrl={base} />
            ) : (
              <Card><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب إعدادات الحجز — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
            )}
          </Section>

          {/* ── WhatsApp ──────────────────────────────────────────── */}
          <Section id="whatsapp" icon={<MessageCircle className="size-5" />} title="واتساب" desc="يدوي افتراضياً بمهمة ونص جاهز ورابط wa.me يعمل الآن. المزود (Meta أساسي بحساب NX، و360dialog بديل) معطّل ولا يتفعل إلا بقرارك وبيانات حسابك.">
            <WhatsAppActivationGuide enabled={!!(waSettings as any)?.enabled} mode={String((waSettings as any)?.mode ?? "manual")} appUrl={base} />
            {waSettings ? (
              <WhatsAppPanel
                settings={plain(waSettings)}
                templates={plain(waTemplates)}
                optIns={plain((waOptIns as any[]).map((o) => ({ ...o, companyName: companyName(o.companyId) })))}
                messages={plain(waMessages)}
                companies={companyOptions}
                appUrl={base}
              />
            ) : (
              <Card><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب إعدادات واتساب — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
            )}
          </Section>

          {/* ── Phone ─────────────────────────────────────────────── */}
          <Section id="phone" icon={<Phone className="size-5" />} title="الهاتف" desc="إعدادات مزود الهاتف واختباره، وتسجيل مكالماتك بنتيجتها ومتابعتها وملخصها وتفريغها على الخط الزمني.">
            <PhonePanel
              connector={plain((connectors as any[]).find((c) => c.provider === "phone") ?? null)}
              calls={plain((callLogs as any[]).map((c) => ({ ...c, companyName: companyName(c.companyId) })))}
              companies={companyOptions}
            />
          </Section>

          {/* ── CRM connectors ────────────────────────────────────── */}
          <Section id="connectors" icon={<Blocks className="size-5" />} title="موصلات CRM" desc="Brevo وHubSpot وZoho — وضع تجريبي واضح بلا مفاتيح، ومزامنة للمهتمين فقط (ساخن ودافئ) عند التفعيل بمفتاحك.">
            <ConnectorsPanel connectors={plain(connectors)} />
          </Section>

          {/* ── Webhooks ──────────────────────────────────────────── */}
          <Section id="webhooks" icon={<Webhook className="size-5" />} title="Webhooks" desc="نقاط صادرة موقّعة بسجل تسليم وإعادة محاولة، وWebhook وارد موقّع موثق بأمثلة جاهزة للنسخ.">
            <WebhooksPanel endpoints={plain(webhookEndpoints)} deliveries={plain(webhookDeliveries)} appUrl={base} />
          </Section>

          {/* ── Connect Claude (MCP) ─────────────────────────────── */}
          <Section id="connect" icon={<Plug className="size-5" />} title="ربط Claude (MCP)" desc="انسخ الرابط وحطه في Claude عشان يقدر يشتغل على المنصة.">
            <Card>
              <CardContent className="space-y-4 pt-5 sm:pt-6 text-sm">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-muted-foreground">رابط الربط — انسخه مثل ما هو</span>
                    {env.mcpToken ? <Badge variant="success">جاهز</Badge> : <Badge variant="danger">الرمز ما انحط للحين</Badge>}
                  </div>
                  <MaskedCopyField value={connectorUrl} masked={maskedConnectorUrl} />
                </div>
                <div>
                  <div className="text-xs font-medium mb-1.5">كيف تربطه</div>
                  <ol className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-decimal pr-4">
                    <li>في Claude: <span className="text-foreground">Settings → Connectors → Add custom connector</span>.</li>
                    <li>الاسم: <span className="text-foreground">NX Targeting</span>، والرابط: الصق الرابط أعلاه كاملاً.</li>
                    <li><span className="text-foreground">بدون</span> إضافة أي Header و<span className="text-foreground">بدون</span> OAuth.</li>
                    <li>اضغط Add. إن ظهر «Couldn't determine sign-in» فاضغط <span className="text-foreground">Continue anyway</span>.</li>
                    <li>لا تضغط زر Connect الأسود. المفروض يطلع مربوط على طول.</li>
                  </ol>
                </div>
                <div className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                  <p>
                    الرمز مقنّع أعلاه ({maskToken(env.mcpToken)}) — الإظهار والنسخ بضغطك فقط.
                    {mcpActivity.last ? <> آخر نشاط MCP: <b className="text-foreground">{formatDateTime(mcpActivity.last.createdAt)}</b> ({mcpActivity.last.tool}).</> : " ما فيه نشاط مسجل للحين."}
                  </p>
                  <p className="mt-1.5"><span className="font-bold text-foreground">تدوير الرمز: </span>{TOKEN_ROTATION_GUIDANCE}</p>
                </div>
                <form action={saveMcpPermissionsAction} className="space-y-3 border-t border-border pt-4">
                  <div>
                    <div className="text-sm font-bold">وش يقدر الذكاء الاصطناعي يغير</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
                      افتراضياً ممنوع على Claude تغيير ما يلي — المنع يُفرض على الخادم وكل محاولة تُسجَّل. فعّل فقط ما تريده، ويمكنك إيقافه أي وقت.
                    </p>
                  </div>
                  {(Object.keys(MCP_PERMISSION_LABELS) as (keyof typeof MCP_PERMISSION_LABELS)[]).map((key) => (
                    <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border/70 p-3 hover:border-primary/40">
                      <input type="checkbox" name={key} defaultChecked={mcpPerms[key]} className="mt-1 size-5 shrink-0 accent-[hsl(var(--primary))]" />
                      <span>
                        <span className="block text-sm font-bold">{MCP_PERMISSION_LABELS[key].label}</span>
                        <span className="block text-xs leading-relaxed text-muted-foreground">{MCP_PERMISSION_LABELS[key].desc}</span>
                      </span>
                      <Badge variant={mcpPerms[key] ? "warning" : "success"}>{mcpPerms[key] ? "مسموح" : "ممنوع"}</Badge>
                    </label>
                  ))}
                  <Button type="submit" className="min-h-11">حفظ الصلاحيات</Button>
                  {mcpActivity.guardLog.length ? (
                    <div className="rounded-xl bg-muted/40 p-3">
                      <div className="mb-1.5 text-xs font-bold">سجل الحارس (آخر {mcpActivity.guardLog.length})</div>
                      <ul className="space-y-1 text-xs text-muted-foreground">
                        {mcpActivity.guardLog.map((g: any, i: number) => (
                          <li key={i}>{formatDateTime(g.createdAt)} — {g.summary}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </form>
                <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-3">
                  الرمز مضمّن في الرابط، فعامله كسرّ. لمختبِر MCP أو curl يمكن استخدام
                  <code className="font-mono mx-1">{base}/api/mcp</code> مع ترويسة
                  <code className="font-mono mx-1" dir="ltr">Authorization: Bearer &lt;token&gt;</code>.
                </p>
              </CardContent>
            </Card>
          </Section>

          {/* ── Storage (R2) ─────────────────────────────────────── */}
          <Section id="storage" icon={<HardDrive className="size-5" />} title="حفظ الصور والمرفقات" desc="مكان حفظ صور الرسائل ومرفقاتها وروابطها.">
            <Card>
              <CardContent className="space-y-3 pt-5 sm:pt-6 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">الحالة:</span>
                  {r2Ready ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">ما انضبط للحين</Badge>}
                </div>
                {r2Ready ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">الرابط العام:</span>
                    <span dir="ltr" className="text-xs truncate">{env.r2PublicUrl}</span>
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">
                    ينقصه: <span dir="ltr" className="font-mono">{r2Missing.join("، ")}</span>
                  </p>
                )}
                <div className="border-t border-border pt-3">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Images className="size-4 text-primary" />صور الأنشطة اللي اعتمدتها ({approvedImages.length})</div>
                  <p className="mb-3 text-xs leading-relaxed text-muted-foreground">هذه فقط ما يختار منه الوكيل عبر MCP، كل صورة موسومة بنشاطها ومعتمدة منك. الصور المستعملة أدناه مرشحة فقط حتى تعتمدها بنشاطها. نشاط جديد بلا صورة معتمدة: تولد صورة بهوية الحملة وتعرض عليك قبل أول استعمال، ولا تفرض صورة نشاط آخر.</p>
                  {approvedImages.length ? (
                    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {approvedImages.map((img) => (
                        <figure key={img.url} className="min-w-0 overflow-hidden rounded-xl border border-emerald-500/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.caption} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                          <figcaption className="px-2 py-1.5 text-[11px] text-muted-foreground">
                            <span className="font-bold text-foreground">{img.activity}</span> · {img.caption}
                            <form action={removeActivityImageFormAction} className="mt-1">
                              <input type="hidden" name="url" value={img.url} />
                              <button type="submit" className="inline-flex min-h-11 items-center text-xs font-semibold text-destructive hover:underline">إزالة من السجل</button>
                            </form>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : <p className="mb-4 text-xs text-amber-700 dark:text-amber-300">لا صورة معتمدة بعد — اعتمد من المرشحة أدناه بنشاط كل صورة حتى يختار الوكيل منها.</p>}
                  <div className="mb-2 text-sm font-bold">صور استخدمناها — اعتمدها إذا تناسبك ({activityImages.length})</div>
                  {activityImages.length ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {activityImages.map((img) => (
                        <figure key={img.url} className="min-w-0 overflow-hidden rounded-xl border border-border">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.caption} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                          <figcaption className="px-2 py-1.5 text-[11px] text-muted-foreground" title={img.caption}>
                            <span className="block truncate">{img.caption} · استعملت {img.uses}</span>
                            {approvedImages.some((a) => a.url === img.url)
                              ? <span className="font-bold text-emerald-600 dark:text-emerald-400">معتمدة في السجل</span>
                              : (
                                <form action={approveActivityImageFormAction} className="mt-1 flex gap-1.5">
                                  <input type="hidden" name="url" value={img.url} />
                                  <input type="hidden" name="caption" value={img.caption} />
                                  <label className="sr-only" htmlFor={`activity-${img.url}`}>نشاط الصورة</label>
                                  <input id={`activity-${img.url}`} name="activity" required placeholder="النشاط: إنشاءات…" className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-base sm:text-xs" />
                                  <button type="submit" className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-primary px-2.5 text-xs font-bold text-primary-foreground">اعتماد</button>
                                </form>
                              )}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : <p className="text-xs text-muted-foreground">ما فيه صور أنشطة في الرسائل للحين.</p>}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2.5">
                  اضبط في البيئة: <code className="font-mono">R2_ACCOUNT_ID</code>، <code className="font-mono">R2_ACCESS_KEY_ID</code>، <code className="font-mono">R2_SECRET_ACCESS_KEY</code>، <code className="font-mono">R2_BUCKET</code>، <code className="font-mono">R2_PUBLIC_URL</code> (كلها سرّية، لا تُدار من هنا).
                </p>
              </CardContent>
            </Card>
          </Section>

          {/* ── Diagnostics & security ───────────────────────────── */}
          <Section id="tools" icon={<Stethoscope className="size-5" />} title="الاختبار والصلاحيات" desc="اختبر الربط، وشوف وش يقدر الذكاء الاصطناعي يسوي ووش ما يقدر.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Stethoscope className="size-4 text-primary" />اختبار الربط</CardTitle></CardHeader>
                <CardContent><Diagnostics /></CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />وش يقدر الذكاء الاصطناعي يسوي ووش ما يقدر</CardTitle></CardHeader>
                <CardContent>
                  <ul className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-disc pr-4">
                    <li>الذكاء الاصطناعي ما يوصل لقاعدة البيانات مباشرة.</li>
                    <li>من يقرر إن الرسالة تطلع؟ اختيارك في الحملة: «أنا أعتمد كل رسالة»، أو «الذكاء الاصطناعي يعتمد ويرسل»، أو «بحث بس، بدون رسائل». وقبل أي إرسال، المنصة تتأكد من العنوان والحدود ودليل الكلام المكتوب عن الشركة.</li>
                    <li>لا يمكن تجاوز ضوابط الإرسال عبر MCP، ولا تغيير الحدود/الوضع/الحالة/قواعد المسار إلا بإذنك أعلاه.</li>
                    <li>كل شي يسويه الذكاء الاصطناعي ينسجل.</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </Section>

          {/* ── Danger zone ──────────────────────────────────────── */}
          <Section id="sounds" icon={<Volume2 className="size-5" />} title="الأصوات والتنبيهات" desc="صوت خفيف عند الإرسال ووصول رد، وتقدر تكتمه.">
            <Card><CardContent className="pt-5 sm:pt-6"><SoundSettings /></CardContent></Card>
          </Section>

          <Section id="templates" icon={<LayoutTemplate className="size-5" />} title="قوالب الرسائل وملاحظات سابقة" desc="قوالب جاهزة للرسائل، وملاحظات تعلمناها من الشغل السابق.">
            <Card>
              <CardHeader><CardTitle>قوالب البريد</CardTitle></CardHeader>
              <CardContent>
                <TemplatesEditor initial={Array.isArray(settings.emailTemplates) ? (settings.emailTemplates as any[]) : []} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>الدروس المتراكمة</CardTitle></CardHeader>
              <CardContent>
                <LessonsEditor initial={Array.isArray(settings.learnings) ? (settings.learnings as any[]) : []} />
              </CardContent>
            </Card>
          </Section>

          <Section id="danger" icon={<Trash2 className="size-5" />} title="حذف كل البيانات" desc="حذف كل بيانات المنصة. ما تقدر ترجعها بعد الحذف." tone="danger">
            <Card className="border-destructive/30">
              <CardContent className="pt-5 sm:pt-6"><ResetData /></CardContent>
            </Card>
          </Section>
      </SettingsShell>
    </div>
  );
}
