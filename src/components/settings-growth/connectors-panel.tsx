"use client";

import { useState } from "react";
import { Plug, FlaskConical, RefreshCw, Users, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select } from "@/components/ui/input";
import { saveConnectorAction, testConnectorAction, syncInterestedAction } from "@/lib/actions/growth-complete";
import { Notice, SecretField, SwitchRow, fmtDateTime, usePanelAction } from "./shared";

export type Connector = {
  provider: string; label: string; enabled: boolean; mode: string;
  config: Record<string, any>; hasSecret: boolean;
  lastTestAt: string | null; lastTestOk: boolean | null;
  lastSyncAt: string | null; lastError: string | null;
};

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

const PROVIDER_HELP: Record<string, { secretLabel: string; where: string; extra?: { key: string; label: string; hint: string; placeholder: string } }> = {
  brevo: {
    secretLabel: "مفتاح API حق Brevo",
    where: "في Brevo: Settings ← SMTP & API ← API Keys. المزامنة تنشئ/تحدّث جهات اتصال للمهتمين فقط.",
  },
  hubspot: {
    secretLabel: "رمز الوصول (Private App Token)",
    where: "في HubSpot: Settings ← Integrations ← Private Apps، بصلاحية كتابة جهات الاتصال (crm.objects.contacts.write).",
  },
  zoho: {
    secretLabel: "رمز OAuth حق Zoho CRM",
    where: "من Zoho API Console أنشئ Self Client وولّد رمزاً بصلاحية ZohoCRM.modules.leads.CREATE.",
    extra: { key: "orgId", label: "معرف المنظمة (اختياري)", hint: "إن كان حسابك في مركز بيانات غير الافتراضي، راجِع نطاق zohoapis عندك.", placeholder: "org id" },
  },
};

function ConnectorCard({ c }: { c: Connector }) {
  const { msg, pending, run } = usePanelAction();
  const help = PROVIDER_HELP[c.provider];
  const [enabled, setEnabled] = useState(c.enabled);
  const [mode, setMode] = useState(c.mode === "live" ? "live" : "demo");
  const [apiKey, setApiKey] = useState("");
  const [extra, setExtra] = useState(help?.extra ? String(c.config?.[help.extra.key] ?? "") : "");
  const secretState = (c.config?.apiKey ?? c.config?.accessToken) as { configured?: boolean; masked?: string } | undefined;
  const demo = mode === "demo";

  const save = () => {
    const config: Record<string, string> = {};
    if (apiKey) config.apiKey = apiKey;
    if (help?.extra && extra) config[help.extra.key] = extra;
    run(() => saveConnectorAction(fd({
      provider: c.provider, enabled: enabled ? "1" : "0", mode, config: JSON.stringify(config),
    })), (res) => `انحفظ إعداد ${c.label} — الوضع ${demo ? "تجريبي (ما ينرسل شي)" : "حي"}.`);
    setApiKey("");
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2">
          <Plug className="size-5 text-primary" aria-hidden />{c.label}
          <Badge variant={c.enabled ? "success" : "muted"}>{c.enabled ? "مفعّل" : "موقوف"}</Badge>
          <Badge variant={c.mode === "live" ? "warning" : "info"}>
            {c.mode === "live" ? "وضع حي" : "وضع تجريبي — بلا مفاتيح، ما ينرسل شي"}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <Notice msg={msg} />
        <dl className="grid gap-x-4 gap-y-1 text-[13px] text-muted-foreground sm:grid-cols-3">
          <div>آخر اختبار: <b className="text-foreground">{fmtDateTime(c.lastTestAt)}{c.lastTestAt ? (c.lastTestOk ? " — ناجح" : " — فاشل") : ""}</b></div>
          <div>آخر مزامنة: <b className="text-foreground">{fmtDateTime(c.lastSyncAt)}</b></div>
          <div>المفتاح: <b className="text-foreground">{c.hasSecret ? "محفوظ مشفراً" : "غير مضبوط"}</b></div>
        </dl>
        {c.lastError ? <p className="text-[13px] font-semibold text-destructive" role="alert">آخر خطأ: {c.lastError}</p> : null}

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="الوضع" hint={demo ? "التجريبي يعدّ المهتمين اللي كانوا بيتزامنون ويرسل لا شيء — آمن للتجربة بدون حساب." : "الحي يرسل فعلياً للمزود بمفتاحك. التفعيل بقرارك."}>
            <Select value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="demo">تجريبي (demo) — بلا إرسال</option>
              <option value="live">حي (live) — بمفتاحي</option>
            </Select>
          </Field>
          <SecretField label={help?.secretLabel ?? "المفتاح"} value={apiKey} onChange={setApiKey}
            configured={!!secretState?.configured} masked={secretState?.masked}
            hint={help?.where} />
          {help?.extra ? (
            <Field label={help.extra.label} hint={help.extra.hint}>
              <Input value={extra} onChange={(e) => setExtra(e.target.value)} dir="ltr" placeholder={help.extra.placeholder} />
            </Field>
          ) : null}
        </div>
        <SwitchRow label={`تفعيل موصل ${c.label}`}
          desc="المزامنة ما تشتغل إلا وهو مفعّل. الإيقاف يوقف المزامنة فوراً."
          checked={enabled} onChange={setEnabled} />
        <div className="flex flex-wrap gap-2">
          <Button disabled={pending} onClick={save}>حفظ الإعداد</Button>
          <Button variant="outline" disabled={pending}
            onClick={() => run(() => testConnectorAction(fd({ provider: c.provider })),
              (res) => res.detail || "الاتصال ناجح.")}>
            <FlaskConical className="size-4" />اختبار الاتصال
          </Button>
          <Button variant="secondary" disabled={pending || !c.enabled}
            onClick={() => run(() => syncInterestedAction(fd({ provider: c.provider })),
              (res) => res.detail || "خلصت المزامنة.")}>
            <RefreshCw className="size-4" />مزامنة المهتمين الآن
          </Button>
        </div>
        {!c.enabled ? <p className="text-[13px] text-muted-foreground">فعّل الموصل واحفظ أولاً، وبعدها تقدر تزامن.</p> : null}
      </CardContent>
    </Card>
  );
}

export function ConnectorsPanel({ connectors }: { connectors: Connector[] }) {
  const crm = connectors.filter((c) => ["brevo", "hubspot", "zoho"].includes(c.provider));
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-sky-500/30 bg-sky-500/[0.05] p-4 text-[13px] leading-relaxed">
        <p className="flex items-center gap-2 font-extrabold"><Users className="size-5 text-primary" aria-hidden />المزامنة للمهتمين فقط</p>
        <p className="mt-1">
          ما نزامن قاعدة بياناتك كلها أبداً — بس العملاء المحتملين المهتمين والدافئين فعلاً، بحد أقصى 50 عميل محتمل في المرة.
          الوضع التجريبي هو الافتراضي وبلا مفاتيح: يعدّ المرشحين ويرسل لا شيء، عشان تشوف وش بيصير قبل ما تربط حسابك.
        </p>
        <p className="mt-1.5 flex items-start gap-1.5 text-muted-foreground">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
          المفاتيح تنحفظ مشفرة وما تظهر في الواجهة بعد الحفظ — تشوف حالة مقنّعة بس.
        </p>
      </div>
      {crm.map((c) => <ConnectorCard key={c.provider} c={c} />)}
    </div>
  );
}
