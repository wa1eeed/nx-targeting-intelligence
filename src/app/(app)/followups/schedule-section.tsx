import Link from "next/link";
import { CalendarClock, Clock, Send, Inbox, ArrowLeft, Bot, Hand, History, TriangleAlert } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, EmailStatusBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { Countdown } from "@/components/ui/countdown";
import { Pagination, parsePage } from "@/components/ui/pagination";
import { getSchedule } from "@/lib/services/stats";
import { getOpportunityMessagePreviews } from "@/lib/services/message-previews";
import { getEmailSignature } from "@/lib/services/settings";
import { OpportunityMessagePreview } from "@/components/outreach/opportunity-message-preview";

const companyName = (c: any) => c?.nameAr || c?.nameEn || "—";

/**
 * «المواعيد» clarified (owner 2026-12-27): three different things were
 * sharing one ambiguous «قادمة» number. Now each group names its unit,
 * scope and who acts:
 *  1. Manual follow-up reminders — opportunity.followupAt, owner's decision.
 *  2. Automated journey messages «مجدولة لاحقاً» — no owner action, closings
 *     auto-send at due if no reply/bounce/unsubscribe.
 *  3. Sent history — dispatched mail, all campaigns.
 * Every list paginates independently (distinct query params, tab preserved).
 */
export async function ScheduleSection({ searchParams = {} }: { searchParams?: Record<string, string | undefined> }) {
  const s = await getSchedule({
    due: parsePage(searchParams.duePage),
    upcoming: parsePage(searchParams.upcomingPage),
    auto: parsePage(searchParams.autoPage),
    sent: parsePage(searchParams.sentPage),
  });
  const [previews, signature] = await Promise.all([
    getOpportunityMessagePreviews([...s.due, ...s.upcoming].map((o: any) => o.id)),
    getEmailSignature(),
  ]);
  const baseParams = {
    tab: "schedule",
    duePage: s.duePage > 1 ? String(s.duePage) : undefined,
    upcomingPage: s.upcomingPage > 1 ? String(s.upcomingPage) : undefined,
    autoPage: s.autoPage > 1 ? String(s.autoPage) : undefined,
    sentPage: s.sentPage > 1 ? String(s.sentPage) : undefined,
  };
  const pager = (total: number, page: number, paramName: string) => (
    <Pagination total={total} page={page} pageSize={s.pageSize} basePath="/followups"
      params={{ ...baseParams, [paramName]: undefined }} paramName={paramName} />
  );

  const kpis = [
    { label: "متابعاتك اللي جاء وقتها", sub: "تذكيرات فرص ضبطتها — قرارك", value: s.dueTotal, cls: "text-amber-800 dark:text-amber-300", icon: Hand },
    { label: "متابعاتك الجاية", sub: "تذكيرات فرص لم يحن موعدها", value: s.upcomingTotal, cls: "text-[#046077]", icon: Hand },
    { label: "رسائل بتطلع لحالها", sub: `لا إجراء منك · منها رسالة أخيرة ${s.closingTotal} · مؤجلة بقرارك ${s.deferredTotal}`, value: s.scheduledLaterTotal, cls: "text-violet-700 dark:text-violet-300", icon: Bot },
    { label: "أُرسلت (كل الحملات)", sub: "خرجت للمزود فعلاً، شاملة المرتدة", value: s.dispatchedTotal, cls: "text-emerald-700 dark:text-emerald-300", icon: History },
  ];

  const oppRow = (o: any, accent: string) => {
    const pv = previews.get(o.id);
    return (
      <div key={o.id} className="relative flex items-center justify-between gap-3 rounded-[18px] px-3 py-2.5 transition-colors hover:bg-[#046077]/[0.05]">
        <span className={`absolute inset-y-2 right-0 w-1 rounded-full ${accent}`} />
        <div className="min-w-0 ps-2">
          <Link href={`/opportunities/${o.id}`} className="block text-sm font-semibold truncate hover:text-primary">{o.need}</Link>
          <div className="text-xs text-muted-foreground truncate">{companyName(o.company)}</div>
          <OpportunityMessagePreview last={pv?.last} next={pv?.next} signature={signature} />
        </div>
        <div className="flex flex-col items-end gap-1 shrink-0">
          <OpportunityStatusBadge status={o.status} />
          {o.followupAt ? <Countdown dueAt={o.followupAt} /> : null}
        </div>
      </div>
    );
  };

  return (
    <div>
      <p className="mb-4 rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.07] to-transparent px-5 py-4 text-[13px] leading-relaxed text-muted-foreground shadow-sm">
        هذه الصفحة تجمع ثلاثة أشياء مختلفة لا تُجمع أعدادها: <b className="text-foreground">متابعات يدوية</b> هي تذكيرات فرص ضبطتها أنت وقرارها عندك،
        و<b className="text-foreground"> رسائل بتطلع لحالها</b> كالختاميات ترسل وحدها عند الاستحقاق إن لم يرد العميل أو يرتد أو يلغِ الاشتراك ولا إجراء منك،
        و<b className="text-foreground"> سجل ما أُرسل</b>. رسائل الحملات الموقوفة مجمّدة ولا تظهر هنا ولا موعد إرسال لها حتى الاستئناف.
      </p>

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 xl:grid-cols-4 gap-3 mb-5">
        {kpis.map((k) => (
          <div key={k.label} className="rounded-[22px] border border-border bg-card px-5 py-4 shadow-sm transition-colors hover:border-primary/30">
            <div className={`flex items-center gap-2 text-[28px] font-extrabold leading-none tabular-nums ${k.cls}`}>
              <k.icon className="size-6 shrink-0" strokeWidth={1.7} aria-hidden />{k.value}
            </div>
            <div className="text-xs font-bold mt-0.5">{k.label}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{k.sub}</div>
          </div>
        ))}
      </div>
      {s.unstampedTotal > 0 ? (
        <p role="alert" className="mb-4 flex items-start gap-2 rounded-[22px] border border-amber-500/40 bg-gradient-to-l from-amber-500/[0.12] to-transparent px-5 py-4 text-sm shadow-sm">
          <TriangleAlert className="size-5 mt-0.5 shrink-0 text-amber-600" strokeWidth={1.7} aria-hidden />
          {s.unstampedTotal} رسالة مجدولة لاحقاً بلا تاريخ استحقاق مختوم — محسوبة في العدد، ولا نخترع لها موعداً.
        </p>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <Card className="rounded-[22px] shadow-sm border-amber-500/25">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Clock className="size-6 shrink-0 text-amber-500" strokeWidth={1.7} aria-hidden />متابعاتك اللي جاء وقتها</CardTitle>
              <p className="text-xs text-muted-foreground">تذكيرات فرص حان موعدها — قرارك: تابع، أجّل، أو أعد الاستهداف من تبويب إعادة الاستهداف.</p>
            </CardHeader>
            <CardContent className="pt-0">
              {s.due.length ? <div className="space-y-0.5">{s.due.map((o: any) => oppRow(o, "bg-amber-500"))}</div>
                : <EmptyState icon={<Clock className="size-6" />} title="ما فيه متابعة حان وقتها" description="أول ما يحين وقت متابعة، تظهر هنا." />}
              {pager(s.dueTotal, s.duePage, "duePage")}
            </CardContent>
          </Card>

          <Card className="rounded-[22px] shadow-sm">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><CalendarClock className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />متابعاتك الجاية</CardTitle>
              <p className="text-xs text-muted-foreground">تذكيرات فرص ضبطتها لموعد قادم — ليست رسائل مجدولة للإرسال.</p>
            </CardHeader>
            <CardContent className="pt-0">
              {s.upcoming.length ? <div className="space-y-0.5">{s.upcoming.map((o: any) => oppRow(o, "bg-primary/60"))}</div>
                : <p className="text-sm text-muted-foreground py-2">لا تذكيرات يدوية قادمة. الرسائل الآلية القادمة في بطاقة «مجدولة لاحقاً».</p>}
              {pager(s.upcomingTotal, s.upcomingPage, "upcomingPage")}
            </CardContent>
          </Card>

          <Card className="rounded-[22px] shadow-sm border-violet-500/25">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Bot className="size-6 shrink-0 text-violet-500" strokeWidth={1.7} aria-hidden />رسائل بتطلع لحالها</CardTitle>
              <p className="text-xs text-muted-foreground">
                رسالة أخيرة {s.closingTotal} · مؤجلة بقرارك {s.deferredTotal} — لا إجراء منك الآن؛ الرسالة أخيرة ترسل آلياً عند الاستحقاق إن لم يرد العميل أو يرتد أو يلغِ الاشتراك.{" "}
                <Link href="/messages?tab=outgoing&campaignId=__active__" className="font-semibold text-[#046077] hover:underline">كلها في صفحة الرسائل</Link>
              </p>
            </CardHeader>
            <CardContent className="pt-0">
              {s.scheduledLater.length ? (
                <div className="divide-y divide-border/60">
                  {s.scheduledLater.map((e: any) => (
                    <div key={e.id} className="py-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{companyName(e.company)}</div>
                          <div className="text-xs text-muted-foreground truncate">{e.subject}</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            <span className="rounded-full bg-violet-500/10 px-2 py-0.5 font-semibold text-violet-700 dark:text-violet-300">
                              {e.sendHoldReason === "deferred_by_owner" ? "مؤجلة بقرارك" : "رسالة أخيرة"}
                            </span>
                            {e.campaign?.name ? <span>{e.campaign.name}</span> : null}
                            <OpportunityMessagePreview next={e} signature={signature} />
                          </div>
                        </div>
                        <div className="shrink-0 text-left">
                          {e.holdUntil ? <Countdown dueAt={e.holdUntil} />
                            : <span className="text-xs font-semibold text-amber-700 dark:text-amber-300">بلا تاريخ مختوم</span>}
                          <div className="text-xs text-muted-foreground">موعد خروجها</div>
                        </div>
                      </div>
                      {e.opportunityId ? (
                        <Link href={`/opportunities/${e.opportunityId}`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs text-primary hover:underline">
                          عرض الفرصة <ArrowLeft className="size-3" />
                        </Link>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : <EmptyState icon={<Bot className="size-6" />} title="ما فيه رسالة تنتظر موعدها" description="الرسائل الأخيرة المجدولة تظهر هنا بموعدها." />}
              {pager(s.scheduledLaterTotal, s.autoPage, "autoPage")}
            </CardContent>
          </Card>
        </div>

        <Card className="rounded-[22px] shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2"><Send className="size-6 shrink-0 text-emerald-500" strokeWidth={1.7} aria-hidden />أُرسل مؤخراً</CardTitle>
            <p className="text-xs text-muted-foreground">أحدث ما خرج للمزود فعلاً، شاملاً المرتدة — سجل تاريخي لا طابور إرسال.</p>
          </CardHeader>
          <CardContent className="pt-0">
            {s.recentSent.length ? (
              <div className="divide-y divide-border/60">
                {s.recentSent.map((e: any) => (
                  <div key={e.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{e.subject}</div>
                        <div className="text-xs text-muted-foreground truncate flex items-center gap-1.5" dir="ltr">
                          <span>{e.toEmail}</span>{e.company ? <span dir="rtl" className="opacity-80">· {companyName(e.company)}</span> : null}
                        </div>
                        <OpportunityMessagePreview last={e} signature={signature} />
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <EmailStatusBadge status={e.status} />
                        <span className="text-xs text-muted-foreground">أُرسلت <Timestamp value={e.sentAt} className="text-xs" /></span>
                      </div>
                    </div>
                    {e.opportunityId ? (
                      <Link href={`/opportunities/${e.opportunityId}`} className="mt-1 inline-flex min-h-11 items-center gap-1 text-xs text-primary hover:underline">
                        عرض الفرصة <ArrowLeft className="size-3" />
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : <EmptyState icon={<Inbox className="size-6" />} title="ما أرسلنا شيء للحين" description="أول رسالة تطلع تظهر هنا بوقتها." />}
            {pager(s.dispatchedTotal, s.sentPage, "sentPage")}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
