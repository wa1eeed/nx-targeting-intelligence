import Link from "next/link";
import { RotateCcw, Flame, Clock, Target, PlayCircle, CalendarClock, PauseCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader, EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, PriorityBadge } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { getJourneyDue, JOURNEY_TRIGGER_LABEL } from "@/lib/services/journey";
import { startJourneyStepAction, scheduleFollowupAction, parkOpportunityAction } from "@/lib/actions/opportunities";

export const dynamic = "force-dynamic";

export default async function RetargetPage() {
  const [journeyDue, opps] = await Promise.all([
    getJourneyDue(),
    prisma.opportunity.findMany({
      where: { status: { in: ["New", "Qualified", "Contacted", "Replied"] } },
      include: { company: true, campaign: true, emails: { orderBy: { createdAt: "desc" } } },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
  ]);

  // Cold / awaiting-reply opportunities (derived), excluding those already in the
  // journey-due list so each opportunity shows once in the most actionable place.
  const dueOppIds = new Set(journeyDue.map((d) => d.opportunityId));
  const needAttention = opps
    .map((o) => {
      const timing = outreachTiming(o.emails as any);
      const rec = followupRecommendation({
        status: o.status,
        followupAt: o.followupAt,
        daysSince: timing.daysSince,
        awaitingReply: timing.awaitingReply,
      });
      return { o, timing, rec };
    })
    .filter((x) => !dueOppIds.has(x.o.id) && (x.rec || x.timing.awaitingReply))
    .sort((a, b) => {
      const w = (t?: string) => (t === "cold" ? 3 : t === "due" ? 2 : t === "warn" ? 1 : 0);
      return w(b.rec?.tone) - w(a.rec?.tone) || (b.timing.daysSince ?? 0) - (a.timing.daysSince ?? 0);
    });

  return (
    <div>
      <PageHeader
        icon={<RotateCcw className="size-5" />}
        title="إعادة الاستهداف"
        description="طابور واحد للفرص التي تحتاج تحريكاً: خطوات مسار مستحقّة، فرص باردة، وبانتظار رد — حرّكها بضغطة."
      />

      <Card className="mb-5">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><PlayCircle className="size-4 text-primary" />خطوات المسار المستحقّة ({journeyDue.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {journeyDue.length ? (
            <div className="divide-y divide-border">
              {journeyDue.map((d) => (
                <div key={`${d.opportunityId}-${d.step.id}`} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <Link href={`/opportunities/${d.opportunityId}`} className="text-sm font-medium hover:text-primary hover:underline">{d.company}</Link>
                    <div className="text-[11px] text-muted-foreground flex items-center gap-2 flex-wrap mt-0.5">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" />{d.reason} · منذ {d.daysSince}ي</span>
                      <span>· {d.campaign}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5">{d.step.name || JOURNEY_TRIGGER_LABEL[d.step.trigger.on]}</span>
                      <span className={`rounded-full px-2 py-0.5 ${d.step.action === "auto_send" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>
                        {d.step.action === "auto_send" ? "إرسال آلي" : "للمراجعة"}
                      </span>
                    </div>
                  </div>
                  <form action={startJourneyStepAction}>
                    <input type="hidden" name="opportunityId" value={d.opportunityId} />
                    <input type="hidden" name="stepId" value={d.step.id} />
                    <Button type="submit" size="sm"><PlayCircle className="size-4" />تشغيل الخطوة</Button>
                  </form>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<PlayCircle className="size-6" />} title="لا خطوات مستحقّة" description="تظهر هنا خطوات المسار الزمنية (لم تُفتح/لم يُرد) عند استحقاقها." />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Flame className="size-4 text-primary" />تحتاج متابعة أو إعادة استهداف ({needAttention.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {needAttention.length ? (
            <div className="divide-y divide-border">
              {needAttention.map(({ o, timing, rec }) => (
                <div key={o.id} className="py-3 flex items-center justify-between gap-3 flex-wrap">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link href={`/opportunities/${o.id}`} className="text-sm font-medium hover:text-primary hover:underline truncate">{o.need}</Link>
                      <OpportunityStatusBadge status={o.status} />
                      <PriorityBadge priority={o.priority} />
                      {rec ? (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${rec.tone === "cold" ? "bg-destructive/15 text-destructive" : rec.tone === "due" ? "bg-primary/15 text-primary" : "bg-amber-500/15 text-amber-600 dark:text-amber-400"}`}>{rec.label}</span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-0.5">
                      {o.company?.nameAr || o.company?.nameEn}
                      {o.campaign ? ` · ${o.campaign.name}` : ""}
                      {timing.awaitingReply ? ` · بانتظار الرد منذ ${timing.daysSince}ي` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <form action={scheduleFollowupAction}>
                      <input type="hidden" name="id" value={o.id} />
                      <input type="hidden" name="days" value="3" />
                      <Button type="submit" size="sm" variant="outline"><CalendarClock className="size-4" />متابعة ٣ أيام</Button>
                    </form>
                    <form action={parkOpportunityAction}>
                      <input type="hidden" name="id" value={o.id} />
                      <Button type="submit" size="sm" variant="ghost" className="text-muted-foreground"><PauseCircle className="size-4" />تعليق</Button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState icon={<Target className="size-6" />} title="لا شيء يحتاج انتباهاً" description="كل الفرص متابَعة أو حديثة. أحسنت!" />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
