import Link from "next/link";
import { Plug, Mail, ShieldCheck, Settings as SettingsIcon, CheckCircle2, Circle, Stethoscope, Trash2, HardDrive, Music2, MessageCircle, ArrowLeft, PenLine, Building2, Globe } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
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
import { DeliveryStopPanel } from "./delivery-stop-panel";
import { DispatcherStatusPanel } from "./dispatcher-status-panel";
import { TestDataPanel } from "./test-data-panel";
import { TemplatesEditor, LessonsEditor } from "./templates-editor";
import { SoundSettings } from "./sound-settings";
import { Volume2 } from "lucide-react";
import { LayoutTemplate, Images } from "lucide-react";
import { collectActivityImages } from "@/lib/activity-images";
import { getActivityImageRegistry } from "@/lib/services/settings";
import { approveActivityImageFormAction, removeActivityImageFormAction } from "@/lib/actions/settings";
import { settingsCompleteness, type SectionStatus } from "@/lib/saas-readiness";
import { AiProvidersPanel, ApiKeysPanel } from "./ai-access-panels";
import { getAiProviderStates, listApiKeys } from "@/lib/services/ai-access";
import { MCP_PERMISSION_GROUPS } from "@/lib/ai-providers";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "setup", label: "الربط والإعداد", group: "الأساس", icon: <SettingsIcon /> },
  { id: "business", label: "وش نبيع ولمن", group: "الأساس", icon: <Building2 /> },
  { id: "writing", label: "دليل الرسائل", group: "الأساس", icon: <PenLine /> },
  { id: "landing", label: "دليل صفحات العرض", group: "الأساس", icon: <Globe /> },
  { id: "templates", label: "قوالب الرسائل والدروس", group: "الأساس", icon: <LayoutTemplate /> },
  { id: "scheduling", label: "وقت الإرسال وحدوده", group: "الإرسال", icon: <CalendarClock /> },
  { id: "sending", label: "الإرسال والردود", group: "الإرسال", icon: <Mail /> },
  { id: "deliverability", label: "سلامة الإرسال", group: "الإرسال", icon: <ShieldCheckIcon /> },
  { id: "booking", label: "حجز الاجتماعات", group: "التواصل", icon: <CalendarClockIcon /> },
  { id: "whatsapp", label: "واتساب", group: "التواصل", icon: <MessageCircle /> },
  { id: "phone", label: "الهاتف", group: "التواصل", icon: <Phone /> },
  { id: "triggers", label: "المحفزات السعودية", group: "التواصل", icon: <Zap /> },
  { id: "connect", label: "ربط الذكاء الاصطناعي (MCP)", group: "الربط الخارجي", icon: <Plug /> },
  { id: "providers", label: "مزودو الذكاء الاصطناعي", group: "الربط الخارجي", icon: <Plug /> },
  { id: "apikeys", label: "مفاتيح API", group: "الربط الخارجي", icon: <Plug /> },
  { id: "connectors", label: "موصلات CRM", group: "الربط الخارجي", icon: <Blocks /> },
  { id: "webhooks", label: "Webhooks", group: "الربط الخارجي", icon: <Webhook /> },
  { id: "storage", label: "التخزين وصور الأنشطة", group: "الربط الخارجي", icon: <HardDrive /> },
  { id: "tools", label: "الاختبار والصلاحيات", group: "النظام", icon: <Stethoscope /> },
  { id: "sounds", label: "الأصوات والتنبيهات", group: "النظام", icon: <Volume2 /> },
  { id: "danger", label: "حذف كل البيانات", group: "النظام", icon: <Trash2 /> },
];

/** A titled settings section with an icon chip, heading, and one-line description. */
function Section({
  id,
  icon,
  title,
  desc,
  children,
  tone = "primary",
  status,
}: {
  id: string;
  icon: React.ReactNode;
  title: string;
  desc: string;
  children: React.ReactNode;
  tone?: "primary" | "danger";
  status?: SectionStatus;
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
          <h2 className="flex flex-wrap items-center gap-2 text-lg font-bold leading-tight">
            {title}
            {status && status.state !== "optional" ? (
              <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-extrabold " + (status.state === "complete"
                ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300")}>
                {status.state === "complete" ? "مكتمل" : "ناقص"}
              </span>
            ) : null}
          </h2>
          <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{desc}</p>
          {status?.state === "incomplete" ? (
            <p role="note" className="mt-1.5 rounded-[10px] border border-amber-300 bg-amber-50 px-3 py-2 text-[13px] font-medium text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
              الناقص: {status.missing}. ليش يهم: {status.why}. كمّله من نفس هالقسم تحت.
            </p>
          ) : status?.state === "optional" && status.why ? (
            <p className="mt-1 text-[13px] text-muted-foreground">{status.why}.</p>
          ) : null}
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
  const companyOptions = (companyRows as any[]).map((c) => ({ id: c.id, name: c.nameAr || c.nameEn || "عميل محتمل" }));
  const companyName = (id: string | null | undefined) => companyOptions.find((c) => c.id === id)?.name ?? null;
  const approvedImages = await getActivityImageRegistry().catch(() => []);
  const [aiProviderStates, apiKeys] = await Promise.all([getAiProviderStates().catch(() => null), listApiKeys().catch(() => [])]);
  const activityImages = collectActivityImages(await prisma.emailMessage.findMany({ where: { direction: "Outbound" }, select: { media: true, status: true, sentAt: true }, orderBy: { createdAt: "desc" }, take: 500 }));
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
    { label: "معلومات الشركة", done: !!cp.legalName, href: "#business" },
    { label: "عرض/خدمة واحدة على الأقل", done: offeringsCount > 0, href: "#business" },
    { label: "ربط الذكاء الاصطناعي عبر MCP", done: !!env.mcpToken, href: "#connect" },
    { label: "أول حملة استهداف", done: campaignCount > 0, href: "/campaigns/new" },
  ];
  const completeness = settingsCompleteness({
    companyProfileDone: !!cp.legalName,
    offeringsCount,
    emailConnected: providerReady,
    senderDone: !!effectiveFrom && !!effectiveReplyTo,
    guideDone: !!(guide as any)?.intro,
    templatesCount: Array.isArray(settings.emailTemplates) ? settings.emailTemplates.length : 0,
    campaignCount,
    mcpConnected: !!env.mcpToken,
    storageReady: r2Ready,
  });
  const doneCount = checklist.filter((i) => i.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

  return (
    <div className="animate-in">
      <PageHeader
        icon={<SettingsIcon className="size-5" />}
        title="الإعدادات"
        description="اختر قسم من القائمة. كل قسم مهمة وحدة، والتغيير ينحفظ من نفس القسم."
      />

      {/* Settings shell: NX Admin Hub-style pill nav, one section at a time */}
      <SettingsShell sections={SECTIONS.map((s) => ({ ...s, status: completeness[s.id] }))} initialId="setup">
          {/* ── Setup & integrations ─────────────────────────────── */}
          <Section id="setup" status={completeness.setup} icon={<Plug className="size-5" />} title="الربط والإعداد" desc="وش مربوط عندك، ووش باقي يحتاج إعداد.">
            {doneCount < checklist.length ? (
              <Card className="border-primary/20 bg-primary/[0.02]">
                <CardContent className="pt-5 sm:pt-6">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-sm font-bold">خطوات الإعداد</span>
                    <span className="text-[13px] font-semibold text-muted-foreground tabular-nums">{doneCount} من {checklist.length}</span>
                  </div>
                  <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {checklist.map((i, idx) => {
                      const content = (
                        <div className="flex items-center gap-2.5 text-sm">
                          {i.done ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <Circle className="size-4 text-muted-foreground shrink-0" />}
                          <span className={i.done ? "text-muted-foreground line-through" : ""}>{i.label}</span>
                          {!i.done && i.href ? <span className="ms-auto text-[13px] font-bold text-primary">كمّلها ←</span> : null}
                        </div>
                      );
                      return !i.done && i.href ? (
                        <a key={idx} href={i.href} className="flex min-h-11 items-center rounded-lg px-2 transition-colors hover:bg-accent/60">{content}</a>
                      ) : (
                        <div key={idx} className="flex min-h-11 items-center px-2">{content}</div>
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
                    { name: "واتساب", icon: MessageCircle, wa: true, badge: { v: "info", t: "يدوي افتراضياً" }, detail: "يدوي الحين: مهمة ونص جاهز ورابط wa.me", href: "/settings#whatsapp" },
                    { name: "ربط الذكاء الاصطناعي (MCP)", icon: Plug, color: "text-primary", badge: env.mcpToken ? { v: "success", t: "جاهز" } : { v: "danger", t: "غير مُعد" }, detail: "الموصّل في بطاقة «ربط الذكاء الاصطناعي»" },
                    { name: "حفظ الصور والمرفقات", icon: HardDrive, badge: r2Ready ? { v: "success", t: "متّصل" } : { v: "muted", t: "ما انضبط للحين" }, detail: r2Ready ? "جاهز للصور والمرفقات" : "أضف مفاتيح R2" },
                  ].map((it: any) => {
                    const Icon = it.icon;
                    const body = (
                      <div className={`flex min-h-11 items-center gap-3 rounded-xl border border-border/70 p-3 h-full ${it.href ? "transition-colors hover:border-primary/40 hover:bg-accent/30" : ""}`}>
                        <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted ${it.color ?? ""}`} style={it.wa ? { color: "#25d366" } : undefined}>
                          <Icon className="size-5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-semibold truncate">{it.name}</div>
                          <div className="text-[13px] text-muted-foreground truncate">{it.detail}</div>
                        </div>
                        <Badge variant={it.badge.v}>{it.badge.t}</Badge>
                        {it.href ? <ArrowLeft className="size-4 text-muted-foreground shrink-0" /> : null}
                      </div>
                    );
                    return it.href ? <Link key={it.name} href={it.href} className="block">{body}</Link> : <div key={it.name}>{body}</div>;
                  })}
                </div>
              </CardContent>
            </Card>
            <HealthPanel />
          </Section>

          {/* ── Readiness/health (Wave 5) — inside setup section ── */}

          {/* ── Business knowledge ───────────────────────────────── */}
          <Section id="business" status={completeness.business} icon={<Building2 className="size-5" />} title="وش نبيع ولمن" desc="معلومات شركتنا وخدماتنا ومنتجاتنا وكيف نشتغل. الذكاء الاصطناعي يقرأها قبل اختيار العميل المحتمل وكتابة الرسالة.">
            <SettingsForm settings={settings} />
          </Section>

          {/* ── Message writing guide (MCP-enforced rules engine) ──────── */}
          <Section id="writing" status={completeness.writing} icon={<PenLine className="size-5" />} title="دليل الرسائل" desc="القواعد اللي يمشي عليها الذكاء الاصطناعي قبل ما يكتب أي رسالة.">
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
          <Section id="landing" status={completeness.landing} icon={<Globe className="size-5" />} title="دليل تصميم صفحات العرض" desc="القواعد اللي يمشي عليها الذكاء الاصطناعي قبل ما يصمم أو ينشر صفحة هبوط.">
            <GuideEditor
              initial={landingGuide}
              save={saveLandingGuideAction}
              restore={restoreLandingGuideVersionAction}
              noun="تصميم صفحات هبوط"
              toolName="get_landing_guide"
            />
          </Section>

          <Section id="templates" status={completeness.templates} icon={<LayoutTemplate className="size-5" />} title="قوالب الرسائل والدروس" desc="قوالب مرجعية يقرأها الذكاء الاصطناعي قبل الكتابة، ودروس مقترحة من النتائج ما تنطبق إلا باعتمادك.">
            <Card>
              <CardHeader><CardTitle>قوالب الرسائل المرجعية</CardTitle></CardHeader>
              <CardContent>
                <TemplatesEditor initial={Array.isArray(settings.emailTemplates) ? (settings.emailTemplates as any[]) : []} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>الدروس المقترحة والمعتمدة</CardTitle></CardHeader>
              <CardContent>
                <LessonsEditor initial={Array.isArray(settings.learnings) ? (settings.learnings as any[]) : []} />
              </CardContent>
            </Card>
          </Section>

          {/* ── Scheduling & auto-send (Wave 2) ──────────────────── */}
          <Section id="scheduling" status={completeness.scheduling} icon={<CalendarClock className="size-5" />} title="وقت الإرسال وحدوده" desc="هذي الإعدادات تمشي على كل الحملات، إلا إذا غيرتها داخل حملة معينة.">
            <DispatcherStatusPanel />
            <SchedulingForm cfg={scheduling} />
          </Section>

          {/* ── Sending & replies ────────────────────────────────── */}
          <Section id="sending" status={completeness.sending} icon={<Mail className="size-5" />} title="الإرسال والردود" desc="من أي بريد نرسل، ووين توصل الردود، وشكل التوقيع.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />Resend — الإرسال والاستقبال</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-muted-foreground">الحالة:</span>
                    {providerReady ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">ما انضبط للحين</Badge>}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-muted-foreground">نرسل من:</span>
                      <span dir="ltr" className="text-[13px]">{effectiveFrom || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[13px] text-muted-foreground">الردود توصل إلى:</span>
                      <span dir="ltr" className="text-[13px]">{effectiveReplyTo || "—"}</span>
                    </div>
                  </div>
                  <form action={saveResendFromAction} className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground">بريد الإرسال</label>
                      <Input name="from" defaultValue={rs.from ?? ""} dir="ltr" placeholder="شركتنا <sales@example.com>" disabled={!!env.resendFrom} className="text-[13px]" />
                      {env.resendFrom ? <p className="text-[13px] text-muted-foreground">محطوط من إعدادات الخادم (RESEND_FROM)، ما يتغير من هنا.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground">بريد الردود — ردود العملاء توصل هنا</label>
                      <Input name="replyTo" defaultValue={rs.replyTo ?? ""} dir="ltr" placeholder="sales@example.com" disabled={!!env.resendReplyTo} className="text-[13px]" />
                      {env.resendReplyTo ? <p className="text-[13px] text-muted-foreground">مضبوط من RESEND_REPLY_TO.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground">نطاق الإرسال الموثق في Resend</label>
                      <Input name="sendingDomain" defaultValue={(rs as any).sendingDomain ?? ""} dir="ltr" placeholder="example.com" className="text-[13px]" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground">نطاق استقبال الردود</label>
                      <Input name="replyDomain" defaultValue={(rs as any).replyDomain ?? ""} dir="ltr" placeholder="reply.example.com" className="text-[13px]" />
                      <p className="text-[13px] text-muted-foreground">عند ضبطه، كل رسالة تحصل على عنوان ردّ فريد <code className="font-mono">r-…@{(rs as any).replyDomain || "reply.example.com"}</code> يربط الردّ بالفرصة.</p>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[13px] text-muted-foreground">ارسل نسخة من كل رد إلى</label>
                      <Input name="forwardEmail" defaultValue={(rs as any).forwardEmail ?? ""} dir="ltr" placeholder="founder@example.com" className="text-[13px]" />
                    </div>
                    <Button type="submit" size="sm" variant="secondary">حفظ</Button>
                  </form>
                  <details className="border-t border-border pt-1"><summary className="flex min-h-11 cursor-pointer list-none items-center text-[13px] font-bold text-primary [&::-webkit-details-marker]:hidden">المفتاح والـ Webhook</summary><p className="pb-2 text-[13px] leading-relaxed text-muted-foreground">المفتاح يضبط عبر <code className="font-mono">RESEND_API_KEY</code> في البيئة (سرّي، ما يدار من هنا). وجّه Webhook التسليم إلى <code className="font-mono">/api/webhooks/resend</code>.</p></details>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />توقيع الرسائل</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <p className="text-[13px] text-muted-foreground leading-relaxed">ينحط تحت كل رسالة من نفسه، عشان التوقيع يكون واحد دايم.</p>
                  <form action={saveSignatureAction} className="space-y-2.5">
                    <label className="flex items-center gap-2 text-[13px] cursor-pointer">
                      <input type="checkbox" name="enabled" defaultChecked={signature.enabled} className="size-4 accent-[hsl(var(--primary))]" />
                      تفعيل التوقيع التلقائي
                    </label>
                    <div className="space-y-1"><label className="text-[13px] text-muted-foreground">الختام</label><Input name="closing" defaultValue={signature.closing} placeholder="مع التحية،" className="text-[13px]" /></div>
                    <div className="space-y-1"><label className="text-[13px] text-muted-foreground">اسم الفريق</label><Input name="team" defaultValue={signature.team} placeholder="فريق شركتنا" className="text-[13px]" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><label className="text-[13px] text-muted-foreground">كلمة قبل رقم التواصل</label><Input name="contactLabel" defaultValue={signature.contactLabel} placeholder="للاستفسار والتواصل" className="text-[13px]" /></div>
                      <div className="space-y-1"><label className="text-[13px] text-muted-foreground">رقم التواصل</label><Input name="phone" defaultValue={signature.phone} dir="ltr" placeholder="05xxxxxxxx" className="text-[13px]" /></div>
                    </div>
                    <div className="space-y-1"><label className="text-[13px] text-muted-foreground">الاسم التجاري</label><Input name="brand" defaultValue={signature.brand} dir="ltr" placeholder="اسم شركتنا التجاري" className="text-[13px]" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><label className="text-[13px] text-muted-foreground">البريد</label><Input name="email" defaultValue={signature.email} dir="ltr" placeholder="info@example.com" className="text-[13px]" /></div>
                      <div className="space-y-1"><label className="text-[13px] text-muted-foreground">الموقع</label><Input name="website" defaultValue={signature.website} dir="ltr" placeholder="www.example.com" className="text-[13px]" /></div>
                    </div>
                    <Button type="submit" size="sm" variant="secondary">حفظ التوقيع</Button>
                  </form>
                  <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-[13px] leading-relaxed">
                    <span className="text-muted-foreground">ردود العملاء تصل إلى: </span>
                    <span dir="ltr" className="font-medium">{effectiveReplyTo || "— لم يُحدَّد Reply-To (اضبطه في بطاقة Resend أعلاه)"}</span>
                  </div>
                </CardContent>
              </Card>
            </div>

            <p className="text-[13px] leading-relaxed text-muted-foreground">
              أرقام الارتداد والشكاوى وفحص النطاق في قسم <a href="#deliverability" className="font-bold text-primary hover:underline">سلامة الإرسال</a>.
            </p>
          </Section>

          {/* ── Deliverability center ─────────────────────────────── */}
          <Section id="deliverability" status={completeness.deliverability} icon={<ShieldCheckIcon className="size-5" />} title="سلامة الإرسال" desc="إعدادات إيقاف الإرسال إذا ارتفعت الرسائل المرتدة أو الشكاوى، وأرقام التسليم، وفحص نطاق الإرسال.">
            <DeliveryStopPanel cfg={scheduling} />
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

          {/* ── Booking ───────────────────────────────────────────── */}
          <Section id="booking" status={completeness.booking} icon={<CalendarClockIcon className="size-5" />} title="حجز الاجتماعات" desc="صفحة حجز عامة بمواعيد حقيقية من دوامك — الحجز ينشئ مهمة تذكير وإشعاراً، وبدون بريد تأكيد تلقائي.">
            {bookingSettings ? (
              <BookingSettingsPanel settings={plain(bookingSettings)} bookings={plain(bookings)} appUrl={base} />
            ) : (
              <Card><CardContent className="pt-5 text-sm text-muted-foreground">تعذّر جلب إعدادات الحجز — حدّث الصفحة وحاول مرة ثانية.</CardContent></Card>
            )}
          </Section>

          {/* ── WhatsApp ──────────────────────────────────────────── */}
          <Section id="whatsapp" status={completeness.whatsapp} icon={<MessageCircle className="size-5" />} title="واتساب" desc="يدوي افتراضياً بمهمة ونص جاهز ورابط wa.me يعمل الآن. المزود (Meta أساسي بحساب شركتنا، و360dialog بديل) معطّل ولا يتفعل إلا بقرارك وبيانات حسابك.">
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
          <Section id="phone" status={completeness.phone} icon={<Phone className="size-5" />} title="الهاتف" desc="إعدادات مزود الهاتف واختباره، وتسجيل مكالماتك بنتيجتها ومتابعتها وملخصها وتفريغها على الخط الزمني.">
            <PhonePanel
              connector={plain((connectors as any[]).find((c) => c.provider === "phone") ?? null)}
              calls={plain((callLogs as any[]).map((c) => ({ ...c, companyName: companyName(c.companyId) })))}
              companies={companyOptions}
            />
          </Section>

          {/* ── Saudi triggers ────────────────────────────────────── */}
          <Section id="triggers" status={completeness.triggers} icon={<Zap className="size-5" />} title="المحفزات السعودية" desc="قواعد تراقب انتهاء سجل أو ترخيص أو فرعاً جديداً على حقائق محفوظة عندنا — مصدر كل قاعدة وحدث مكتوب صراحة: موجودة في المنصة، إدخال يدوي، أو Webhook وارد.">
            <TriggersPanel
              rules={plain(triggerRules)}
              events={plain((triggerEvents as any[]).map((e) => ({ ...e, companyName: companyName(e.companyId) ?? "عميل محتمل" })))}
              companies={companyOptions}
            />
          </Section>

          {/* ── Connect Claude (MCP) ─────────────────────────────── */}
          <Section id="connect" status={completeness.connect} icon={<Plug className="size-5" />} title="ربط الذكاء الاصطناعي (MCP)" desc="اربط أي مساعد ذكاء اصطناعي يدعم MCP — Claude أو ChatGPT أو غيرهما — بنفس الأدوات والصلاحيات. المنصة تشتغل كاملة بدونه.">
            <Card>
              <CardContent className="space-y-4 pt-5 sm:pt-6 text-sm">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[13px] text-muted-foreground">رابط الربط — انسخه مثل ما هو</span>
                    {env.mcpToken ? <Badge variant="success">جاهز</Badge> : <Badge variant="danger">الرمز ما انحط للحين</Badge>}
                  </div>
                  <MaskedCopyField value={connectorUrl} masked={maskedConnectorUrl} />
                </div>
                <div className="space-y-3">
                  <p className="text-[13px] leading-relaxed text-muted-foreground">
                    أي عميل MCP يشتغل بنفس الرابط والأدوات والصلاحيات، مهما كان المزود.
                    الصق رابط الخادم في إعدادات الموصلات عند عميلك، بدون Header وبدون OAuth.
                  </p>
                  <div className="grid gap-2 sm:grid-cols-3">
                    {MCP_PERMISSION_GROUPS.map((g) => (
                      <div key={g.key} className="rounded-[10px] border border-border p-3">
                        <b className="text-sm">{g.label}</b>
                        <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">{g.desc}</p>
                      </div>
                    ))}
                  </div>
                  <details>
                    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-bold text-primary [&::-webkit-details-marker]:hidden">تعليمات الربط لكل عميل<span aria-hidden className="text-muted-foreground">▾</span></summary>
                    <div className="space-y-3 text-[13px] leading-relaxed text-muted-foreground">
                      <p><b className="text-foreground">Claude:</b> Settings ← Connectors ← Add custom connector، الاسم iSales، والصق الرابط كاملاً. إن ظهر «Couldn&apos;t determine sign-in» اضغط Continue anyway، ولا تضغط زر Connect الأسود.</p>
                      <p><b className="text-foreground">ChatGPT:</b> الإعدادات ← الموصلات ← إضافة خادم MCP، والصق نفس الرابط. الأدوات والصلاحيات نفسها بالضبط.</p>
                      <p><b className="text-foreground">أي عميل MCP ثاني:</b> أضف خادم MCP برابط HTTP والصق الرابط. ما يحتاج أي إعداد إضافي من المنصة.</p>
                    </div>
                  </details>
                </div>
                <div className="border-t border-border pt-3 text-[13px] leading-relaxed text-muted-foreground">
                  <p>
                    الرمز مقنّع أعلاه ({maskToken(env.mcpToken)}) — الإظهار والنسخ بضغطك فقط.
                    {mcpActivity.last ? <> آخر نشاط MCP: <b className="text-foreground">{formatDateTime(mcpActivity.last.createdAt)}</b> ({mcpActivity.last.tool}).</> : " ما فيه نشاط مسجل للحين."}
                  </p>
                  <p className="mt-1.5"><span className="font-bold text-foreground">تدوير الرمز: </span>{TOKEN_ROTATION_GUIDANCE}</p>
                </div>
                <form action={saveMcpPermissionsAction} className="space-y-3 border-t border-border pt-4">
                  <div>
                    <div className="text-sm font-bold">وش يقدر الذكاء الاصطناعي يغير</div>
                    <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground">
                      افتراضياً ممنوع على الذكاء الاصطناعي تغيير ما يلي — المنع يُفرض على الخادم وكل محاولة تُسجَّل. فعّل فقط ما تريده، ويمكنك إيقافه أي وقت.
                    </p>
                  </div>
                  {(Object.keys(MCP_PERMISSION_LABELS) as (keyof typeof MCP_PERMISSION_LABELS)[]).map((key) => (
                    <label key={key} className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-border/70 p-3 hover:border-primary/40">
                      <input type="checkbox" name={key} defaultChecked={mcpPerms[key]} className="mt-1 size-5 shrink-0 accent-[hsl(var(--primary))]" />
                      <span>
                        <span className="block text-sm font-bold">{MCP_PERMISSION_LABELS[key].label}</span>
                        <span className="block text-[13px] leading-relaxed text-muted-foreground">{MCP_PERMISSION_LABELS[key].desc}</span>
                      </span>
                      <Badge variant={mcpPerms[key] ? "warning" : "success"}>{mcpPerms[key] ? "مسموح" : "ممنوع"}</Badge>
                    </label>
                  ))}
                  <Button type="submit" className="min-h-11">حفظ الصلاحيات</Button>
                  {mcpActivity.guardLog.length ? (
                    <details className="rounded-xl bg-muted/40 px-3 py-1">
                      <summary className="flex min-h-11 cursor-pointer list-none items-center text-[13px] font-bold [&::-webkit-details-marker]:hidden">سجل محاولات التغيير الممنوعة (آخر {mcpActivity.guardLog.length})</summary>
                      <ul className="space-y-1 text-[13px] text-muted-foreground">
                        {mcpActivity.guardLog.map((g: any, i: number) => (
                          <li key={i}>{formatDateTime(g.createdAt)} — {g.summary}</li>
                        ))}
                      </ul>
                    </details>
                  ) : null}
                </form>
              </CardContent>
            </Card>
          </Section>

          <Section id="providers" status={completeness.providers} icon={<Plug className="size-5" />} title="مزودو الذكاء الاصطناعي" desc="مفاتيح Anthropic وOpenAI من حسابك، اختيارية ومعطلة افتراضياً. المنصة تشتغل بدونها.">
            {aiProviderStates ? <AiProvidersPanel states={aiProviderStates} /> : null}
          </Section>

          <Section id="apikeys" status={completeness.apikeys} icon={<Plug className="size-5" />} title="مفاتيح API" desc="مفاتيح لأنظمتك الثانية توصل للمنصة برمجياً، بصلاحيات قراءة وكتابة وإرسال وحد طلبات واضح.">
            <ApiKeysPanel keys={apiKeys as any[]} />
          </Section>

          {/* ── CRM connectors ────────────────────────────────────── */}
          <Section id="connectors" status={completeness.connectors} icon={<Blocks className="size-5" />} title="موصلات CRM" desc="Brevo وHubSpot وZoho — وضع تجريبي واضح بلا مفاتيح، ومزامنة للمهتمين فقط (ساخن ودافئ) عند التفعيل بمفتاحك.">
            <ConnectorsPanel connectors={plain(connectors)} />
          </Section>

          {/* ── Webhooks ──────────────────────────────────────────── */}
          <Section id="webhooks" status={completeness.webhooks} icon={<Webhook className="size-5" />} title="Webhooks" desc="نقاط صادرة موقّعة بسجل تسليم وإعادة محاولة، وWebhook وارد موقّع موثق بأمثلة جاهزة للنسخ.">
            <WebhooksPanel endpoints={plain(webhookEndpoints)} deliveries={plain(webhookDeliveries)} appUrl={base} />
          </Section>

          {/* ── Storage (R2) ─────────────────────────────────────── */}
          <Section id="storage" status={completeness.storage} icon={<HardDrive className="size-5" />} title="التخزين وصور الأنشطة" desc="مكان حفظ صور الرسائل ومرفقاتها وروابطها.">
            <Card>
              <CardContent className="space-y-3 pt-5 sm:pt-6 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] text-muted-foreground">الحالة:</span>
                  {r2Ready ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">ما انضبط للحين</Badge>}
                </div>
                {r2Ready ? (
                  <div className="flex items-center gap-2">
                    <span className="text-[13px] text-muted-foreground">الرابط العام:</span>
                    <span dir="ltr" className="text-[13px] truncate">{env.r2PublicUrl}</span>
                  </div>
                ) : (
                  <p className="text-[13px] text-muted-foreground">
                    ينقصه: <span dir="ltr" className="font-mono">{r2Missing.join("، ")}</span>
                  </p>
                )}
                <div className="border-t border-border pt-3">
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Images className="size-4 text-primary" />صور الأنشطة اللي اعتمدتها ({approvedImages.length})</div>
                  <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">هذه فقط ما يختار منه الوكيل عبر MCP، كل صورة موسومة بنشاطها ومعتمدة منك. الصور المستعملة أدناه مرشحة فقط حتى تعتمدها بنشاطها. نشاط جديد بلا صورة معتمدة: تولد صورة بهوية الحملة وتعرض عليك قبل أول استعمال، ولا تفرض صورة نشاط آخر.</p>
                  {approvedImages.length ? (
                    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {approvedImages.map((img) => (
                        <figure key={img.url} className="min-w-0 overflow-hidden rounded-xl border border-emerald-500/40">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.caption} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                          <figcaption className="px-2 py-1.5 text-[13px] text-muted-foreground">
                            <span className="font-bold text-foreground">{img.activity}</span> · {img.caption}
                            <form action={removeActivityImageFormAction} className="mt-1">
                              <input type="hidden" name="url" value={img.url} />
                              <button type="submit" className="inline-flex min-h-11 items-center text-[13px] font-semibold text-destructive hover:underline">إزالة من السجل</button>
                            </form>
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : <p className="mb-4 text-[13px] text-amber-700 dark:text-amber-300">لا صورة معتمدة بعد — اعتمد من المرشحة أدناه بنشاط كل صورة حتى يختار الوكيل منها.</p>}
                  <div className="mb-2 text-sm font-bold">صور مرشحة غير معتمدة — استُعملت قبل سجل الاعتماد، اعتمدها بنشاطها إذا تناسبك ({activityImages.length})</div>
                  <p className="mb-2 text-[13px] leading-relaxed text-muted-foreground">الاستعمال مو اعتماد: صورة انرسلت فعلياً لعملاء قبل ما يوجد سجل اعتماد تظهر هنا بحالتها الصحيحة «غير معتمدة» مع عدد مرات إرسالها، وما يعاد استعمالها إلا بعد اعتمادك. ما اعتمدنا أي صورة نيابة عنك.</p>
                  {activityImages.length ? (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {activityImages.map((img) => (
                        <figure key={img.url} className="min-w-0 overflow-hidden rounded-xl border border-border">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={img.url} alt={img.caption} loading="lazy" className="aspect-[16/10] w-full object-cover" />
                          <figcaption className="px-2 py-1.5 text-[13px] text-muted-foreground" title={img.caption}>
                            <span className="block truncate">{img.caption} · انرسلت {img.sentUses} · في مسودات {img.draftUses}</span>
                            {approvedImages.some((a) => a.url === img.url)
                              ? <span className="font-bold text-emerald-600 dark:text-emerald-400">معتمدة في السجل</span>
                              : (
                                <form action={approveActivityImageFormAction} className="mt-1 flex gap-1.5">
                                  <input type="hidden" name="url" value={img.url} />
                                  <input type="hidden" name="caption" value={img.caption} />
                                  <label className="sr-only" htmlFor={`activity-${img.url}`}>نشاط الصورة</label>
                                  <input id={`activity-${img.url}`} name="activity" required placeholder="النشاط: إنشاءات…" className="h-11 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-base sm:text-[13px]" />
                                  <button type="submit" className="inline-flex min-h-11 shrink-0 items-center rounded-lg bg-primary px-2.5 text-[13px] font-bold text-primary-foreground">اعتماد</button>
                                </form>
                              )}
                          </figcaption>
                        </figure>
                      ))}
                    </div>
                  ) : <p className="text-[13px] text-muted-foreground">ما فيه صور أنشطة في الرسائل للحين.</p>}
                </div>
                <details><summary className="flex min-h-11 cursor-pointer list-none items-center text-[13px] font-bold text-primary [&::-webkit-details-marker]:hidden">مفاتيح البيئة المطلوبة</summary><p className="pb-2 text-[13px] leading-relaxed text-muted-foreground">اضبط في البيئة: <code className="font-mono">R2_ACCOUNT_ID</code>، <code className="font-mono">R2_ACCESS_KEY_ID</code>، <code className="font-mono">R2_SECRET_ACCESS_KEY</code>، <code className="font-mono">R2_BUCKET</code>، <code className="font-mono">R2_PUBLIC_URL</code> (سرّية، ما تدار من هنا).</p></details>
              </CardContent>
            </Card>
          </Section>

          {/* ── Diagnostics & security ───────────────────────────── */}
          <Section id="tools" status={completeness.tools} icon={<Stethoscope className="size-5" />} title="الاختبار والصلاحيات" desc="اختبر الربط، وشوف وش يقدر الذكاء الاصطناعي يسوي ووش ما يقدر.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Stethoscope className="size-4 text-primary" />اختبار الربط</CardTitle></CardHeader>
                <CardContent><Diagnostics /></CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />وش يقدر الذكاء الاصطناعي يسوي ووش ما يقدر</CardTitle></CardHeader>
                <CardContent>
                  <ul className="text-[13px] text-muted-foreground space-y-1.5 leading-relaxed list-disc pr-4">
                    <li>الذكاء الاصطناعي ما يوصل لقاعدة البيانات مباشرة.</li>
                    <li>من يقرر إن الرسالة تطلع؟ اختيارك في الحملة: «أنا أعتمد كل رسالة»، أو «الذكاء الاصطناعي يعتمد ويرسل»، أو «بحث بس، بدون رسائل». وقبل أي إرسال، المنصة تتأكد من العنوان والحدود ودليل الكلام المكتوب عن العميل المحتمل.</li>
                    <li>لا يمكن تجاوز ضوابط الإرسال عبر MCP، ولا تغيير الحدود/الوضع/الحالة/قواعد المسار إلا بإذنك أعلاه.</li>
                    <li>كل شي يسويه الذكاء الاصطناعي ينسجل.</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </Section>

          {/* ── Danger zone ──────────────────────────────────────── */}
          <Section id="sounds" status={completeness.sounds} icon={<Volume2 className="size-5" />} title="الأصوات والتنبيهات" desc="صوت خفيف عند الإرسال ووصول رد، وتقدر تكتمه.">
            <Card><CardContent className="pt-5 sm:pt-6"><SoundSettings /></CardContent></Card>
          </Section>

          <Section id="danger" status={completeness.danger} icon={<Trash2 className="size-5" />} title="حذف كل البيانات" desc="حذف كل بيانات المنصة. ما تقدر ترجعها بعد الحذف." tone="danger">
            <Card className="border-destructive/30">
              <CardContent className="pt-5 sm:pt-6"><ResetData /></CardContent>
            </Card>
          </Section>
      </SettingsShell>
    </div>
  );
}
