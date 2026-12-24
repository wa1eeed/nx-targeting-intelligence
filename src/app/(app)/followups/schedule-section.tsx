import Link from "next/link";
import { CalendarClock, Clock, Send, Inbox, ArrowLeft } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, EmailStatusBadge } from "@/lib/labels";
import { Timestamp } from "@/components/ui/timestamp";
import { Countdown } from "@/components/ui/countdown";
import { getSchedule } from "@/lib/services/stats";
import { sliceLabel, latestLabel } from "@/lib/metrics";

const companyName = (c: any) => c?.nameAr || c?.nameEn || "—";

function OppRow({ o, accent }: { o: any; accent: string }) {
  return (
    <Link href={`/opportunities/${o.id}`} className="group relative flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-accent/50">
      <span className={`absolute inset-y-2 right-0 w-1 rounded-full ${accent}`} />
      <div className="min-w-0 ps-2">
        <div className="text-sm font-semibold truncate group-hover:text-primary transition-colors">{o.need}</div>
        <div className="text-xs text-muted-foreground truncate">{companyName(o.company)}</div>
      </div>
      <div className="flex flex-col items-end gap-1 shrink-0">
        <OpportunityStatusBadge status={o.status} />
        {o.followupAt ? <Countdown dueAt={o.followupAt} /> : null}
      </div>
    </Link>
  );
}

export async function ScheduleSection() {
  const { due, upcoming, recentSent, dueTotal, upcomingTotal, sentTotal } = await getSchedule();
  return (
    <div>
      <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 mb-5">
        {[
          { label: "مستحقّة الآن (الكل)", value: dueTotal, cls: "text-amber-800 dark:text-amber-300" },
          { label: "قادمة (الكل)", value: upcomingTotal, cls: "text-primary" },
          { label: `أُرسلت (${latestLabel(30, sentTotal)} في القائمة)`, value: sentTotal, cls: "text-emerald-700 dark:text-emerald-300" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl border border-border/70 bg-card px-4 py-3 card-elev">
            <div className={`text-2xl font-extrabold tabular-nums ${k.cls}`}>{k.value}</div>
            <div className="text-xs text-muted-foreground mt-0.5">{k.label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <Card className="border-amber-500/25">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><Clock className="size-4 text-amber-500" />متابعات مستحقّة ({dueTotal}){sliceLabel(due.length, dueTotal) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(due.length, dueTotal)}</span> : null}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {due.length ? (
                <div className="space-y-0.5">{due.map((o) => <OppRow key={o.id} o={o} accent="bg-amber-500" />)}</div>
              ) : (
                <EmptyState icon={<Clock className="size-6" />} title="لا متابعات مستحقّة" description="كل المتابعات ضمن مواعيدها — أحسنت." />
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" />متابعات قادمة ({upcomingTotal}){sliceLabel(upcoming.length, upcomingTotal) ? <span className="text-xs font-medium text-muted-foreground">{sliceLabel(upcoming.length, upcomingTotal)}</span> : null}</CardTitle>
            </CardHeader>
            <CardContent className="pt-0">
              {upcoming.length ? (
                <div className="space-y-0.5">{upcoming.map((o) => <OppRow key={o.id} o={o} accent="bg-primary/60" />)}</div>
              ) : (
                <p className="text-sm text-muted-foreground py-2">لا متابعات مجدولة قادمة.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2"><Send className="size-4 text-emerald-500" />أُرسل مؤخراً</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {recentSent.length ? (
              <div className="divide-y divide-border/60">
                {recentSent.map((e) => (
                  <div key={e.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold truncate">{e.subject}</div>
                        <div className="text-xs text-muted-foreground truncate flex items-center gap-1.5" dir="ltr">
                          <span>{e.toEmail}</span>{e.company ? <span dir="rtl" className="opacity-80">· {companyName(e.company)}</span> : null}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <EmailStatusBadge status={e.status} />
                        <Timestamp value={e.sentAt} className="text-xs text-muted-foreground" />
                      </div>
                    </div>
                    {e.opportunityId ? (
                      <Link href={`/opportunities/${e.opportunityId}`} className="mt-1 inline-flex items-center gap-1 text-xs text-primary hover:gap-1.5 transition-all">
                        عرض الفرصة <ArrowLeft className="size-3" />
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Inbox className="size-6" />} title="لم تُرسَل رسائل بعد" description="ستظهر الرسائل المُرسلة بتوقيتها فور إرسال أول رسالة." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
