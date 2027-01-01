import Link from "next/link";
import { Flame, Clock, Target, PlayCircle, PauseCircle, Zap, FileEdit, Sparkles, HelpCircle, ChevronDown, Snowflake, CalendarCheck, MailQuestion, Hourglass } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/page-header";
import { OpportunityStatusBadge, priorityLabel } from "@/lib/labels";
import { opportunityDisplayName, companyContextLine } from "@/lib/opportunity-display";
import { prisma } from "@/lib/prisma";
import { outreachTiming, followupRecommendation } from "@/lib/outreach";
import { getJourneyDue, JOURNEY_TRIGGER_LABEL, parseJourney } from "@/lib/services/journey";
import { startJourneyStepAction, parkOpportunityAction, retargetAllViaClaudeAction } from "@/lib/actions/opportunities";
import { RetargetMenu, FollowupMenu } from "@/components/retarget-menu";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { retargetSelection } from "@/lib/mcp-permissions";
import { Pagination, parsePage, paginate } from "@/components/ui/pagination";
import { getOpportunityMessagePreviews } from "@/lib/services/message-previews";
import { getEmailSignature } from "@/lib/services/settings";
import { OpportunityMessagePreview } from "@/components/outreach/opportunity-message-preview";

// The reason an opportunity surfaces here, grouped for scannability. Order is by
// how much they need a decision: cold first, then due, then waiting.
type GroupKey = "cold" | "due" | "warn" | "recent";
const GROUPS: { key: GroupKey; label: string; desc: string; icon: any; dot: string; text: string; border: string; bg: string }[] = [
  { key: "cold", label: "ساكتة من زمان — قرر فيها", desc: "مضى ≥ 30 يوماً دون ردّ. أعِد الاستهداف برسالة جديدة أو علّقها.", icon: Snowflake, dot: "bg-destructive", text: "text-destructive", border: "border-destructive/25", bg: "bg-destructive/[0.04]" },
  { key: "due", label: "جاء وقت متابعتها", desc: "حان موعد المتابعة الذي ضبطته لهذه الفرصة.", icon: CalendarCheck, dot: "bg-[#046077]", text: "text-[#046077]", border: "border-[#046077]/25", bg: "bg-[#046077]/[0.05]" },
  { key: "warn", label: "ما ردوا — جاء وقت المتابعة", desc: "أرسلنا ولم يردّوا منذ ≥ 3 أيام.", icon: MailQuestion, dot: "bg-amber-500", text: "text-amber-800 dark:text-amber-300", border: "border-amber-500/25", bg: "bg-amber-500/[0.04]" },
  { key: "recent", label: "ما ردوا للحين — توّنا مرسلين", desc: "أُرسلت مؤخراً ولم يردّوا بعد (أقل من 3 أيام).", icon: Hourglass, dot: "bg-muted-foreground", text: "text-muted-foreground", border: "border-border", bg: "bg-muted/20" },
];

/** Tab-badge count using the exact same selection as the section below. */
export async function countRetargetAttention(): Promise<number> {
  const [journeyDue, opps] = await Promise.all([
    getJourneyDue(),
    // Slim select only: this badge count runs on EVERY /followups load.
    // Full email bodies for 300 opportunities (the old include) made the
    // queue tab time out in production (2026-12-25) even though the count
    // only reads direction/status/sentAt.
    prisma.opportunity.findMany({
      where: {
        status: { in: ["New", "Qualified", "Contacted", "Meeting", "Quote"] }, journeyStatus: "active",
        // Frozen campaigns need no retarget attention and no new drafts.
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
      } as any,
      select: {
        status: true, followupAt: true,
        emails: { orderBy: { createdAt: "desc" }, select: { direction: true, status: true, sentAt: true, createdAt: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
  ]);
  const need = opps.filter((o: any) => {
    const timing = outreachTiming(o.emails as any);
    const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
    return (rec?.tone ?? (timing.awaitingReply ? "recent" : null)) !== null;
  }).length;
  return journeyDue.length + need;
}

export async function RetargetSection({ searchParams = {} }: { searchParams?: Record<string, string | undefined> }) {
  const [journeyDue, opps] = await Promise.all([
    getJourneyDue(),
    prisma.opportunity.findMany({
      where: {
        status: { in: ["New", "Qualified", "Contacted", "Meeting", "Quote"] }, journeyStatus: "active",
        // Frozen campaigns need no retarget attention and no new drafts.
        OR: [{ campaignId: null }, { campaign: { is: { status: "Active", sendingPaused: false } } }],
      } as any,
      select: {
        id: true, need: true, status: true, priority: true, followupAt: true,
        company: { select: { nameAr: true, nameEn: true } },
        campaign: { select: { name: true, journey: true } },
        emails: { orderBy: { createdAt: "desc" }, select: { direction: true, status: true, sentAt: true, createdAt: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 300,
    }),
  ]);

  const dueOppIds = new Set<string>(journeyDue.map((d: any) => d.opportunityId));
  const needAttention = opps
    .map((o) => {
      const timing = outreachTiming(o.emails as any);
      const rec = followupRecommendation({ status: o.status, followupAt: o.followupAt, daysSince: timing.daysSince, awaitingReply: timing.awaitingReply });
      const j = parseJourney((o as any).campaign?.journey);
      const hasJourney = !!(j.enabled && j.steps?.length);
      const group: GroupKey | null = rec?.tone ?? (timing.awaitingReply ? "recent" : null);
      return { o, timing, rec, hasJourney, group };
    })
    .filter((x): x is typeof x & { group: GroupKey } => x.group !== null);

  const selection = retargetSelection(needAttention.map((x) => ({ id: x.o.id, group: x.group })), dueOppIds);
  const allIds = selection.included.map((x) => x.id);
  const orderedGroups = GROUPS.map((g) => ({
    ...g,
    items: needAttention
      .filter((x) => x.group === g.key)
      .sort((a, b) => (b.timing.daysSince ?? 0) - (a.timing.daysSince ?? 0)),
  })).filter((g) => g.items.length);
  // Pagination (owner 2026-12-27): grouped order preserved, page slices the
  // flattened group sequence; headers show the group's true total.
  const flat = orderedGroups.flatMap((g) => g.items.map((x) => ({ ...x, groupKey: g.key })));
  const retargetPage = paginate(flat, parsePage(searchParams.retargetPage), 15);
  const journeyPage = paginate(journeyDue, parsePage(searchParams.journeyPage), 10);
  const byGroup = orderedGroups
    .map((g) => ({ ...g, total: g.items.length, items: retargetPage.pageItems.filter((x) => x.groupKey === g.key) }))
    .filter((g) => g.items.length);
  const [previews, signature] = await Promise.all([
    getOpportunityMessagePreviews([
      ...retargetPage.pageItems.map((x) => x.o.id),
      ...journeyPage.pageItems.map((d: any) => d.opportunityId),
    ]),
    getEmailSignature(),
  ]);
  const pagerParams = {
    tab: "retarget",
    retargetPage: retargetPage.page > 1 ? String(retargetPage.page) : undefined,
    journeyPage: journeyPage.page > 1 ? String(journeyPage.page) : undefined,
  };

  return (
    <div>
      {/* Self-documenting explainer — how an opportunity lands here & what each action does */}
      <details className="group mb-5 overflow-hidden rounded-[22px] border border-border bg-gradient-to-l from-[#046077]/[0.06] to-transparent shadow-sm">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold [&::-webkit-details-marker]:hidden">
          <HelpCircle className="size-5 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />كيف تعمل إعادة الاستهداف؟
          <ChevronDown className="size-4 ms-auto text-muted-foreground transition-transform group-open:rotate-180" />
        </summary>
        <div className="space-y-3 px-4 pb-4 text-xs leading-relaxed text-muted-foreground">
          <div>
            <div className="font-semibold text-foreground mb-1">متى تظهر الفرصة هنا؟</div>
            فرصة نشطة (جديدة/مؤهّلة/تم التواصل) — من ردّ علينا ما يظهر هنا أبداً، متابعته وقفت آلياً والتواصل الجاي قرارك اليدوي ليست ضمن «متابعات جاء وقتها»، ولها موعد متابعة مضى، أو أرسلنا لها ولم يردّوا. تُرتَّب: الباردة أولاً، فالمستحقّة، فالمنتظِرة.
          </div>
          <div>
            <div className="font-semibold text-foreground mb-1">ماذا تفعل الإجراءات؟</div>
            <ul className="space-y-1">
              <li><span className="font-medium text-foreground">إعادة الاستهداف ▾</span> — ثلاث طرق تنتهي كلها بمسودة <span className="font-medium">للمراجعة قبل الإرسال</span>: صياغة بالذكاء الاصطناعي، أو قالب جاهز، أو إدراج في مسار الحملة الآلي (إن وُجد).</li>
              <li><span className="font-medium text-foreground">متابعة ▾</span> — يضبط تاريخ تذكير (بعد يوم أو 3 أيام أو أسبوع…)؛ تظهر عندها في «المواعيد».</li>
              <li><span className="font-medium text-foreground">تعليق</span> — يوقف متابعة الفرصة ويزيلها من هذه القائمة.</li>
              <li><span className="font-medium text-foreground">إطلاق إعادة الاستهداف</span> — يجهّز مسودات بالذكاء الاصطناعي للباردة/المستحقة/المنتظِرة 3 أيام فأكثر فقط، بعد تأكيد بالعدد؛ التواصل الحديث وخطوات المسار المستحقة مستبعدة.</li>
            </ul>
          </div>
          <div className="flex items-start gap-1.5 text-xs">
            <Sparkles className="size-4 mt-px shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />
            لا شيء يُرسل للعميل دون مراجعتك — عدا خطوات المسار الآلي التي ضبطتها مسبقاً.
          </div>
        </div>
      </details>

      <Card className="rounded-[22px] shadow-sm mb-5">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2"><PlayCircle className="size-6 shrink-0 text-[#046077]" strokeWidth={1.7} aria-hidden />متابعات جاء وقتها</CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {journeyDue.length ? (
            <div className="space-y-2">
              {journeyPage.pageItems.map((d: any) => (
                <div key={`${d.opportunityId}-${d.step.id}`} className="flex items-center justify-between gap-3 flex-wrap rounded-[18px] border border-border bg-gradient-to-l from-[#046077]/[0.05] to-transparent px-3.5 py-3 shadow-sm transition-colors hover:border-primary/30">
                  <div className="min-w-0">
                    <Link href={`/opportunities/${d.opportunityId}`} className="text-sm font-semibold hover:text-primary transition-colors">{d.company}</Link>
                    <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Clock className="size-3" />{d.reason} · منذ {d.daysSince}ي</span>
                      <span>· {d.campaign}</span>
                      <span className="rounded-full bg-muted px-2 py-0.5">{d.step.name || JOURNEY_TRIGGER_LABEL[d.step.trigger.on as keyof typeof JOURNEY_TRIGGER_LABEL]}</span>
                      <OpportunityMessagePreview last={previews.get(d.opportunityId)?.last} next={previews.get(d.opportunityId)?.next} signature={signature} />
                      <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 ${d.step.action === "auto_send" ? "bg-[#046077]/10 text-[#046077]" : "bg-amber-500/12 text-amber-800 dark:text-amber-300"}`}>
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
            <EmptyState icon={<PlayCircle className="size-6" />} title="ما فيه متابعة حان وقتها" description="إذا حان وقت متابعة عميل محتمل ما فتح الرسالة أو ما رد، تظهر هنا." />
          )}
          <Pagination total={journeyPage.total} page={journeyPage.page} pageSize={10} basePath="/followups" params={{ ...pagerParams, journeyPage: undefined }} paramName="journeyPage" />
        </CardContent>
      </Card>

      <Card className="rounded-[22px] shadow-sm">
        <CardHeader className="pb-3 flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2"><Flame className="size-6 shrink-0 text-amber-500" strokeWidth={1.7} aria-hidden />يحتاجون متابعة أو نرجع نكلمهم</CardTitle>
          {allIds.length ? (
            <ConfirmAction
              action={retargetAllViaClaudeAction}
              fields={{ ids: allIds.join(",") }}
              title={`إطلاق إعادة الاستهداف لـ ${allIds.length} فرصة`}
              consequence={`يجهّز الذكاء الاصطناعي مسودة إعادة تفاعل لكل فرصة من الـ${allIds.length} (باردة/مستحقة/حان وقتها) وتصلك للمراجعة قبل أي إرسال. مستبعد: ${selection.excludedRecent} تواصل حديث (أقل من 3 أيام) و${selection.excludedJourneyDue} لها خطوة مسار مستحقة أصلاً — لن تُكرَّر.`}
              confirmLabel={`نعم، أطلق لـ ${allIds.length}`}
              trigger={
                <Button type="button" size="sm" variant="outline" className="min-h-11">
                  <Sparkles className="size-4" />إطلاق إعادة الاستهداف ({allIds.length})
                </Button>
              }
            />
          ) : null}
        </CardHeader>
        <CardContent className="pt-0">
          {byGroup.length ? (
            <div className="space-y-5">
              {byGroup.map((g) => {
                const GIcon = g.icon;
                return (
                  <section key={g.key}>
                    <div className={`flex items-start gap-2.5 rounded-[18px] border ${g.border} ${g.bg} px-3.5 py-2.5 mb-2 shadow-sm`}>
                      <span className={`mt-0.5 flex shrink-0 items-center justify-center ${g.text}`}><GIcon className="size-5" strokeWidth={1.7} aria-hidden /></span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className={`text-sm font-bold ${g.text}`}>{g.label}</span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">{g.desc}</div>
                      </div>
                    </div>
                    <div className="divide-y divide-border/60">
                      {g.items.map(({ o, timing, rec, hasJourney }) => (
                        <div key={o.id} className="flex items-center justify-between gap-3 flex-wrap py-3">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Link href={`/opportunities/${o.id}`} className="text-sm font-semibold hover:text-primary transition-colors truncate">{opportunityDisplayName(o as any)}</Link>
                              <OpportunityStatusBadge status={o.status} />
                            </div>
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5 flex-wrap">
                              <span>{companyContextLine(o.company as any)}</span><span>· أولوية {priorityLabel[o.priority] ?? o.priority}</span>{rec ? <span>· {rec.label}</span> : null}
                              {o.campaign ? <span>· {o.campaign.name}</span> : null}
                              {timing.daysSince != null ? (
                                <span className="inline-flex items-center gap-1"><Clock className="size-3" />آخر تواصل منذ {timing.daysSince}ي</span>
                              ) : null}
                              <OpportunityMessagePreview last={previews.get(o.id)?.last} next={previews.get(o.id)?.next} signature={signature} />
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <RetargetMenu id={o.id} hasJourney={hasJourney} />
                            <FollowupMenu id={o.id} />
                            <ConfirmAction
                              action={parkOpportunityAction}
                              fields={{ id: o.id }}
                              title="تعليق الفرصة"
                              consequence="تتوقف متابعتها ومسارها وتختفي من هذه القائمة. هذا تعليق مؤقت — يمكنك إلغاؤه من صفحة الفرصة، وليس إيقاف تواصل نهائياً."
                              confirmLabel="نعم، علّقها"
                              trigger={<Button type="button" size="sm" variant="ghost" className="min-h-11 text-muted-foreground"><PauseCircle className="size-4" />تعليق</Button>}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <EmptyState icon={<Target className="size-6" />} title="ما فيه شيء يحتاجك الحين" description="أول ما تبرد فرصة أو يحين وقتها، تظهر هنا." />
          )}
          <Pagination total={retargetPage.total} page={retargetPage.page} pageSize={15} basePath="/followups" params={{ ...pagerParams, retargetPage: undefined }} paramName="retargetPage" />
        </CardContent>
      </Card>
    </div>
  );
}
