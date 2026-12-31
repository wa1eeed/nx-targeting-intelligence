"use client";

import { useState } from "react";
import {
  Users, Eye, MousePointerClick, CalendarCheck, UserCheck, Sprout, Link2, Copy, Check, ExternalLink,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { Notice, Empty, fmtDateTime, num, type Msg } from "./shared";

export type Conversion = {
  days: number; visits: number; uniqueVisitors: number; leads: number;
  confirmedSubscribers: number; bookings: number;
  leadRatePercent: number; subscribeRatePercent: number; bookingRatePercent: number;
  byUtmCampaign: { utmCampaign: string; visits: number }[];
};
export type SubscriberRow = {
  id: string; email: string; name: string | null; phone: string | null;
  status: string; consentSource: string | null; consentAt: string | null;
  confirmedAt: string | null; unsubscribedAt: string | null; createdAt: string;
  companyName: string | null;
  enrollments: { status: string; currentStep: number; nextDueAt: string | null; exitReason: string | null }[];
};
export type VisitRow = {
  id: string; slug: string | null; path: string; referrer: string | null;
  utmSource: string | null; utmMedium: string | null; utmCampaign: string | null;
  companyName: string | null; contactName: string | null; subscriberEmail: string | null;
  createdAt: string;
};

const SUB_STATUS: Record<string, { label: string; variant: "success" | "warning" | "muted" }> = {
  confirmed: { label: "مؤكد — داخل التغذية", variant: "success" },
  pending: { label: "بانتظار التأكيد", variant: "warning" },
  unsubscribed: { label: "ألغى الاشتراك", variant: "muted" },
};
const NURTURE_STEP = ["الترحيب", "مشاركة قيمة", "الاتصال"];
const EXIT_LABEL: Record<string, string> = {
  replied: "رد علينا", booked: "حجز اجتماعاً", unsubscribed: "ألغى الاشتراك", owner_stopped: "أوقفته أنت",
};

function Funnel({ c }: { c: Conversion }) {
  const stages = [
    { label: "زيارات الصفحات", value: c.visits, sub: `${num(c.uniqueVisitors)} زائر فريد`, Icon: Eye },
    { label: "عملاء ملتقطون", value: c.leads, sub: `تحويل ${c.leadRatePercent}% من الزيارات`, Icon: MousePointerClick },
    { label: "مشتركون مؤكدون", value: c.confirmedSubscribers, sub: `تحويل ${c.subscribeRatePercent}% من الزيارات`, Icon: UserCheck },
    { label: "حجوزات اجتماع", value: c.bookings, sub: `تحويل ${c.bookingRatePercent}% من الزيارات`, Icon: CalendarCheck },
  ];
  const max = Math.max(1, ...stages.map((s) => s.value));
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {stages.map((s) => (
        <div key={s.label} className="rounded-2xl border border-border/70 bg-background/60 p-3.5">
          <p className="flex items-center gap-1.5 text-[13px] font-bold text-muted-foreground">
            <s.Icon className="size-4 text-primary" aria-hidden />{s.label}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums">{num(s.value)}</p>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(s.value ? 4 : 0, (s.value / max) * 100)}%` }} />
          </div>
          <p className="mt-1.5 text-[13px] text-muted-foreground tabular-nums">{s.sub}</p>
        </div>
      ))}
    </div>
  );
}

export function LandingGrowth({ conversion, subscribers, counts, visits, appUrl }: {
  conversion: Conversion; subscribers: SubscriberRow[];
  counts: Record<string, number>; visits: VisitRow[]; appUrl: string;
}) {
  const [days, setDays] = useState(conversion.days);
  const [conv, setConv] = useState(conversion);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [q, setQ] = useState("");
  const [copied, setCopied] = useState(false);
  const subscribeUrl = `${appUrl}/subscribe`;

  const changeDays = async (d: number) => {
    setDays(d); setBusy(true); setMsg(null);
    try {
      const res = await fetch(`/api/growth/conversion?days=${d}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "failed");
      setConv(data);
    } catch {
      setMsg({ kind: "error", text: "تعذّر جلب تقرير التحويل — حاول مرة ثانية." });
    } finally { setBusy(false); }
  };

  const shownSubs = subscribers.filter((s) =>
    (statusFilter === "all" || s.status === statusFilter) &&
    (!q || s.email.includes(q.toLowerCase()) || (s.name ?? "").includes(q)));

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <MousePointerClick className="size-5 text-primary" aria-hidden />تقرير التحويل — من الزيارة للحجز
            <span className="ms-auto flex flex-wrap gap-1.5" role="group" aria-label="فترة التقرير">
              {[7, 30, 90].map((d) => (
                <button key={d} type="button" aria-pressed={days === d} disabled={busy} onClick={() => changeDays(d)}
                  className={cn("inline-flex min-h-11 items-center rounded-xl px-3.5 text-[13px] transition-colors",
                    days === d ? "bg-primary font-extrabold text-primary-foreground" : "border border-border font-semibold text-muted-foreground hover:bg-accent/60")}>
                  آخر {d} {d === 7 ? "أيام" : "يوم"}
                </button>
              ))}
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Notice msg={msg} />
          {conv.visits === 0 && conv.leads === 0 ? (
            <Empty title="لا زيارات مسجلة في الفترة هذي"
              desc="الزيارات تنسجل من صفحات العرض المنشورة مع UTM وترتبط بالعميل المحتمل أو الجهة إذا عرفنا الزائر. انشر صفحة وشارك رابطها بحملة UTM لتبدأ الأرقام." />
          ) : <Funnel c={conv} />}
          {conv.byUtmCampaign.length ? (
            <div>
              <p className="mb-2 text-sm font-extrabold">الزيارات حسب حملة UTM</p>
              <ul className="space-y-1.5">
                {conv.byUtmCampaign.slice(0, 8).map((c) => (
                  <li key={c.utmCampaign} className="flex items-center gap-2 text-[13px]">
                    <span className="min-w-0 flex-1 truncate font-semibold" dir="auto">{c.utmCampaign}</span>
                    <span className="h-2 w-32 overflow-hidden rounded-full bg-muted" aria-hidden>
                      <span className="block h-full rounded-full bg-primary/80"
                        style={{ width: `${(c.visits / Math.max(1, conv.byUtmCampaign[0].visits)) * 100}%` }} />
                    </span>
                    <span className="tabular-nums text-muted-foreground">{num(c.visits)} زيارة</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Link2 className="size-5 text-primary" aria-hidden />نموذج الاشتراك العام</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-[13px] leading-relaxed">
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-border/70 bg-muted/30 p-3.5">
            <p className="min-w-0 flex-1 break-all font-mono text-[13px] font-bold" dir="ltr">{subscribeUrl}</p>
            <Button size="sm" variant="outline" onClick={() => { navigator.clipboard?.writeText(subscribeUrl); setCopied(true); setTimeout(() => setCopied(false), 1600); }}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}{copied ? "اننسخ" : "نسخ الرابط"}
            </Button>
            <Button size="sm" variant="ghost" asChild>
              <a href="/subscribe" target="_blank" rel="noreferrer"><ExternalLink className="size-4" />معاينة</a>
            </Button>
          </div>
          <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
            <li><b className="text-foreground">موافقة صريحة إلزامية</b> — بدون تعليم خانة الموافقة يرفض النموذج الاشتراك.</li>
            <li><b className="text-foreground">تأكيد مزدوج (double opt-in)</b> — المشترك يبقى «بانتظار التأكيد» لين يضغط رابط التأكيد خلال 48 ساعة؛ بدونه ما يدخل التغذية أبداً.</li>
            <li>رابط التأكيد يُسلّم عبر مسار معتمد قائم — الخدمة ما ترسله بنفسها، وما فيه إرسال تلقائي جديد.</li>
            <li>نفس الموافقة تنطبق على نموذج صفحة العرض: موافقة + بريد = تبدأ التأكيد المزدوج.</li>
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex flex-wrap items-center gap-2">
            <Users className="size-5 text-primary" aria-hidden />المشتركون والتغذية
            <span className="ms-auto flex flex-wrap gap-1.5 text-[13px] font-normal text-muted-foreground tabular-nums">
              <Badge variant="success">مؤكد {num(counts.confirmed ?? 0)}</Badge>
              <Badge variant="warning">بانتظار التأكيد {num(counts.pending ?? 0)}</Badge>
              <Badge variant="muted">ألغى {num(counts.unsubscribed ?? 0)}</Badge>
            </span>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="flex items-start gap-1.5 text-[13px] leading-relaxed text-muted-foreground">
            <Sprout className="mt-0.5 size-4 shrink-0 text-emerald-600" aria-hidden />
            <span>
              التغذية للمؤكدين فقط: 3 خطوات على شكل <b className="text-foreground">مهام لك</b> (ترحيب، مشاركة قيمة من نشاط المشترك، اتصال) — ما نرسل تلقائياً.
              والخروج فوري عند رد أو حجز أو إلغاء، مع إلغاء مهام التغذية المعلقة.
            </span>
          </p>
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-0 flex-1 sm:min-w-[14rem]">
              <label htmlFor="sub-q" className="mb-1.5 block text-sm font-medium">بحث بالاسم أو البريد</label>
              <Input id="sub-q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث…" />
            </div>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="تصفية المشتركين بالحالة">
              {[["all", "الكل"], ["confirmed", "مؤكد"], ["pending", "بانتظار التأكيد"], ["unsubscribed", "ألغى"]].map(([v, l]) => (
                <button key={v} type="button" aria-pressed={statusFilter === v} onClick={() => setStatusFilter(v)}
                  className={cn("inline-flex min-h-11 items-center rounded-xl px-3.5 text-[13px] transition-colors",
                    statusFilter === v ? "bg-primary font-extrabold text-primary-foreground" : "border border-border font-semibold text-muted-foreground hover:bg-accent/60")}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          {shownSubs.length === 0 ? (
            <Empty title={subscribers.length ? "ما لقينا مشتركاً يطابق" : "لا مشتركون بعد"}
              desc={subscribers.length ? "جرّب بحثاً ثانياً أو امسح التصفية." : "شارك رابط نموذج الاشتراك، وكل من يوافق ويؤكد يظهر هنا ويدخل التغذية بمهام لك."} />
          ) : (
            <ul className="divide-y divide-border/60">
              {shownSubs.slice(0, 50).map((s) => {
                const st = SUB_STATUS[s.status] ?? { label: s.status, variant: "muted" as const };
                const en = s.enrollments[0];
                return (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold">
                        {s.name || "بدون اسم"} <span dir="ltr" className="font-normal text-muted-foreground">{s.email}</span>
                        {s.companyName ? <span className="font-normal text-muted-foreground"> · {s.companyName}</span> : null}
                      </p>
                      <p className="text-[13px] leading-relaxed text-muted-foreground">
                        وافق {fmtDateTime(s.consentAt)}{s.consentSource ? ` عبر ${s.consentSource}` : ""}
                        {s.confirmedAt ? ` · أكّد ${fmtDateTime(s.confirmedAt)}` : ""}
                        {s.unsubscribedAt ? ` · ألغى ${fmtDateTime(s.unsubscribedAt)}` : ""}
                      </p>
                      {en ? (
                        <p className="text-[13px] leading-relaxed text-muted-foreground">
                          التغذية: {en.status === "active"
                            ? <>نشطة — الخطوة {Math.min(en.currentStep + 1, 3)} من 3 ({NURTURE_STEP[Math.min(en.currentStep, 2)]}){en.nextDueAt ? ` · الجاية ${fmtDateTime(en.nextDueAt)}` : ""}</>
                            : en.status === "completed" ? "اكتملت خطواتها الثلاث"
                            : <>خرج{en.exitReason ? ` (${EXIT_LABEL[en.exitReason] ?? en.exitReason})` : ""}</>}
                        </p>
                      ) : s.status === "pending" ? (
                        <p className="text-[13px] text-muted-foreground">التغذية ما تبدأ إلا بعد تأكيده بنفسه.</p>
                      ) : null}
                    </div>
                    <Badge variant={st.variant}>{st.label}</Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Eye className="size-5 text-primary" aria-hidden />زيارات الصفحات الأخيرة ({visits.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {visits.length === 0 ? (
            <Empty title="لا زيارات مسجلة بعد"
              desc="زيارات صفحات العرض تنسجل هنا مع مصدرها (UTM) وترتبط بالعميل المحتمل أو جهة الاتصال أو المشترك متى عرفناه." />
          ) : (
            <ul className="divide-y divide-border/60">
              {visits.slice(0, 30).map((v) => {
                const who = v.companyName || v.contactName || v.subscriberEmail;
                return (
                  <li key={v.id} className="flex flex-wrap items-center gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold">
                        <span dir="ltr" className="font-mono text-[13px]">{v.path}</span>
                        {who ? <span className="font-normal text-muted-foreground"> · {who}</span> : <span className="font-normal text-muted-foreground"> · زائر غير معروف</span>}
                      </p>
                      <p className="flex flex-wrap gap-x-2 text-[13px] text-muted-foreground">
                        <span>{fmtDateTime(v.createdAt)}</span>
                        {v.utmCampaign ? <span>حملة <span dir="ltr" className="font-semibold">{v.utmCampaign}</span></span> : null}
                        {v.utmSource ? <span>مصدر <span dir="ltr" className="font-semibold">{v.utmSource}{v.utmMedium ? `/${v.utmMedium}` : ""}</span></span> : null}
                        {v.referrer ? <span className="max-w-full truncate">من <span dir="ltr">{v.referrer}</span></span> : null}
                      </p>
                    </div>
                    {who ? <Badge variant="success">مرتبطة بعميل محتمل/جهة</Badge> : <Badge variant="muted">غير مرتبطة</Badge>}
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
