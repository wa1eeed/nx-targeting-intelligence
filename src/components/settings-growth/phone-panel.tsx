"use client";

import { useState } from "react";
import { Phone, PhoneCall, PhoneIncoming, PhoneOutgoing, FlaskConical, Plus, FileText, ListChecks } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field, Select, Textarea } from "@/components/ui/input";
import { saveConnectorAction, testPhoneProviderAction, logCallAction } from "@/lib/actions/growth-complete";
import { Notice, Empty, SecretField, SwitchRow, fmtDateTime, usePanelAction } from "./shared";
import type { Connector } from "./connectors-panel";
import type { CompanyOption } from "./triggers-panel";

export type CallLog = {
  id: string; phone: string; companyId: string | null; companyName: string | null;
  direction: string; status: string; outcome: string | null; outcomeLabel: string | null;
  startedAt: string; durationSec: number | null; transcript: string | null;
  summary: string | null; nextAction: string | null; provider: string;
};

const fd = (obj: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(obj)) f.set(k, v);
  return f;
};

const OUTCOMES: [string, string][] = [
  ["interested", "مهتم"], ["meeting_booked", "حجز اجتماعاً"], ["callback", "طلب معاودة الاتصال"],
  ["not_now", "التوقيت غير مناسب"], ["not_interested", "غير مهتم"], ["other", "أخرى"],
];
const STATUS_LABEL: Record<string, string> = {
  completed: "اكتملت", logged: "مسجلة", no_answer: "ما رد", busy: "مشغول", failed: "فشلت",
};

export function PhonePanel({ connector, calls, companies }: {
  connector: Connector | null; calls: CallLog[]; companies: CompanyOption[];
}) {
  const { msg, pending, run } = usePanelAction();
  const [enabled, setEnabled] = useState(connector?.enabled ?? false);
  const [mode, setMode] = useState(connector?.mode === "live" ? "live" : "demo");
  const [apiKey, setApiKey] = useState("");
  const [sipUsername, setSipUsername] = useState(String(connector?.config?.sipUsername ?? ""));
  const [sipServer, setSipServer] = useState(String(connector?.config?.sipServer ?? ""));
  const [callerId, setCallerId] = useState(String(connector?.config?.callerId ?? ""));
  const secretState = connector?.config?.apiKey as { configured?: boolean; masked?: string } | undefined;

  // Log-a-call form
  const [phone, setPhone] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [companyQuery, setCompanyQuery] = useState("");
  const [direction, setDirection] = useState("outbound");
  const [status, setStatus] = useState("completed");
  const [outcome, setOutcome] = useState("");
  const [durationMin, setDurationMin] = useState("");
  const [summary, setSummary] = useState("");
  const [transcript, setTranscript] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followupAt, setFollowupAt] = useState("");
  const [openTranscript, setOpenTranscript] = useState<string | null>(null);

  const saveProvider = () => {
    const config: Record<string, string> = {};
    if (apiKey) config.apiKey = apiKey;
    if (sipUsername) config.sipUsername = sipUsername;
    if (sipServer) config.sipServer = sipServer;
    if (callerId) config.callerId = callerId;
    run(() => saveConnectorAction(fd({
      provider: "phone", enabled: enabled ? "1" : "0", mode, config: JSON.stringify(config),
    })), mode === "demo"
      ? "انحفظ — الوضع التجريبي: تسجيل مكالمات ومتابعة بدون مزود فعلي."
      : "انحفظت بيانات المزود. الربط الحي الفعلي يوصل خلف نفس الواجهة عند تجهيز خطك.");
    setApiKey("");
  };

  const submitCall = (e: React.FormEvent) => {
    e.preventDefault();
    run(() => logCallAction(fd({
      phone, companyId, direction, status, outcome,
      durationSec: durationMin ? String(Math.round(Number(durationMin) * 60)) : "",
      summary, transcript, nextAction, followupAt,
    })), (res) => res.followupTaskId
      ? "انسجلت المكالمة على الخط الزمني وانشئت مهمة متابعة من نتيجتها."
      : "انسجلت المكالمة على الخط الزمني.");
    setPhone(""); setSummary(""); setTranscript(""); setNextAction(""); setOutcome(""); setDurationMin(""); setFollowupAt("");
  };

  const filteredCompanies = companies.filter((c) => !companyQuery || c.name.includes(companyQuery)).slice(0, 60);

  return (
    <div className="space-y-5">
      <Notice msg={msg} />
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <Phone className="size-5 text-primary" aria-hidden />مزود الهاتف
            <Badge variant={connector?.enabled ? "success" : "muted"}>{connector?.enabled ? "مفعّل" : "موقوف"}</Badge>
            <Badge variant={connector?.mode === "live" ? "warning" : "info"}>
              {connector?.mode === "live" ? "وضع حي" : "وضع تجريبي — تسجيل ومتابعة بلا اتصال فعلي"}
            </Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-[13px] leading-relaxed text-muted-foreground">
            اليوم: اتصل بنفسك من جوالك وسجّل النتيجة تحت — تنحفظ على الخط الزمني للعميل المحتمل وتنشئ متابعة من نفسها عند الحاجة.
            خط SIP أو مزود سحابي يوصل لاحقاً خلف نفس الواجهة دون ما يتغير شغلك هنا.
            {connector?.lastTestAt ? <> آخر اختبار: <b className="text-foreground">{fmtDateTime(connector.lastTestAt)} — {connector.lastTestOk ? "ناجح" : "فاشل"}</b>.</> : null}
          </p>
          {connector?.lastError ? <p className="text-[13px] font-semibold text-destructive" role="alert">آخر خطأ: {connector.lastError}</p> : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="الوضع" hint={mode === "demo" ? "التجريبي ما يتصل بأحد — تسجيل ومهام متابعة بس." : "الحي يحتاج بيانات خطك؛ الربط الفعلي يُستكمل عند تجهيزه."}>
              <Select value={mode} onChange={(e) => setMode(e.target.value)}>
                <option value="demo">تجريبي (demo)</option>
                <option value="live">حي (live) — خط SIP / مزود</option>
              </Select>
            </Field>
            <Field label="رقم الإظهار (Caller ID)" hint="الرقم اللي يظهر عند العميل عند تفعيل الخط.">
              <Input value={callerId} onChange={(e) => setCallerId(e.target.value)} dir="ltr" placeholder="+96611xxxxxxx" />
            </Field>
            <Field label="خادم SIP (اختياري)"><Input value={sipServer} onChange={(e) => setSipServer(e.target.value)} dir="ltr" placeholder="sip.example.sa" /></Field>
            <Field label="اسم مستخدم SIP (اختياري)"><Input value={sipUsername} onChange={(e) => setSipUsername(e.target.value)} dir="ltr" placeholder="nx-sales" /></Field>
            <SecretField label="مفتاح API / كلمة سر SIP" value={apiKey} onChange={setApiKey}
              configured={!!secretState?.configured} masked={secretState?.masked}
              hint="ينحفظ مشفراً وما يظهر بعد الحفظ." />
          </div>
          <SwitchRow label="تفعيل مزود الهاتف" desc="التسجيل اليدوي يشتغل حتى وهو موقوف." checked={enabled} onChange={setEnabled} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={pending} onClick={saveProvider}>حفظ الإعداد</Button>
            <Button variant="outline" disabled={pending}
              onClick={() => run(() => testPhoneProviderAction(), (res) => res.detail || "الاختبار ناجح.")}>
              <FlaskConical className="size-4" />اختبار المزود
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><PhoneCall className="size-5 text-primary" aria-hidden />سجّل مكالمة</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={submitCall} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="رقم الهاتف">
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} required dir="ltr" placeholder="+9665xxxxxxxx" />
              </Field>
              <Field label="الاتجاه">
                <Select value={direction} onChange={(e) => setDirection(e.target.value)}>
                  <option value="outbound">صادرة — أنا اتصلت</option>
                  <option value="inbound">واردة — هم اتصلوا</option>
                </Select>
              </Field>
              <Field label="ابحث عن العميل المحتمل (اختياري)">
                <Input value={companyQuery} onChange={(e) => setCompanyQuery(e.target.value)} placeholder="اكتب جزءاً من الاسم…" />
              </Field>
              <Field label="العميل المحتمل (اختياري)" hint="ربطها بالعميل المحتمل يحطها على خطه الزمني.">
                <Select value={companyId} onChange={(e) => setCompanyId(e.target.value)}>
                  <option value="">— بدون ربط —</option>
                  {filteredCompanies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </Field>
              <Field label="حالة المكالمة">
                <Select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {Object.entries(STATUS_LABEL).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <Field label="النتيجة" hint="«مهتم / حجز / معاودة / توقيت غير مناسب» تنشئ مهمة متابعة من نفسها.">
                <Select value={outcome} onChange={(e) => setOutcome(e.target.value)}>
                  <option value="">— بدون نتيجة —</option>
                  {OUTCOMES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </Select>
              </Field>
              <Field label="المدة بالدقائق (اختياري)">
                <Input type="number" min={0} step="0.5" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} />
              </Field>
              <Field label="موعد المتابعة (اختياري)" hint="بدونه: بكرة، أو بعد 30 يوم عند «التوقيت غير مناسب».">
                <Input type="datetime-local" value={followupAt} onChange={(e) => setFollowupAt(e.target.value)} />
              </Field>
            </div>
            <Field label="ملخص المكالمة (اختياري)">
              <Textarea value={summary} onChange={(e) => setSummary(e.target.value)} rows={2} placeholder="وش قالوا؟ وش الخطوة الجاية؟" />
            </Field>
            <Field label="الخطوة الجاية (اختياري)" hint="تنكتب في مهمة المتابعة.">
              <Input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="مثال: أرسل عرض السعر ثم اتصل الثلاثاء" />
            </Field>
            <details>
              <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-bold text-primary">عندك تفريغ نصي للمكالمة؟ الصقه هنا (اختياري)</summary>
              <Textarea value={transcript} onChange={(e) => setTranscript(e.target.value)} rows={4} placeholder="نص التفريغ…" />
            </details>
            <Button type="submit" disabled={pending}><PhoneCall className="size-4" />حفظ المكالمة</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><ListChecks className="size-5 text-primary" aria-hidden />سجل المكالمات ({calls.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {calls.length === 0 ? (
            <Empty title="لا مكالمات مسجلة بعد" desc="سجّل أول مكالمة من النموذج فوق، وتظهر هنا بنتيجتها ومتابعتها وملخصها." />
          ) : (
            <ul className="divide-y divide-border/60">
              {calls.map((c) => (
                <li key={c.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {c.direction === "inbound"
                      ? <PhoneIncoming className="size-4 shrink-0 text-sky-600" aria-hidden />
                      : <PhoneOutgoing className="size-4 shrink-0 text-primary" aria-hidden />}
                    <span className="font-bold" dir="ltr">{c.phone}</span>
                    {c.companyName ? <span className="text-sm text-muted-foreground">{c.companyName}</span> : null}
                    <Badge variant={c.status === "completed" ? "success" : c.status === "failed" ? "danger" : "muted"}>
                      {STATUS_LABEL[c.status] ?? c.status}
                    </Badge>
                    {c.outcomeLabel ? <Badge variant="info">{c.outcomeLabel}</Badge> : null}
                    <span className="ms-auto text-[13px] text-muted-foreground tabular-nums">
                      {fmtDateTime(c.startedAt)}{c.durationSec ? ` · ${Math.round(c.durationSec / 60 * 10) / 10} دقيقة` : ""}
                    </span>
                  </div>
                  {c.summary ? <p className="mt-1.5 text-[13px] leading-relaxed"><b>الملخص:</b> {c.summary}</p> : null}
                  {c.nextAction ? <p className="mt-0.5 text-[13px] leading-relaxed text-muted-foreground"><b className="text-foreground">المتابعة:</b> {c.nextAction}</p> : null}
                  {c.transcript ? (
                    <div className="mt-1.5">
                      <button type="button" aria-expanded={openTranscript === c.id}
                        className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-bold text-primary"
                        onClick={() => setOpenTranscript(openTranscript === c.id ? null : c.id)}>
                        <FileText className="size-4" aria-hidden />
                        {openTranscript === c.id ? "إخفاء التفريغ" : "عرض التفريغ النصي"}
                      </button>
                      {openTranscript === c.id ? (
                        <pre className="whitespace-pre-wrap rounded-xl bg-muted/50 p-3 font-sans text-[13px] leading-relaxed">{c.transcript}</pre>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
