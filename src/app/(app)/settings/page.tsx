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
import { TemplatesEditor, LessonsEditor } from "./templates-editor";
import { SoundSettings } from "./sound-settings";
import { Volume2 } from "lucide-react";
import { LayoutTemplate, Images } from "lucide-react";
import { collectActivityImages } from "@/lib/activity-images";
import { getActivityImageRegistry } from "@/lib/services/settings";
import { approveActivityImageFormAction, removeActivityImageFormAction } from "@/lib/actions/settings";

export const dynamic = "force-dynamic";

const SECTIONS = [
  { id: "setup", label: "الإعداد والتكاملات", icon: <SettingsIcon /> },
  { id: "scheduling", label: "الجدولة والإرسال الآلي", icon: <CalendarClock /> },
  { id: "business", label: "المعرفة التجارية", icon: <Building2 /> },
  { id: "writing", label: "دليل الرسائل", icon: <PenLine /> },
  { id: "landing", label: "دليل الهبوط", icon: <Globe /> },
  { id: "sending", label: "الإرسال والردود", icon: <Mail /> },
  { id: "connect", label: "ربط Claude", icon: <Plug /> },
  { id: "storage", label: "التخزين وصور الأنشطة", icon: <HardDrive /> },
  { id: "tools", label: "الاختبار والأمان", icon: <Stethoscope /> },
  { id: "sounds", label: "الأصوات والتنبيهات", icon: <Volume2 /> },
  { id: "templates", label: "القوالب والدروس", icon: <LayoutTemplate /> },
  { id: "danger", label: "منطقة الخطر", icon: <Trash2 /> },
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
              <h1 className="text-2xl font-extrabold leading-tight">الإعدادات والمعرفة التجارية</h1>
              <p className="mt-0.5 max-w-xl text-[13px] text-white/80">المصدر الذي يقرأ منه Claude معلومات NX وسياساتها وحدودها — حدّثها لتوجيه عمله.</p>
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
              <div className="font-bold">اكتمال الإعداد</div>
              <div className="text-white/75 tabular-nums">{doneCount} من {checklist.length} خطوات</div>
            </div>
          </div>
        </div>
      </div>

      <LiveStatusPanel />

      {/* Settings shell: NX Admin Hub-style pill nav, one section at a time */}
      <SettingsShell sections={SECTIONS} initialId="setup">
          {/* ── Setup & integrations ─────────────────────────────── */}
          <Section id="setup" icon={<Plug className="size-5" />} title="الإعداد والتكاملات" desc="حالة القنوات التي تربطها بحسابك، وخطوات الإعداد الأولي.">
            {doneCount < checklist.length ? (
              <Card className="border-primary/20 bg-primary/[0.02]">
                <CardContent className="pt-5 sm:pt-6">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-sm font-bold">قائمة الإعداد الأولي</span>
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
              <CardHeader><CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />التكاملات والقنوات</CardTitle></CardHeader>
              <CardContent>
                <div className="grid sm:grid-cols-2 gap-3">
                  {[
                    { name: "بريد الإرسال (Resend)", icon: Mail, color: "text-primary", badge: providerReady ? { v: "success", t: "متّصل" } : { v: "danger", t: "غير مهيأ" }, detail: providerReady ? effectiveFrom || "جاهز للإرسال" : "أضف RESEND_API_KEY" },
                    { name: "تيك توك", icon: Music2, wa: false, badge: tiktok.connected ? { v: "success", t: "مربوط" } : { v: "muted", t: tiktok.configured ? "غير مربوط" : "غير مهيأ" }, detail: tiktok.connected ? tiktok.nickname || "حساب مربوط" : "اربط من صفحة TikTok", href: "/social" },
                    { name: "واتساب", icon: MessageCircle, wa: true, badge: { v: "info", t: "يدوي" }, detail: "wa.me يدوي — الإرسال الآلي عبر Business API لاحقاً" },
                    { name: "ربط Claude (MCP)", icon: Plug, color: "text-primary", badge: env.mcpToken ? { v: "success", t: "جاهز" } : { v: "danger", t: "غير مُعد" }, detail: "الموصّل في بطاقة «ربط Claude»" },
                    { name: "تخزين الوسائط (R2)", icon: HardDrive, badge: r2Ready ? { v: "success", t: "متّصل" } : { v: "muted", t: "غير مهيأ" }, detail: r2Ready ? "جاهز للصور والمرفقات" : "أضف مفاتيح R2" },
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
          <Section id="scheduling" icon={<CalendarClock className="size-5" />} title="الجدولة والإرسال الآلي" desc="القيم العامة الافتراضية لكل الحملات: المفتاح الرئيسي، الأيام والنافذة، الحدود، التهدئة، الاستئناف، الردود، والجماعي. الحملة ترث أو تخصص.">
            <SchedulingForm cfg={scheduling} />
          </Section>

          {/* ── Business knowledge ───────────────────────────────── */}
          <Section id="business" icon={<Building2 className="size-5" />} title="المعرفة التجارية" desc="هوية NX وعروضها وسياساتها وحدودها — الأساس الذي يبني عليه Claude كل استهداف ورسالة.">
            <SettingsForm settings={settings} />
          </Section>

          {/* ── Message writing guide (MCP-enforced rules engine) ──────── */}
          <Section id="writing" icon={<PenLine className="size-5" />} title="دليل صياغة الرسائل" desc="القواعد المُلزِمة لكل رسالة بريد وواتساب يكتبها Claude — إلزامي / موصى به / ممنوع، مُصدَّرة، يقرؤها قبل كل مسودة.">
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
          <Section id="landing" icon={<Globe className="size-5" />} title="دليل تصميم صفحات الهبوط" desc="القواعد المُلزِمة لكل صفحة هبوط يصمّمها Claude — بنية، مصداقية، هوية، SEO، أداء. يقرؤها قبل إنشاء أو نشر أي صفحة.">
            <GuideEditor
              initial={landingGuide}
              save={saveLandingGuideAction}
              restore={restoreLandingGuideVersionAction}
              noun="تصميم صفحات هبوط"
              toolName="get_landing_guide"
            />
          </Section>

          {/* ── Sending & replies ────────────────────────────────── */}
          <Section id="sending" icon={<Mail className="size-5" />} title="الإرسال والردود" desc="مزوّد البريد، عنوان الإرسال والردّ، توجيه ردود العملاء، والتوقيع الموحّد.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />Resend — الإرسال والاستقبال</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">الحالة:</span>
                    {providerReady ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">غير مهيأ</Badge>}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">المُرسِل الفعّال:</span>
                      <span dir="ltr" className="text-xs">{effectiveFrom || "—"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">عنوان الردّ الفعّال:</span>
                      <span dir="ltr" className="text-xs">{effectiveReplyTo || "—"}</span>
                    </div>
                  </div>
                  <form action={saveResendFromAction} className="space-y-2">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">عنوان المُرسِل (From)</label>
                      <Input name="from" defaultValue={rs.from ?? ""} dir="ltr" placeholder="NX <sales@nx.sa>" disabled={!!env.resendFrom} className="text-xs" />
                      {env.resendFrom ? <p className="text-xs text-muted-foreground">مضبوط من RESEND_FROM.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">عنوان الردّ (Reply-To) — إليه تصل ردود العملاء</label>
                      <Input name="replyTo" defaultValue={rs.replyTo ?? ""} dir="ltr" placeholder="sales@nx.sa" disabled={!!env.resendReplyTo} className="text-xs" />
                      {env.resendReplyTo ? <p className="text-xs text-muted-foreground">مضبوط من RESEND_REPLY_TO.</p> : null}
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">نطاق الإرسال — النطاق الموثّق في Resend (للـSPF/DKIM)</label>
                      <Input name="sendingDomain" defaultValue={(rs as any).sendingDomain ?? ""} dir="ltr" placeholder="nx.sa" className="text-xs" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">نطاق استقبال الردود — نطاق فرعي بسجلات MX في Resend</label>
                      <Input name="replyDomain" defaultValue={(rs as any).replyDomain ?? ""} dir="ltr" placeholder="reply.nx.sa" className="text-xs" />
                      <p className="text-xs text-muted-foreground">عند ضبطه، كل رسالة تحصل على عنوان ردّ فريد <code className="font-mono">r-…@{(rs as any).replyDomain || "reply.nx.sa"}</code> يربط الردّ بالفرصة.</p>
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">توجيه نسخة من كل ردّ إلى (بريد المؤسس)</label>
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
                  <p className="text-xs text-muted-foreground leading-relaxed">تضيفه المنصة تلقائياً في نهاية كل رسالة — موحّد واحترافي بدل أن يكتب Claude توقيعاً مختلفاً في كل مسودّة.</p>
                  <form action={saveSignatureAction} className="space-y-2.5">
                    <label className="flex items-center gap-2 text-xs cursor-pointer">
                      <input type="checkbox" name="enabled" defaultChecked={signature.enabled} className="size-4 accent-[hsl(var(--primary))]" />
                      تفعيل التوقيع التلقائي
                    </label>
                    <div className="space-y-1"><label className="text-xs text-muted-foreground">الختام</label><Input name="closing" defaultValue={signature.closing} placeholder="مع التحية،" className="text-xs" /></div>
                    <div className="space-y-1"><label className="text-xs text-muted-foreground">اسم الفريق</label><Input name="team" defaultValue={signature.team} placeholder="فريق إن إكس سولوشنز" className="text-xs" /></div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1"><label className="text-xs text-muted-foreground">تسمية التواصل</label><Input name="contactLabel" defaultValue={signature.contactLabel} placeholder="للاستفسار والتواصل" className="text-xs" /></div>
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

            {/* DNS setup guide (sending + receiving) */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Globe className="size-4 text-primary" />نطاقات Resend وسجلات DNS</CardTitle>
              </CardHeader>
              <CardContent>
                <ResendDomains sendingDomain={(rs as any).sendingDomain} replyDomain={(rs as any).replyDomain} />
              </CardContent>
            </Card>
          </Section>

          {/* ── Connect Claude (MCP) ─────────────────────────────── */}
          <Section id="connect" icon={<Plug className="size-5" />} title="ربط Claude (MCP)" desc="الموصّل الذي يمنح Claude أدوات المنصة — انسخ الرابط وأضِفه كموصّل مخصّص في Claude.">
            <Card>
              <CardContent className="space-y-4 pt-5 sm:pt-6 text-sm">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs text-muted-foreground">رابط الموصّل (انسخه كما هو)</span>
                    {env.mcpToken ? <Badge variant="success">جاهز</Badge> : <Badge variant="danger">الرمز غير مُعد</Badge>}
                  </div>
                  <MaskedCopyField value={connectorUrl} masked={maskedConnectorUrl} />
                </div>
                <div>
                  <div className="text-xs font-medium mb-1.5">خطوات الربط في Claude</div>
                  <ol className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-decimal pr-4">
                    <li>في Claude: <span className="text-foreground">Settings → Connectors → Add custom connector</span>.</li>
                    <li>الاسم: <span className="text-foreground">NX Targeting</span>، والرابط: الصق الرابط أعلاه كاملاً.</li>
                    <li><span className="text-foreground">بدون</span> إضافة أي Header و<span className="text-foreground">بدون</span> OAuth.</li>
                    <li>اضغط Add. إن ظهر «Couldn't determine sign-in» فاضغط <span className="text-foreground">Continue anyway</span>.</li>
                    <li>لا تضغط زر Connect الأسود — يُفترض أن يظهر متّصلاً مباشرة.</li>
                  </ol>
                </div>
                <div className="border-t border-border pt-3 text-xs leading-relaxed text-muted-foreground">
                  <p>
                    الرمز مقنّع أعلاه ({maskToken(env.mcpToken)}) — الإظهار والنسخ بضغطك فقط.
                    {mcpActivity.last ? <> آخر نشاط MCP: <b className="text-foreground">{formatDateTime(mcpActivity.last.createdAt)}</b> ({mcpActivity.last.tool}).</> : " لا نشاط MCP مسجل بعد."}
                  </p>
                  <p className="mt-1.5"><span className="font-bold text-foreground">تدوير الرمز: </span>{TOKEN_ROTATION_GUIDANCE}</p>
                </div>
                <form action={saveMcpPermissionsAction} className="space-y-3 border-t border-border pt-4">
                  <div>
                    <div className="text-sm font-bold">صلاحيات Claude عبر MCP</div>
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
          <Section id="storage" icon={<HardDrive className="size-5" />} title="تخزين الوسائط (R2)" desc="صور الرسائل ومرفقاتها تُرفع إلى Cloudflare R2 برابط عام قابل للتضمين والتتبّع.">
            <Card>
              <CardContent className="space-y-3 pt-5 sm:pt-6 text-sm">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">الحالة:</span>
                  {r2Ready ? <Badge variant="success">مهيأ</Badge> : <Badge variant="warning">غير مهيأ</Badge>}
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
                  <div className="mb-2 flex items-center gap-2 text-sm font-bold"><Images className="size-4 text-primary" />سجل صور الأنشطة المعتمدة ({approvedImages.length})</div>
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
                  <div className="mb-2 text-sm font-bold">صور مستعملة مرشحة للاعتماد ({activityImages.length})</div>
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
                  ) : <p className="text-xs text-muted-foreground">لا صور أنشطة بعد في الرسائل.</p>}
                </div>
                <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2.5">
                  اضبط في البيئة: <code className="font-mono">R2_ACCOUNT_ID</code>، <code className="font-mono">R2_ACCESS_KEY_ID</code>، <code className="font-mono">R2_SECRET_ACCESS_KEY</code>، <code className="font-mono">R2_BUCKET</code>، <code className="font-mono">R2_PUBLIC_URL</code> (كلها سرّية، لا تُدار من هنا).
                </p>
              </CardContent>
            </Card>
          </Section>

          {/* ── Diagnostics & security ───────────────────────────── */}
          <Section id="tools" icon={<Stethoscope className="size-5" />} title="الاختبار والأمان" desc="تشخيص سريع للقنوات، وملخّص ضوابط الأمان التي تحكم عمل Claude.">
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><Stethoscope className="size-4 text-primary" />اختبار وتشخيص</CardTitle></CardHeader>
                <CardContent><Diagnostics /></CardContent>
              </Card>
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />ضوابط الأمان</CardTitle></CardHeader>
                <CardContent>
                  <ul className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-disc pr-4">
                    <li>لا يملك Claude وصولاً مباشراً لقاعدة البيانات.</li>
                    <li>أساس الاعتماد هو وضع الحملة: اعتمادك قبل الإرسال، أو إرسال آلي مقيّد لخطوات المسار والختامية واعتماد Claude عبر MCP، أو بحث فقط بلا إرسال. وكل إرسال يتحقق من الأهلية والحدود وبوابة أدلة الادعاءات.</li>
                    <li>لا يمكن تجاوز ضوابط الإرسال عبر MCP، ولا تغيير الحدود/الوضع/الحالة/قواعد المسار إلا بإذنك أعلاه.</li>
                    <li>كل عمليات MCP تُسجَّل تلقائياً.</li>
                  </ul>
                </CardContent>
              </Card>
            </div>
          </Section>

          {/* ── Danger zone ──────────────────────────────────────── */}
          <Section id="sounds" icon={<Volume2 className="size-5" />} title="الأصوات والتنبيهات" desc="أصوات تفاعلية هادئة للإرسال والاستقبال وردود العملاء والتنبيهات المستحقة، وكتمها.">
            <Card><CardContent className="pt-5 sm:pt-6"><SoundSettings /></CardContent></Card>
          </Section>

          <Section id="templates" icon={<LayoutTemplate className="size-5" />} title="قوالب البريد والدروس" desc="قوالب يقرأها Claude ويستخدمها في المسودات، ودروس متراكمة من الجولات — عدّلها أو احذف القديم منها.">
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

          <Section id="danger" icon={<Trash2 className="size-5" />} title="منطقة الخطر" desc="إجراء لا رجعة فيه — تصفير بيانات المنصة." tone="danger">
            <Card className="border-destructive/30">
              <CardContent className="pt-5 sm:pt-6"><ResetData /></CardContent>
            </Card>
          </Section>
      </SettingsShell>
    </div>
  );
}
