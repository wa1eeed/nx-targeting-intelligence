import { Zap, FileEdit, MousePointerClick, MailOpen, PlayCircle, Send } from "lucide-react";
import { CompanyCardHead } from "@/components/ui/company-card-head";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/page-header";
import { CountdownBlock } from "@/components/ui/countdown-block";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { OutreachControl } from "@/components/outreach/outreach-control";
import { renderEmailHtml } from "@/lib/services/emails";
import { applyMergeTags } from "@/lib/merge-tags";
import { triggeredByLabel, type ScheduledSend } from "@/lib/services/outreach-journey";
import { startJourneyStepAction } from "@/lib/actions/opportunities";
import type { EmailSignature } from "@/lib/services/settings";
import { EmailStatusBadge } from "@/lib/labels";
import { timeAgo } from "@/lib/utils";

/**
 * One timeline of pending automated sends. Each row shows the step that will
 * fire, a live countdown to its due time, and a preview of the exact message
 * (subject + body + inherited assets) the engine will send. Reused on the
 * followups, company, opportunity and messages surfaces.
 */
export function ScheduledSends({
  items,
  signature,
  showCampaign = false,
  showLink = true,
  runNow = false,
  fromEmail,
  emptyTitle = "لا إرسالات آلية مجدولة",
  emptyDescription = "عندما يفتح عميل رسالة أو ينقر رابطاً وتكون للخطوة مهلة، يجدول المحرّك الإرسال التالي ويظهر هنا بعدّاد تنازلي ومعاينة للرسالة.",
}: {
  items: ScheduledSend[];
  signature: EmailSignature;
  showCampaign?: boolean;
  showLink?: boolean;
  runNow?: boolean;
  fromEmail?: string | null;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  if (!items.length) {
    return <EmptyState icon={<Send className="size-6" />} title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <div className="relative space-y-2.5">
      <span className="absolute inset-y-2 right-[7px] w-px bg-gradient-to-b from-amber-500/40 via-border to-transparent" aria-hidden />
      {items.map((s) => {
        const Trigger = s.triggeredBy === "clicked" ? MousePointerClick : MailOpen;
        const trg = triggeredByLabel(s.triggeredBy);
        const ctx = { company: s.company, need: s.need };
        const subject = applyMergeTags(s.subject, ctx);
        return (
          <div
            key={s.id}
            className={`relative rounded-xl border pr-5 pl-3.5 py-3 ${
              s.overdue ? "border-amber-500/30 bg-amber-500/[0.05]" : "border-border/60 bg-muted/20"
            }`}
          >
            <span
              className={`absolute top-4 right-0 size-3.5 rounded-full border-2 border-card ${s.overdue ? "bg-amber-500" : "bg-primary"}`}
              aria-hidden
            />
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <CompanyCardHead
                  companyId={s.companyId}
                  name={s.company || s.need}
                  subtitle={subject}
                  opportunityId={showLink ? s.opportunityId : null}
                  campaignId={showCampaign ? s.campaignId : null}
                  campaignName={s.campaign}
                  accent={s.overdue ? "amber" : "primary"}
                />
                <span
                  className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    s.action === "auto_send" ? "bg-primary/12 text-primary" : "bg-amber-500/12 text-amber-600 dark:text-amber-400"
                  }`}
                >
                  {s.action === "auto_send" ? <Zap className="size-3" /> : <FileEdit className="size-3" />}
                  {s.action === "auto_send" ? "إرسال آلي" : "للمراجعة"}
                </span>
              </div>
              {trg ? (
                <div className="mt-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                    <Trigger className="size-3" />
                    {trg}
                  </span>
                </div>
              ) : null}
              <div className="mt-2 max-w-[22rem]">
                {s.held ? (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[12px] font-semibold text-amber-700 dark:text-amber-400">
                    محتجزة بسبب إيقاف الحملة — لا عدّاد ولا إرسال حتى الاستئناف وإعادة الجدولة
                  </div>
                ) : (
                  <CountdownBlock
                    dueAt={s.dueAt}
                    seqLabel={s.seqLabel}
                    paused={!!s.stop}
                    overdueReason={s.overdue ? "تجاوزت الموعد المحدّد" : null}
                  />
                )}
              </div>

              {/* What already went to this customer */}
              {s.priorSent.length ? (
                <details className="mt-2.5 max-w-[26rem] rounded-lg border border-border/60 bg-card/40 px-3 py-2">
                  <summary className="cursor-pointer select-none text-[11px] font-medium text-muted-foreground">
                    أُرسل سابقاً لهذا العميل: <span className="font-bold text-foreground tabular-nums">{s.priorSent.length}</span> {s.priorSent.length === 1 ? "رسالة" : "رسائل"}
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {s.priorSent.map((p, i) => (
                      <li key={i} className="flex items-center gap-2 text-[11px]">
                        <span className="flex size-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[9px] font-bold text-primary tabular-nums">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate">{applyMergeTags(p.subject, ctx)}</span>
                        <EmailStatusBadge status={p.status} />
                        {p.sentAt ? <span className="shrink-0 text-muted-foreground">{timeAgo(p.sentAt)}</span> : null}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : (
                <div className="mt-2 text-[11px] text-muted-foreground">لم تُرسَل رسائل سابقة لهذا العميل — هذه أولى رسائله.</div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <MessagePreview
                subject={subject}
                html={renderEmailHtml(applyMergeTags(s.body, ctx), s.media, { language: s.language, signature })}
                toEmail={s.toEmail || "—"}
                fromEmail={fromEmail}
                language={s.language}
                attachments={s.attachments}
              />
              {runNow && !s.held ? (
                <form action={startJourneyStepAction}>
                  <input type="hidden" name="opportunityId" value={s.opportunityId} />
                  <input type="hidden" name="stepId" value={s.stepId} />
                  <Button type="submit" size="sm" variant="outline" className="h-8">
                    <PlayCircle className="size-3.5" />
                    الآن
                  </Button>
                </form>
              ) : null}
              <OutreachControl opportunityId={s.opportunityId} stop={s.stop} compact />
            </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
