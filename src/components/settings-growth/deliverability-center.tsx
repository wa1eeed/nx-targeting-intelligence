"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck, ShieldAlert, ShieldX, BellRing, RefreshCw, Globe, CheckCircle2,
  AlertTriangle, XCircle, HelpCircle, Wrench,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Field } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Notice, num, type Msg } from "./shared";

type Period = {
  days: number;
  input: { sent: number; delivered: number; bounced: number; complained: number; unsubscribed: number; suppressedTotal?: number };
  health: { bounceRate: number; complaintRate: number; unsubscribeRate: number; level: string; notes: string[] };
};
type TrendDay = { date: string; sent: number; delivered: number; bounced: number; complained: number; opened: number; clicked: number };
type DnsCheck = { kind: string; status: string; record: string | null; detail: string; fixAr: string };

const LEVEL = {
  good: { label: "سلامة الإرسال طيبة", Icon: ShieldCheck, tone: "border-emerald-500/40 bg-emerald-500/[0.05] text-emerald-800 dark:text-emerald-200", badge: "success" as const },
  watch: { label: "تحتاج انتباه", Icon: ShieldAlert, tone: "border-amber-500/40 bg-amber-500/[0.06] text-amber-800 dark:text-amber-200", badge: "warning" as const },
  danger: { label: "في خطر — وقّف وراجِع", Icon: ShieldX, tone: "border-destructive/40 bg-destructive/[0.05] text-destructive", badge: "danger" as const },
  no_data: { label: "لا بيانات إرسال بعد", Icon: ShieldCheck, tone: "border-border bg-muted/30 text-muted-foreground", badge: "muted" as const },
};

/** Rate bar against the safety limits (watch / danger thresholds marked). */
function RateBar({ label, rate, watch, danger, count }: { label: string; rate: number; watch: number; danger: number; count: number }) {
  const scale = Math.max(danger * 1.6, rate * 1.15, 0.01);
  const pct = Math.min(100, (rate / scale) * 100);
  const state = rate > danger ? "danger" : rate > watch ? "watch" : "good";
  const bar = state === "danger" ? "bg-destructive" : state === "watch" ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="rounded-xl border border-border/70 bg-background/60 p-3">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <span className="text-sm font-bold">{label}</span>
        <span className="text-lg font-extrabold tabular-nums" dir="ltr">{rate}%</span>
        <span className="text-[13px] text-muted-foreground tabular-nums">({num(count)} رسالة)</span>
        <Badge variant={state === "danger" ? "danger" : state === "watch" ? "warning" : "success"} className="ms-auto">
          {state === "danger" ? "فوق حد الخطر" : state === "watch" ? "فوق حد الانتباه" : "ضمن الأمان"}
        </Badge>
      </div>
      <div className="relative mt-2 h-2.5 overflow-visible rounded-full bg-muted" role="img"
        aria-label={`${label} ${rate} بالمئة، حد الانتباه ${watch} بالمئة وحد الخطر ${danger} بالمئة`}>
        <div className={cn("h-full rounded-full transition-all", bar)} style={{ width: `${Math.max(pct, rate > 0 ? 2 : 0)}%` }} />
        <span className="absolute -top-0.5 h-3.5 w-0.5 bg-amber-600" style={{ insetInlineStart: `${(watch / scale) * 100}%` }} aria-hidden />
        <span className="absolute -top-0.5 h-3.5 w-0.5 bg-destructive" style={{ insetInlineStart: `${(danger / scale) * 100}%` }} aria-hidden />
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">
        حد الانتباه <b dir="ltr">{watch}%</b> · حد الخطر <b dir="ltr">{danger}%</b>
      </p>
    </div>
  );
}

/** 30-day daily trend: sent bars with bounce/complaint overlay + data table. */
function Trend({ trend }: { trend: TrendDay[] }) {
  const max = Math.max(1, ...trend.map((d) => d.sent));
  const totalSent = trend.reduce((a, d) => a + d.sent, 0);
  if (!totalSent) {
    return <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">ما فيه إرسال آخر 30 يوم — الاتجاه اليومي يظهر هنا بعد أول إرسال.</p>;
  }
  return (
    <div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground" aria-hidden>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" />مرسلة</span>
        <span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-destructive" />ارتدت أو اشتكت</span>
        <span className="ms-auto tabular-nums">المجموع {num(totalSent)} رسالة</span>
      </div>
      <div className="mt-3 flex h-36 items-end gap-[3px]" role="img"
        aria-label={`اتجاه الإرسال اليومي آخر 30 يوم، المجموع ${totalSent} رسالة. أعلى يوم ${max} رسالة.`}>
        {trend.map((d) => {
          const bad = d.bounced + d.complained;
          return (
            <div key={d.date} className="group relative flex min-w-0 flex-1 flex-col items-center justify-end self-stretch"
              title={`${d.date}: مرسلة ${d.sent}، وصلت ${d.delivered}، ارتدت ${d.bounced}، شكاوى ${d.complained}، فُتحت ${d.opened}، نُقرت ${d.clicked}`}>
              <div className="flex w-full max-w-6 flex-col justify-end overflow-hidden rounded-t-md bg-primary/85" style={{ height: `${Math.max(d.sent ? 4 : 0, (d.sent / max) * 100)}%` }}>
                {bad > 0 ? <div className="w-full bg-destructive" style={{ height: `${Math.min(100, (bad / Math.max(1, d.sent)) * 100)}%`, minHeight: 3 }} /> : null}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex justify-between text-[13px] text-muted-foreground" aria-hidden>
        <span dir="ltr">{trend[0]?.date}</span>
        <span>كل عمود = يوم (بتوقيت الرياض)</span>
        <span dir="ltr">{trend[trend.length - 1]?.date}</span>
      </div>
      <details className="mt-3">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-[13px] font-bold text-primary">الأرقام اليومية بالتفصيل</summary>
        <div className="overflow-x-auto rounded-xl border border-border/70">
          <table className="w-full min-w-[34rem] text-[13px]">
            <thead><tr className="bg-muted/50 text-start">
              {["اليوم", "مرسلة", "وصلت", "ارتدت", "شكاوى", "فُتحت", "نُقرت"].map((h) => <th key={h} className="px-3 py-2 text-start font-bold">{h}</th>)}
            </tr></thead>
            <tbody>
              {[...trend].reverse().filter((d) => d.sent > 0).map((d) => (
                <tr key={d.date} className="border-t border-border/60 tabular-nums">
                  <td className="px-3 py-1.5" dir="ltr">{d.date}</td><td className="px-3 py-1.5">{num(d.sent)}</td>
                  <td className="px-3 py-1.5">{num(d.delivered)}</td><td className="px-3 py-1.5">{num(d.bounced)}</td>
                  <td className="px-3 py-1.5">{num(d.complained)}</td><td className="px-3 py-1.5">{num(d.opened)}</td>
                  <td className="px-3 py-1.5">{num(d.clicked)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}

const DNS_META: Record<string, { title: string; what: string; steps: string[] }> = {
  spf: {
    title: "SPF — مين يحق له يرسل باسم نطاقك",
    what: "سجل TXT على جذر النطاق يعلن مزودات الإرسال المسموحة. بدونه رسائلك أقرب لصندوق المزعج.",
    steps: ["افتح إدارة DNS عند مزود نطاقك.", "أضف سجل TXT على الجذر (@) بالقيمة من Resend (Domains ← سجلات DNS).", "لا تضف سجل SPF ثانياً — سجل واحد فقط، وادمج المزودات فيه.", "انتظر انتشار السجل (غالباً 15 دقيقة إلى ساعة) ثم أعد الفحص."],
  },
  dkim: {
    title: "DKIM — توقيع يثبت إن الرسالة منك فعلاً",
    what: "مفتاح عام في DNS يتحقق منه المستقبِل ضد توقيع كل رسالة. Resend يولّده لكل نطاق.",
    steps: ["في Resend: Domains ← نطاقك ← سجلات DNS، انسخ سجل DKIM (الاسم والقيمة) كما هو.", "أضفه عند مزود نطاقك بنفس الاسم (المحدد) ونفس القيمة دون تغيير حرف.", "انتظر الانتشار ثم أعد الفحص — إن كان المحدد مختلفاً اكتبه في خانة المحددات تحت.", "تأكد إن حالة النطاق في Resend صارت «موثّق»."],
  },
  dmarc: {
    title: "DMARC — وش يسوي المستقبِل إذا فشل التحقق",
    what: "سياسة على _dmarc تخبر Gmail وغيره: راقب أو اعزل أو ارفض الرسائل غير الموثقة باسمك.",
    steps: ["أضف سجل TXT بالاسم _dmarc عند مزود نطاقك.", "ابدأ بـ v=DMARC1; p=none; rua=mailto:بريدك لتصلك تقارير المراقبة.", "بعد أسبوعين نظيفين ارفعها تدريجياً: p=quarantine ثم p=reject.", "أعد الفحص هنا للتأكد إن السجل مقروء."],
  },
};

function DnsChecker({ defaultDomain }: { defaultDomain: string }) {
  const [domain, setDomain] = useState(defaultDomain || "nx.sa");
  const [selectors, setSelectors] = useState("resend,google");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ overall: string; checks: DnsCheck[]; dkimSelectorsChecked: string[] } | null>(null);
  const [msg, setMsg] = useState<Msg>(null);

  const check = useCallback(async (d: string, sel: string) => {
    setBusy(true); setMsg(null);
    try {
      const res = await fetch(`/api/growth/deliverability/dns?domain=${encodeURIComponent(d)}&selectors=${encodeURIComponent(sel)}`);
      const data = await res.json();
      if (!res.ok || data.ok === false) {
        setResult(null);
        setMsg({ kind: "error", text: data.error || "تعذّر فحص DNS — تأكد من النطاق وحاول مرة ثانية." });
      } else setResult(data);
    } catch {
      setMsg({ kind: "error", text: "تعذّر الوصول لخدمة فحص DNS — حاول مرة ثانية." });
    } finally { setBusy(false); }
  }, []);

  useEffect(() => { check(domain, selectors); /* first load only */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const statusMeta = (s: string) =>
    s === "ok" ? { v: "success" as const, t: "سليم", Icon: CheckCircle2 }
    : s === "warn" ? { v: "warning" as const, t: "يحتاج انتباه", Icon: AlertTriangle }
    : s === "missing" ? { v: "danger" as const, t: "غير موجود", Icon: HelpCircle }
    : { v: "danger" as const, t: "فيه مشكلة", Icon: XCircle };

  return (
    <div className="space-y-4">
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); check(domain, selectors); }}>
        <div className="min-w-0 flex-1 sm:min-w-[14rem]">
          <Field label="النطاق اللي ترسل منه" hint="فحص DNS فعلي مباشر — ما يغيّر شيئاً في إعداداتك.">
            <Input value={domain} onChange={(e) => setDomain(e.target.value)} dir="ltr" placeholder="nx.sa" required />
          </Field>
        </div>
        <div className="min-w-0 sm:w-52">
          <Field label="محددات DKIM" hint="افصل بينها بفاصلة.">
            <Input value={selectors} onChange={(e) => setSelectors(e.target.value)} dir="ltr" placeholder="resend,google" />
          </Field>
        </div>
        <Button type="submit" disabled={busy}><RefreshCw className={cn("size-4", busy && "animate-spin")} />{busy ? "قاعد يفحص…" : "افحص الآن"}</Button>
      </form>
      <Notice msg={msg} />
      {result ? (
        <div className="space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-sm font-bold" role="status">
            <Globe className="size-4 text-primary" aria-hidden />
            نتيجة <span dir="ltr">{domain}</span>:
            <Badge variant={result.overall === "ok" ? "success" : result.overall === "warn" ? "warning" : "danger"}>
              {result.overall === "ok" ? "كل الفحوص سليمة" : result.overall === "warn" ? "فيه ما يحتاج انتباه" : "فيه نقص لازم يتصلح"}
            </Badge>
            <span className="text-[13px] font-normal text-muted-foreground">محددات DKIM المفحوصة: <span dir="ltr">{result.dkimSelectorsChecked.join(", ")}</span></span>
          </p>
          {result.checks.map((c) => {
            const meta = DNS_META[c.kind];
            const st = statusMeta(c.status);
            return (
              <article key={c.kind} className="rounded-2xl border border-border/70 bg-card p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="font-extrabold">{meta?.title ?? c.kind.toUpperCase()}</h4>
                  <Badge variant={st.v} className="ms-auto"><st.Icon className="size-3.5" aria-hidden />{st.t}</Badge>
                </div>
                <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{meta?.what}</p>
                <p className="mt-2 text-[13px] font-semibold leading-relaxed">{c.detail}</p>
                {c.record ? (
                  <p className="mt-2 break-all rounded-lg bg-muted/50 px-3 py-2 font-mono text-[13px] leading-relaxed" dir="ltr">{c.record}</p>
                ) : null}
                {c.status !== "ok" ? (
                  <div className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3">
                    <p className="flex items-center gap-1.5 text-[13px] font-extrabold text-amber-800 dark:text-amber-200">
                      <Wrench className="size-4" aria-hidden />كيف تصلحه خطوة بخطوة
                    </p>
                    <p className="mt-1.5 text-[13px] leading-relaxed">{c.fixAr}</p>
                    <ol className="mt-2 list-decimal space-y-1 ps-5 text-[13px] leading-relaxed">
                      {(meta?.steps ?? []).map((s, i) => <li key={i}>{s}</li>)}
                    </ol>
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : busy ? (
        <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground" role="status">قاعد يفحص سجلات SPF وDKIM وDMARC فعلياً…</p>
      ) : null}
    </div>
  );
}

export function DeliverabilityCenter({
  periods, trend30, alerts, defaultDomain,
}: {
  periods: Record<string, Period>; trend30: TrendDay[]; alerts: string[]; defaultDomain: string;
}) {
  const [days, setDays] = useState("30");
  const p = periods[days] ?? periods["30"];
  const level = LEVEL[(p?.health.level as keyof typeof LEVEL) ?? "no_data"] ?? LEVEL.no_data;

  return (
    <div className="space-y-5">
      {alerts.length ? (
        <div role="alert" className="rounded-2xl border border-amber-500/40 bg-amber-500/[0.07] p-4">
          <p className="flex items-center gap-2 font-extrabold text-amber-800 dark:text-amber-200">
            <BellRing className="size-5" aria-hidden />تنبيهات سلامة الإرسال
          </p>
          <ul className="mt-1.5 list-disc space-y-1 ps-5 text-[13px] leading-relaxed">
            {alerts.map((a, i) => <li key={i}>{a}</li>)}
          </ul>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">يصلك تنبيه داخل المنصة مرة باليوم إذا أوقفنا الإرسال التلقائي لارتفاع الرسائل المرتدة أو الشكاوى. تقدر تعدل حدود الإيقاف من أول هذا القسم.</p>
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <level.Icon className="size-5 text-primary" aria-hidden />أرقام الإرسال وحدود الأمان
            <Badge variant={level.badge} className="ms-auto">{level.label}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div role="tablist" aria-label="فترة الأرقام" className="flex flex-wrap gap-1.5">
            {["7", "30", "90"].map((d) => (
              <button key={d} role="tab" aria-selected={days === d} type="button" onClick={() => setDays(d)}
                className={cn("inline-flex min-h-11 items-center rounded-xl px-4 text-sm transition-colors",
                  days === d ? "bg-primary font-extrabold text-primary-foreground" : "border border-border font-semibold text-muted-foreground hover:bg-accent/60 hover:text-foreground")}>
                آخر {d} {d === "7" ? "أيام" : "يوم"}
              </button>
            ))}
            <span className="ms-auto inline-flex min-h-11 items-center text-[13px] text-muted-foreground tabular-nums">
              خرجت للمزود بالفترة شاملة المرتدة {num(p.input.sent)} · وصلت {num(p.input.delivered)} · ألغوا اشتراكهم {num(p.input.unsubscribed)} ({p.health.unsubscribeRate}%) · دخلوا قائمة المنع {num(p.input.suppressedTotal ?? p.input.unsubscribed)}
            </span>
          </div>

          {p.input.sent === 0 ? (
            <p className="rounded-xl border border-dashed border-border px-4 py-6 text-center text-[13px] text-muted-foreground">
              ما فيه إرسال في الفترة هذي — الأرقام وحدود الأمان تظهر بعد أول إرسال.
            </p>
          ) : (
            <>
              <div className="grid gap-3 md:grid-cols-2">
                <RateBar label="الارتداد" rate={p.health.bounceRate} watch={2} danger={5} count={p.input.bounced} />
                <RateBar label="شكاوى المزعج" rate={p.health.complaintRate} watch={0.1} danger={0.3} count={p.input.complained} />
              </div>
              {p.health.notes.map((n) => <p key={n} className="text-[13px] font-semibold leading-relaxed" role="status">{n}</p>)}
            </>
          )}
          <p className="border-t border-border/60 pt-3 text-[13px] leading-relaxed text-muted-foreground">
            «ألغوا اشتراكهم» تعني فقط من ضغط إلغاء الاشتراك فعلاً. «دخلوا قائمة المنع» أوسع: تشمل من ارتدت رسالته أو اشتكى أو مُنع يدوياً. كلهم ما نرسل لهم مرة ثانية.
            هذي الأرقام للمتابعة والتنبيه. قرار إيقاف الإرسال التلقائي وحدوده موجود في أول هذا القسم: «إيقاف الإرسال التلقائي إذا ارتفعت الرسائل المرتدة أو الشكاوى».
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>الاتجاه اليومي — آخر 30 يوم</CardTitle></CardHeader>
        <CardContent><Trend trend={trend30} /></CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Globe className="size-5 text-primary" aria-hidden />فحص SPF وDKIM وDMARC</CardTitle>
        </CardHeader>
        <CardContent><DnsChecker defaultDomain={defaultDomain} /></CardContent>
      </Card>
    </div>
  );
}
