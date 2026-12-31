"use client";

import { useState } from "react";
import {
  MessageCircle, FlaskConical, Plus, RefreshCw, ShieldAlert, Hand, ListChecks,
  LayoutTemplate, UserCheck, UserX, ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select, Textarea } from "@/components/ui/input";
import {
  saveWhatsAppSettingsAction, testWhatsAppConnectionAction, setWhatsAppOptInAction,
  createWhatsAppTemplateAction, syncWhatsAppTemplatesAction,
} from "@/lib/actions/growth-complete";
import { Notice, Empty, SecretField, SwitchRow, fmtDateTime, usePanelAction } from "./shared";
import type { CompanyOption } from "./triggers-panel";

type SecretState = { configured: boolean; masked: string };
export type WhatsAppSettings = {
  enabled: boolean; mode: string; provider: string;
  phoneNumberId: string; wabaId: string; displayPhone: string;
  accessToken: SecretState; appSecret: SecretState; verifyToken: SecretState; apiKey360: SecretState;
  lastTestAt: string | null; lastTestOk: boolean | null; lastError: string | null; note: string;
};
export type WhatsAppTemplate = {
  id: string; provider: string; name: string; language: string;
  category: string; body: string | null; status: string;
};
export type WhatsAppOptIn = {
  id: string; phone: string; status: string; source: string;
  companyId: string | null; companyName: string | null;
  optedInAt: string | null; optedOutAt: string | null; updatedAt: string;
};
export type WhatsAppMessage = {
  id: string; direction: string; phone: string; provider: string; kind: string;
  templateName: string | null; body: string; status: string; error: string | null; createdAt: string;
};

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

const MODE_LABEL: Record<string, string> = {
  manual: "يدوي — مهمة ونص جاهز ورابط wa.me",
  demo: "تجريبي — محاكاة بلا إرسال فعلي",
  live: "حي — عبر المزود بحسابك",
};
const TEMPLATE_STATUS: Record<string, { label: string; variant: "success" | "warning" | "danger" | "muted" }> = {
  APPROVED: { label: "معتمد", variant: "success" },
  PENDING: { label: "بانتظار الاعتماد", variant: "warning" },
  REJECTED: { label: "مرفوض", variant: "danger" },
  PAUSED: { label: "موقوف من Meta", variant: "danger" },
};
const MSG_STATUS: Record<string, { label: string; variant: "success" | "warning" | "danger" | "muted" | "info" }> = {
  queued: { label: "بالطابور", variant: "info" },
  sent: { label: "أُرسلت", variant: "info" },
  delivered: { label: "وصلت", variant: "success" },
  read: { label: "قُرئت", variant: "success" },
  failed: { label: "فشلت", variant: "danger" },
  received: { label: "واردة", variant: "muted" },
};

export function WhatsAppPanel({ settings, templates, optIns, messages, companies, appUrl }: {
  settings: WhatsAppSettings; templates: WhatsAppTemplate[];
  optIns: WhatsAppOptIn[]; messages: WhatsAppMessage[];
  companies: CompanyOption[]; appUrl: string;
}) {
  const { msg, pending, run } = usePanelAction();
  const [enabled, setEnabled] = useState(settings.enabled);
  const [mode, setMode] = useState(settings.mode);
  const [provider, setProvider] = useState(settings.provider);
  const [phoneNumberId, setPhoneNumberId] = useState(settings.phoneNumberId);
  const [wabaId, setWabaId] = useState(settings.wabaId);
  const [displayPhone, setDisplayPhone] = useState(settings.displayPhone);
  const [accessToken, setAccessToken] = useState("");
  const [appSecret, setAppSecret] = useState("");
  const [verifyToken, setVerifyToken] = useState("");
  const [apiKey360, setApiKey360] = useState("");

  const [tplName, setTplName] = useState("");
  const [tplLang, setTplLang] = useState("ar");
  const [tplCategory, setTplCategory] = useState("MARKETING");
  const [tplBody, setTplBody] = useState("");

  const [optPhone, setOptPhone] = useState("");
  const [optCompany, setOptCompany] = useState("");
  const [optSource, setOptSource] = useState("manual");

  const save = () => {
    run(() => saveWhatsAppSettingsAction(fd({
      enabled: enabled ? "1" : "0", mode, provider, phoneNumberId, wabaId, displayPhone,
      accessToken, appSecret, verifyToken, apiKey360,
    })), mode === "manual"
      ? "انحفظ — واتساب يدوي: مهمة ونص جاهز ورابط wa.me ترسل منه بنفسك."
      : mode === "demo"
        ? "انحفظ — الوضع التجريبي يحاكي الإرسال وما يرسل شيئاً فعلياً."
        : "انحفظت إعدادات المزود الحي. الإرسال يبقى محروساً: موافقة صريحة + قالب معتمد خارج نافذة 24 ساعة.");
    setAccessToken(""); setAppSecret(""); setVerifyToken(""); setApiKey360("");
  };

  return (
    <div className="space-y-5">
      <div role="alert" className="rounded-2xl border border-amber-500/40 bg-amber-500/[0.07] p-4 text-[13px] leading-relaxed">
        <p className="flex items-center gap-2 font-extrabold text-amber-800 dark:text-amber-200">
          <ShieldAlert className="size-5" aria-hidden />التفعيل والإرسال الفعلي بقرارك وبيانات حسابك — مو افتراضي أبداً
        </p>
        <p className="mt-1">
          الافتراضي معطّل ويدوي. ما فيه اشتراك وسيط ولا تفعيل رقم ولا إرسال فعلي إلا إذا فعّلت المزود هنا بنفسك وحطيت بيانات حساب شركتنا.
          الأساسي <b>Meta WhatsApp Cloud API</b> بحساب شركتنا مباشرة (رسوم Meta فقط)، والبديل <b>360dialog</b> خلف نفس الواجهة.
        </p>
        <p className="mt-1.5 flex items-start gap-1.5">
          <Hand className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>اليدوي يعمل الآن بدون أي إعداد: كل خطوة واتساب تصير مهمة لك فيها نص جاهز ورابط <span dir="ltr" className="font-mono">wa.me</span> ترسل منه بنفسك. ولو رفض المزود أي إرسال، ترجع الخطوة للمهمة اليدوية تلقائياً — ما تضيع.</span>
        </p>
      </div>

      <Notice msg={msg} />

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <MessageCircle className="size-5 text-[#25d366]" aria-hidden />إعدادات مزود واتساب
            <Badge variant={settings.enabled ? "success" : "muted"}>{settings.enabled ? "المزود مفعّل" : "المزود معطّل (افتراضي)"}</Badge>
            <Badge variant={settings.mode === "live" ? "warning" : "info"}>{MODE_LABEL[settings.mode] ?? settings.mode}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {settings.lastTestAt ? (
            <p className="text-[13px] text-muted-foreground">
              آخر اختبار اتصال: <b className="text-foreground">{fmtDateTime(settings.lastTestAt)} — {settings.lastTestOk ? "ناجح" : "فاشل"}</b>
              {settings.lastError ? <span className="font-semibold text-destructive"> · {settings.lastError}</span> : null}
            </p>
          ) : null}

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الوضع" hint="يدوي = أنت ترسل. تجريبي = محاكاة. حي = مزود بحسابك وبقرارك.">
              <Select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="manual">يدوي (افتراضي) — مهمة + wa.me</option>
                <option value="demo">تجريبي — محاكاة بلا إرسال</option>
                <option value="live">حي — عبر المزود</option>
              </Select>
            </Field>
            <Field label="المزود" hint="Meta أساسي بحساب شركتنا مباشرة؛ 360dialog بديل إن احتجته.">
              <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
                <option value="meta">Meta WhatsApp Cloud API (أساسي)</option>
                <option value="dialog360">360dialog (بديل)</option>
              </Select>
            </Field>
          </div>

          {provider === "meta" ? (
            <div className="space-y-3 rounded-2xl border border-border/70 p-4">
              <p className="text-sm font-extrabold">بيانات حساب Meta لشركتنا</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Phone Number ID" hint="من Meta for Developers ← WhatsApp ← API Setup.">
                  <Input value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} dir="ltr" placeholder="123456789012345" />
                </Field>
                <Field label="WABA ID" hint="معرف حساب واتساب للأعمال — لازم لمزامنة القوالب وإنشائها.">
                  <Input value={wabaId} onChange={(e) => setWabaId(e.target.value)} dir="ltr" placeholder="987654321098765" />
                </Field>
                <Field label="الرقم الظاهر للعملاء">
                  <Input value={displayPhone} onChange={(e) => setDisplayPhone(e.target.value)} dir="ltr" placeholder="+9665xxxxxxxx" />
                </Field>
                <SecretField label="Access Token" value={accessToken} onChange={setAccessToken}
                  configured={settings.accessToken.configured} masked={settings.accessToken.masked}
                  hint="رمز دائم من System User في حساب شركتنا. ينحفظ مشفراً وما يظهر بعد الحفظ." />
                <SecretField label="App Secret" value={appSecret} onChange={setAppSecret}
                  configured={settings.appSecret.configured} masked={settings.appSecret.masked}
                  hint="للتحقق من توقيع Webhook الوارد من Meta — بدونه الوارد يرفض كل شي." />
                <SecretField label="Verify Token" value={verifyToken} onChange={setVerifyToken}
                  configured={settings.verifyToken.configured} masked={settings.verifyToken.masked}
                  hint="كلمة من اختيارك تحطها نفسها في إعداد Webhook عند Meta." />
              </div>
              <p className="break-all text-[13px] leading-relaxed text-muted-foreground">
                رابط Webhook الوارد تحطه عند Meta: <code className="font-mono" dir="ltr">{appUrl}/api/webhooks/whatsapp</code> —
                حالات التسليم تحدّث السجل تحت، والوارد يفتح نافذة 24 ساعة، وكلمات الإلغاء توقف الموافقة فوراً.
              </p>
            </div>
          ) : (
            <div className="space-y-3 rounded-2xl border border-border/70 p-4">
              <p className="text-sm font-extrabold">بيانات 360dialog (بديل)</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <SecretField label="مفتاح API حق 360dialog" value={apiKey360} onChange={setApiKey360}
                  configured={settings.apiKey360.configured} masked={settings.apiKey360.masked}
                  hint="ينحفظ مشفراً وما يظهر بعد الحفظ." />
                <Field label="الرقم الظاهر للعملاء">
                  <Input value={displayPhone} onChange={(e) => setDisplayPhone(e.target.value)} dir="ltr" placeholder="+9665xxxxxxxx" />
                </Field>
              </div>
            </div>
          )}

          <SwitchRow label="تفعيل المزود"
            desc="معطّل افتراضياً. التفعيل وحده ما يرسل شيئاً — الإرسال يحتاج موافقة صريحة من الرقم وقالباً معتمداً خارج نافذة 24 ساعة."
            checked={enabled} onChange={setEnabled} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={save}>حفظ الإعدادات</Button>
            <Button variant="outline" disabled={pending}
              onClick={() => run(() => testWhatsAppConnectionAction(), (res) => res.detail || "الاتصال ناجح.")}>
              <FlaskConical className="size-4" />اختبار الاتصال
            </Button>
          </div>
          <p className="text-[13px] leading-relaxed text-muted-foreground">{settings.note}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <LayoutTemplate className="size-5 text-primary" aria-hidden />قوالب واتساب ({templates.length})
            <Button size="sm" variant="outline" className="ms-auto" disabled={pending}
              onClick={() => run(() => syncWhatsAppTemplatesAction(),
                (res) => `زامنّا ${res.synced ?? 0} قالباً من المزود بحالاتها.`)}>
              <RefreshCw className="size-4" />مزامنة من المزود
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            خارج نافذة 24 ساعة من آخر رد، الإرسال عبر المزود بقالب معتمد فقط. بالوضع اليدوي القالب ينسجل عندنا بس وما يروح لأي مزود.
          </p>
          {templates.length === 0 ? (
            <Empty title="لا قوالب بعد" desc="أنشئ قالباً تحت، أو زامن قوالبك المعتمدة من المزود بعد تفعيله." />
          ) : (
            <ul className="grid gap-3 md:grid-cols-2">
              {templates.map((t) => {
                const st = TEMPLATE_STATUS[t.status] ?? { label: t.status, variant: "muted" as const };
                return (
                  <li key={t.id} className="rounded-2xl border border-border/70 p-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[13px] font-bold" dir="ltr">{t.name}</span>
                      <Badge variant={st.variant}>{st.label}</Badge>
                      <span className="ms-auto text-[13px] text-muted-foreground">{t.language} · {t.category} · {t.provider === "manual" ? "سجل محلي" : t.provider}</span>
                    </div>
                    {t.body ? <p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-muted-foreground">{t.body}</p> : null}
                  </li>
                );
              })}
            </ul>
          )}
          <form className="space-y-3 rounded-2xl border border-border/70 p-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => createWhatsAppTemplateAction(fd({ name: tplName, language: tplLang, category: tplCategory, body: tplBody })),
                settings.mode === "manual" || !settings.enabled
                  ? "انسجل القالب محلياً (الوضع اليدوي) — ما راح لأي مزود."
                  : "انرسل طلب إنشاء القالب للمزود — حالته تتحدث بالمزامنة.");
              setTplName(""); setTplBody("");
            }}>
            <p className="font-extrabold">قالب جديد</p>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="اسم القالب" hint="حروف إنجليزية صغيرة وأرقام وشرطة سفلية (قاعدة Meta).">
                <Input value={tplName} onChange={(e) => setTplName(e.target.value)} required dir="ltr" placeholder="meeting_reminder" />
              </Field>
              <Field label="اللغة">
                <Select value={tplLang} onChange={(e) => setTplLang(e.target.value)}>
                  <option value="ar">العربية</option>
                  <option value="en">English</option>
                </Select>
              </Field>
              <Field label="التصنيف">
                <Select value={tplCategory} onChange={(e) => setTplCategory(e.target.value)}>
                  <option value="MARKETING">تسويقي</option>
                  <option value="UTILITY">خدمي</option>
                  <option value="AUTHENTICATION">تحقق</option>
                </Select>
              </Field>
            </div>
            <Field label="نص القالب" hint="المتغيرات بصيغة {{1}} و{{2}} مثل قوالب Meta.">
              <Textarea value={tplBody} onChange={(e) => setTplBody(e.target.value)} required rows={3}
                placeholder="حياك الله {{1}}، تذكير باجتماعنا {{2}}. يسعدنا خدمتك." />
            </Field>
            <Button type="submit" disabled={pending}><Plus className="size-4" />إنشاء القالب</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserCheck className="size-5 text-primary" aria-hidden />موافقات واتساب (opt-in) ({optIns.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            الإرسال عبر المزود ممنوع بدون موافقة صريحة مسجلة للرقم. الإلغاء يوقف فوراً ويلغي مهام واتساب المعلقة لشركته،
            وكلمات الإلغاء الواردة (STOP / إلغاء…) توقف الموافقة من نفسها.
          </p>
          <form className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4"
            onSubmit={(e) => {
              e.preventDefault();
              run(() => setWhatsAppOptInAction(fd({ phone: optPhone, optedIn: "1", source: optSource, companyId: optCompany })),
                "انسجلت الموافقة الصريحة لهذا الرقم.");
              setOptPhone("");
            }}>
            <Field label="رقم واتساب"><Input value={optPhone} onChange={(e) => setOptPhone(e.target.value)} required dir="ltr" placeholder="+9665xxxxxxxx" /></Field>
            <Field label="العميل المحتمل (اختياري)">
              <Select value={optCompany} onChange={(e) => setOptCompany(e.target.value)}>
                <option value="">— بدون ربط —</option>
                {companies.slice(0, 200).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
            <Field label="مصدر الموافقة">
              <Select value={optSource} onChange={(e) => setOptSource(e.target.value)}>
                <option value="manual">سجلتها بنفسي</option>
                <option value="form">نموذج اشتراك</option>
                <option value="reply">رد منه على واتساب</option>
                <option value="call">مكالمة</option>
              </Select>
            </Field>
            <Button type="submit" disabled={pending}><UserCheck className="size-4" />تسجيل موافقة</Button>
          </form>

          {optIns.length === 0 ? (
            <Empty title="لا موافقات مسجلة بعد" desc="أي رقم بترسل له عبر المزود لازم موافقته تنسجل هنا أولاً. اليدوي بالمهمة والرابط ما يحتاج هذي الخطوة." />
          ) : (
            <ul className="divide-y divide-border/60">
              {optIns.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-2 py-3">
                  <span className="font-bold" dir="ltr">+{o.phone}</span>
                  {o.companyName ? <span className="text-sm text-muted-foreground">{o.companyName}</span> : null}
                  <Badge variant={o.status === "opted_in" ? "success" : "danger"}>
                    {o.status === "opted_in" ? "موافق" : "ملغي — موقوف فوراً"}
                  </Badge>
                  <span className="text-[13px] text-muted-foreground">
                    المصدر: {o.source} · {o.status === "opted_in" ? `من ${fmtDateTime(o.optedInAt)}` : `أُلغيت ${fmtDateTime(o.optedOutAt)}`}
                  </span>
                  <span className="ms-auto flex gap-1.5">
                    <a href={`https://wa.me/${o.phone}`} target="_blank" rel="noreferrer"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-3 text-[13px] font-semibold hover:bg-muted">
                      <ExternalLink className="size-3.5" aria-hidden />فتح wa.me
                    </a>
                    {o.status === "opted_in" ? (
                      <Button size="sm" variant="ghost" className="text-destructive" disabled={pending}
                        onClick={() => run(() => setWhatsAppOptInAction(fd({ phone: o.phone, optedIn: "0", source: "manual", companyId: o.companyId ?? "" })),
                          "أُلغيت الموافقة وأُوقفت مهام واتساب المعلقة لشركته فوراً.")}>
                        <UserX className="size-4" />إلغاء الموافقة
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" disabled={pending}
                        onClick={() => run(() => setWhatsAppOptInAction(fd({ phone: o.phone, optedIn: "1", source: "manual", companyId: o.companyId ?? "" })),
                          "رجعت الموافقة مسجلة.")}>
                        إعادة تسجيل
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="size-5 text-primary" aria-hidden />سجل رسائل واتساب ({messages.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {messages.length === 0 ? (
            <Empty title="لا رسائل عبر المزود بعد"
              desc="بالوضع اليدوي رسائلك تطلع من جوالك عبر wa.me وما تنسجل هنا. السجل هذا لرسائل المزود وحالات تسليمها والوارد منه." />
          ) : (
            <ul className="divide-y divide-border/60">
              {messages.map((m) => {
                const st = MSG_STATUS[m.status] ?? { label: m.status, variant: "muted" as const };
                return (
                  <li key={m.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {m.direction === "inbound" ? "واردة من" : "صادرة إلى"} <span dir="ltr">+{m.phone}</span>
                        {m.templateName ? <span className="font-normal text-muted-foreground"> · قالب <span dir="ltr" className="font-mono text-[13px]">{m.templateName}</span></span> : null}
                      </p>
                      {m.body ? <p className="mt-0.5 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{m.body}</p> : null}
                      <p className="text-[13px] text-muted-foreground tabular-nums">
                        {fmtDateTime(m.createdAt)} · {m.provider}
                        {m.error ? <span className="font-semibold text-destructive"> · {m.error}</span> : null}
                      </p>
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
