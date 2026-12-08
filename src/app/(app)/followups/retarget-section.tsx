import Link from "next/link";
import { Flame, Clock, Target, PlayCircle, PauseCircle, Zap, FileEdit, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, PriorityBadge } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { getJourneyDue, JOURNEY_TRIGGER_LABEL, parseJourney } from "@/lib/services/journey";
import { startJourneyStepAction, parkOpportunityAction, retargetAllViaClaudeAction } from "@/lib/actions/opportunities";
import { RetargetMenu, FollowupMenu } from "@/components/retarget-menu";

export async function RetargetSection() {
  const [journeyDue, opps] = await Promise.all([
    getJourneyDue(),
    prisma.opportunity.findMany({
      where: { status: { in: ["New", "Qualified", "Contacted", "Replied"] } },
      include: { company: true, campaign: true, emails: { orderBy: { createdAt: "desc" } } },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
  ]);

  const dueOppIds = new Set(journeyDue.map((d) => d.opportunityId));
  const needAttention = opps
    .map((o) => {
      const timing = outreachTiming(o.emails as any);
      const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
      const j = parseJourney((o as any).campaign?.journey);
      const hasJourney = !!(j.enabled && j.steps?.length);
      return { o, timing, rec, hasJourney };
    })
    .filter((x) => !dueOppIds.has(x.o.id) && (x.rec || x.timing.awaitingReply))
    .sort((a, b) => {
      const w = (t?: string) => (t === "cold" ? 3 : t === "due" ? 2 : t === "warn" ? 1 : 0);
      return w(b.rec?.tone) - w(a.rec?.tone) || (b.timing.daysSince ?? 0) - (a.timing.daysSince ?? 0);
    });

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 mb-5">
        <div className="rounded-2xl border border-primary/20 bg-primary/[0.04] px-4 py-3 card-elev">
          <div className="text-2xl font-extrabold tabular-nums text-primary">{journeyDue.length}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">خطوات مسار مستحقّة</div>
        </div>
        <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.04] px-4 py-3 card-elev">
          <div className="text-2xl font-extrabold tabular-nums text-amber-600 dark:text-amber-400">{needAttention.length}</div>
          <div className="text-[11px] text-muted-foreground mt-0.5">تحتاج متابعة/إعادة استهداف</div>
        </div>
      </div>

      <Card className="mb-5">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2"><PlayCircle className="size-4 text-primary" />خطوات المسار المستحقّة</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {journeyDue.length ? (
            <div className="space-y-2">
              {journeyDue.map((d) => (
                <div key={`${d.opportunityId}-${d.step.id}`} className="flex items-center justify-between gap-3 flex-wrap rounded-xl border border-border/60 bg-muted/20 px-3.5 py-3">
                  <div className="min-w-0">
                    <Link href={`/opportunities/${d.opportunityId}`} className="text-sm font-semibold hover:text-primary transition-colors">{d.company}</Link>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" />{d.reason} · منذ {d.daysSince}ي</span>
                      <span>· {d.campaign}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5">{d.step.name || JOURNEY_TRIGGER_LABEL[d.step.trigger.on]}</span>
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${d.step.action === "auto_send" ? "bg-primary/12 text-primary" : "bg-amber-500/12 text-amber-600 dark:text-amber-400"}`}>
                        {d.step.action === "auto_send" ? <Zap className="size-3" /> : <FileEdit className="size-3" />}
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
        <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2"><Flame className="size-4 text-amber-500" />تحتاج متابعة أو إعادة استهداف</CardTitle>
          {needAttention.length ? (
            <form action={retargetAllViaClaudeAction}>
              <input type="hidden" name="ids" value={needAttention.map((x) => x.o.id).join(",")} />
              <Button type="submit" size="sm" variant="outline">
                <Sparkles className="size-4" />إطلاق إعادة الاستهداف للكل
              </Button>
            </form>
          ) : null}
        </CardHeader>
        <CardContent className="pt-0">
          {needAttention.length ? (
            <div className="divide-y divide-border/60">
              {needAttention.map(({ o, timing, rec, hasJourney }) => (
                <div key={o.id} className="flex items-center justify-between gap-3 flex-wrap py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Link href={`/opportunities/${o.id}`} className="text-sm font-semibold hover:text-primary transition-colors truncate">{o.need}</Link>
                      <OpportunityStatusBadge status={o.status} />
                      <PriorityBadge priority={o.priority} />
                      {rec ? (
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${rec.tone === "cold" ? "bg-destructive/12 text-destructive" : rec.tone === "due" ? "bg-primary/12 text-primary" : "bg-amber-500/12 text-amber-600 dark:text-amber-400"}`}>{rec.label}</span>
                      ) : null}
                    </div>
                    <div className="text-[11px] text-muted-foreground mt-1">
                      {o.company?.nameAr || o.company?.nameEn}
                      {o.campaign ? ` · ${o.campaign.name}` : ""}
                      {timing.awaitingReply ? ` · بانتظار الرد منذ ${timing.daysSince}ي` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <RetargetMenu id={o.id} hasJourney={hasJourney} />
                    <FollowupMenu id={o.id} />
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
