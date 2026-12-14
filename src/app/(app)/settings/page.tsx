import Link from "next/link";
import { Plug, Mail, ShieldCheck, Settings as SettingsIcon, CheckCircle2, Circle, Stethoscope, Trash2, HardDrive, Music2, MessageCircle, ArrowLeft, PenLine } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { PageHeader } from "@/components/page-header";
import { getSettings, getEmailSignature, getWritingGuidelinesRaw } from "@/lib/services/settings";
import { getTiktokStatus } from "@/lib/services/tiktok";
import { getEmailProvider } from "@/lib/email/provider";
import { r2Configured, r2MissingKeys } from "@/lib/storage/r2";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";
import { SettingsForm } from "./settings-form";
import { Diagnostics } from "./diagnostics";
import { saveResendFromAction, saveSignatureAction, saveWritingGuidelinesAction } from "@/lib/actions/diagnostics";
import { ResetData } from "./reset-data";
import { CopyField } from "@/components/ui/copy-field";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const [settings, campaignCount, signature, tiktok, guidelines] = await Promise.all([getSettings(), prisma.campaign.count(), getEmailSignature(), getTiktokStatus(), getWritingGuidelinesRaw()]);
  const providerReady = getEmailProvider().configured;
  const r2Ready = r2Configured();
  const r2Missing = r2MissingKeys();
  const base = env.appUrl.replace(/\/$/, "");
  const connectorUrl = env.mcpToken ? `${base}/api/mcp/${env.mcpToken}` : `${base}/api/mcp/<MCP_TOKEN>`;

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

  return (
    <div className="animate-in">
      <PageHeader
        icon={<SettingsIcon className="size-5" />}
        title="الإعدادات والمعرفة التجارية"
        description="المصدر الذي يقرأ منه Claude معلومات NX وسياساتها وحدودها. حدّثها لتوجيه عمله."
      />

      {/* Integrations & channels */}
      <Card className="mb-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />التكاملات والقنوات</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { name: "بريد الإرسال (Resend)", icon: Mail, color: "text-primary", badge: providerReady ? { v: "success", t: "متّصل" } : { v: "danger", t: "غير مهيأ" }, detail: providerReady ? effectiveFrom || "جاهز للإرسال" : "أضف RESEND_API_KEY" },
              { name: "تيك توك", icon: Music2, wa: false, badge: tiktok.connected ? { v: "success", t: "مربوط" } : { v: "muted", t: tiktok.configured ? "غير مربوط" : "غير مهيأ" }, detail: tiktok.connected ? tiktok.nickname || "حساب مربوط" : "اربط من صفحة TikTok", href: "/social" },
              { name: "واتساب", icon: MessageCircle, wa: true, badge: { v: "info", t: "يدوي" }, detail: "wa.me يدوي — الإرسال الآلي عبر Business API لاحقاً" },
              { name: "ربط Claude (MCP)", icon: Plug, color: "text-primary", badge: env.mcpToken ? { v: "success", t: "جاهز" } : { v: "danger", t: "غير مُعد" }, detail: "الموصّل في البطاقة أدناه" },
              { name: "تخزين الوسائط (R2)", icon: HardDrive, badge: r2Ready ? { v: "success", t: "متّصل" } : { v: "muted", t: "غير مهيأ" }, detail: r2Ready ? "جاهز للصور والمرفقات" : "أضف مفاتيح R2" },
            ].map((it: any) => {
              const Icon = it.icon;
              const body = (
                <div className="flex items-center gap-3 rounded-xl border border-border/70 p-3 h-full hover:border-primary/40 transition-colors">
                  <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl bg-muted ${it.color ?? ""}`} style={it.wa ? { color: "#25d366" } : undefined}>
                    <Icon className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold truncate">{it.name}</div>
                    <div className="text-[11px] text-muted-foreground truncate">{it.detail}</div>
                  </div>
                  <Badge variant={it.badge.v}>{it.badge.t}</Badge>
                  {it.href ? <ArrowLeft className="size-4 text-muted-foreground/40 shrink-0" /> : null}
                </div>
              );
              return it.href ? <Link key={it.name} href={it.href} className="block">{body}</Link> : <div key={it.name}>{body}</div>;
            })}
          </div>
          <p className="mt-3 text-[11px] text-muted-foreground leading-relaxed border-t border-border/60 pt-3">
            كل قناة تربطها هنا تخصّ حسابك. عند تحويل المنصة إلى خدمة متعددة المستخدمين، سيربط كل مشترِك قنواته بشكل مستقل ومعزول.
          </p>
        </CardContent>
      </Card>

      {/* Writing guidelines library */}
      <Card className="mb-5">
        <CardHeader>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="flex items-center gap-2"><PenLine className="size-4 text-primary" />مكتبة تعليمات الصياغة</CardTitle>
            <div className="flex items-center gap-1.5">
              <Badge variant="muted">إصدار {guidelines.version}</Badge>
              {guidelines.updatedBy ? <span className="text-[11px] text-muted-foreground" dir="ltr">{guidelines.updatedBy}</span> : null}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <p className="text-[11px] text-muted-foreground mb-3 leading-relaxed">
            قواعد تُكتب مرة واحدة ويقرؤها Claude قبل كتابة أي رسالة — فتحتاج كل حملة جديدة إلى ما يخصّها فقط. الأولوية عند التعارض: الحملة ثم القناة ثم العامة.
          </p>
          <form action={saveWritingGuidelinesAction} className="space-y-3">
            <label className="block">
              <span className="mb-1 block text-xs font-semibold">قواعد عامة لكل رسائل NX</span>
              <Textarea name="general" defaultValue={guidelines.general} rows={4} dir="auto" placeholder="مثال: لا يُذكر اسم المؤسس، مخاطبة بصيغة الجمع، بلا شرطات طويلة، التوقيع تضيفه المنصة…" className="text-xs" />
            </label>
            <div className="grid sm:grid-cols-3 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-semibold">قناة البريد</span>
                <Textarea name="g_email" defaultValue={guidelines.email} rows={5} dir="auto" placeholder="البنية والطول والعنوان…" className="text-xs" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold">قناة الواتساب</span>
                <Textarea name="g_whatsapp" defaultValue={guidelines.whatsapp} rows={5} dir="auto" placeholder="٣–٥ أسطر، نبرة ودّية…" className="text-xs" />
              </label>
              <label className="block">
                <span className="mb-1 block text-xs font-semibold">قناة الاتصال</span>
                <Textarea name="g_call" defaultValue={guidelines.call} rows={5} dir="auto" placeholder="افتتاحية، سؤال اكتشاف، طلب موعد…" className="text-xs" />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button type="submit" size="sm" variant="secondary">حفظ التعليمات</Button>
              <span className="text-[11px] text-muted-foreground">يقرؤها Claude عبر أداة <code className="font-mono">get_writing_guidelines</code> قبل كل مسودة.</span>
            </div>
          </form>
        </CardContent>
      </Card>

      {doneCount < checklist.length ? (
        <Card className="mb-5 border-primary/20 bg-primary/[0.02]">
          <CardContent className="pt-5">
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-sm font-bold">قائمة الإعداد الأولي</span>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">{doneCount} من {checklist.length}</span>
            </div>
            <div className="mb-4 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full grad-bg transition-all" style={{ width: `${(doneCount / checklist.length) * 100}%` }} />
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {checklist.map((i, idx) => {
                const content = (
                  <div className="flex items-center gap-2.5 text-sm">
                    {i.done ? <CheckCircle2 className="size-4 text-emerald-500 shrink-0" /> : <Circle className="size-4 text-muted-foreground/50 shrink-0" />}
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

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2">
          <SettingsForm settings={settings} />
        </div>

        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Plug className="size-4 text-primary" />ربط Claude (MCP)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs text-muted-foreground">رابط الموصّل (انسخه كما هو)</span>
                  {env.mcpToken ? <Badge variant="success">جاهز</Badge> : <Badge variant="danger">الرمز غير مُعد</Badge>}
                </div>
                <CopyField value={connectorUrl} />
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

              <p className="text-[11px] text-muted-foreground leading-relaxed border-t border-border pt-3">
                الرمز مضمّن في الرابط، فعامله كسرّ. لمختبِر MCP أو curl يمكن استخدام
                <code className="font-mono mx-1">{base}/api/mcp</code> مع ترويسة
                <code className="font-mono mx-1" dir="ltr">Authorization: Bearer &lt;token&gt;</code>.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />Resend</CardTitle>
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
                  {env.resendFrom ? <p className="text-[11px] text-muted-foreground">مضبوط من RESEND_FROM.</p> : null}
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">عنوان الردّ (Reply-To) — إليه تصل ردود العملاء</label>
                  <Input name="replyTo" defaultValue={rs.replyTo ?? ""} dir="ltr" placeholder="sales@nx.sa" disabled={!!env.resendReplyTo} className="text-xs" />
                  {env.resendReplyTo ? <p className="text-[11px] text-muted-foreground">مضبوط من RESEND_REPLY_TO.</p> : null}
                </div>
                <div className="space-y-1">
                  <label className="text-xs text-muted-foreground">نطاق استقبال الردود — نطاق فرعي بسجلات MX في Resend</label>
                  <Input name="replyDomain" defaultValue={(rs as any).replyDomain ?? ""} dir="ltr" placeholder="reply.nx.sa" className="text-xs" />
                  <p className="text-[11px] text-muted-foreground">عند ضبطه، كل رسالة تحصل على عنوان ردّ فريد <code className="font-mono">r-…@{(rs as any).replyDomain || "reply.nx.sa"}</code> يربط الردّ بالفرصة.</p>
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
              <CardTitle className="flex items-center gap-2"><HardDrive className="size-4 text-primary" />التخزين (R2)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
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
                <p className="text-[11px] text-muted-foreground">
                  ينقصه: <span dir="ltr" className="font-mono">{r2Missing.join("، ")}</span>
                </p>
              )}
              <p className="text-xs text-muted-foreground leading-relaxed border-t border-border pt-2.5">
                تُرفَع صور الرسائل ومرفقاتها إلى Cloudflare R2 برابط عام قابل للتضمين والتتبع.
                اضبط في البيئة: <code className="font-mono">R2_ACCOUNT_ID</code>، <code className="font-mono">R2_ACCESS_KEY_ID</code>، <code className="font-mono">R2_SECRET_ACCESS_KEY</code>، <code className="font-mono">R2_BUCKET</code>، <code className="font-mono">R2_PUBLIC_URL</code> (كلها سرّية، لا تُدار من هنا).
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Mail className="size-4 text-primary" />توقيع الرسائل</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <p className="text-[11px] text-muted-foreground leading-relaxed">تضيفه المنصة تلقائياً في نهاية كل رسالة — موحّد واحترافي بدل أن يكتب Claude توقيعاً مختلفاً في كل مسودّة.</p>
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
              <div className="rounded-lg border border-border bg-muted/40 p-2.5 text-[11px] leading-relaxed">
                <span className="text-muted-foreground">ردود العملاء تصل إلى: </span>
                <span dir="ltr" className="font-medium">{effectiveReplyTo || "— لم يُحدَّد Reply-To (اضبطه في بطاقة Resend أعلاه)"}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Stethoscope className="size-4 text-primary" />اختبار وتشخيص</CardTitle>
            </CardHeader>
            <CardContent>
              <Diagnostics />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" />ضوابط الأمان</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="text-xs text-muted-foreground space-y-1.5 leading-relaxed list-disc pr-4">
                <li>لا يملك Claude وصولاً مباشراً لقاعدة البيانات.</li>
                <li>الإرسال يتطلب اعتماداً ويتحقق من الأهلية والحدود.</li>
                <li>لا يمكن تجاوز ضوابط الإرسال عبر MCP.</li>
                <li>كل عمليات MCP تُسجَّل تلقائياً.</li>
              </ul>
            </CardContent>
          </Card>

          <Card className="border-destructive/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-destructive"><Trash2 className="size-4" />تصفير البيانات</CardTitle>
            </CardHeader>
            <CardContent>
              <ResetData />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
