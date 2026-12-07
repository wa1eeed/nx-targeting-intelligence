import Link from "next/link";
import { CalendarClock, Clock, Mail, Send, Inbox } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, EmailStatusBadge } from "@/lib/labels";
import { formatDate, formatDateTime } from "@/lib/utils";
import { getSchedule } from "@/lib/services/stats";

export const dynamic = "force-dynamic";

function companyName(c: any) {
  return c?.nameAr || c?.nameEn || "—";
}

export default async function SchedulePage() {
  const { due, upcoming, recentSent } = await getSchedule();

  return (
    <div>
      <PageHeader
        icon={<CalendarClock className="size-5" />}
        title="الجدول الزمني"
        description="متى أُرسلت الرسائل، وما المتابعات المستحقّة والقادمة — في مكان واحد لمتابعة الإيقاع."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="space-y-5">
          <Card className="border-amber-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Clock className="size-4 text-amber-500" />متابعات مستحقّة ({due.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {due.length ? (
                <div className="divide-y divide-border">
                  {due.map((o) => (
                    <Link key={o.id} href={`/opportunities/${o.id}`} className="flex items-start justify-between gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.need}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{companyName(o.company)}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <OpportunityStatusBadge status={o.status} />
                        <span className="text-[11px] text-amber-600 dark:text-amber-400 tabular-nums" dir="ltr">{formatDate(o.followupAt)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا متابعات مستحقّة الآن.</p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><CalendarClock className="size-4 text-primary" />متابعات قادمة ({upcoming.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {upcoming.length ? (
                <div className="divide-y divide-border">
                  {upcoming.map((o) => (
                    <Link key={o.id} href={`/opportunities/${o.id}`} className="flex items-start justify-between gap-3 py-2.5 -mx-2 px-2 rounded-lg hover:bg-accent transition-colors">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{o.need}</div>
                        <div className="text-[11px] text-muted-foreground truncate">{companyName(o.company)}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <OpportunityStatusBadge status={o.status} />
                        <span className="text-[11px] text-muted-foreground tabular-nums" dir="ltr">{formatDate(o.followupAt)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">لا متابعات مجدولة قادمة.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Send className="size-4 text-primary" />أُرسل مؤخراً ({recentSent.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {recentSent.length ? (
              <div className="divide-y divide-border">
                {recentSent.map((e) => (
                  <div key={e.id} className="py-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium truncate">{e.subject}</div>
                        <div className="text-[11px] text-muted-foreground truncate" dir="ltr">{e.toEmail}{e.company ? ` · ${companyName(e.company)}` : ""}</div>
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <EmailStatusBadge status={e.status} />
                        <span className="text-[11px] text-muted-foreground tabular-nums" dir="ltr">{formatDateTime(e.sentAt)}</span>
                      </div>
                    </div>
                    {e.opportunityId ? (
                      <Link href={`/opportunities/${e.opportunityId}`} className="text-[11px] text-primary hover:underline">عرض الفرصة ←</Link>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : (
              <EmptyState icon={<Inbox className="size-6" />} title="لم تُرسَل رسائل بعد" description="ستظهر هنا الرسائل المُرسلة بتوقيتها فور إرسال أول رسالة." />
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
