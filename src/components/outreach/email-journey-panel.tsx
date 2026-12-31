import Link from "next/link";
import { Send, FileEdit, CalendarClock, Mail, Inbox, OctagonMinus, Route, CheckCircle2, Radio, PauseCircle, Flag } from "lucide-react";
import { EmptyState } from "@/components/page-header";
import { MessageDates } from "@/components/ui/message-dates";
import { MessageJourneyPositionStrip } from "@/components/ui/message-journey-position";
import { journeyPositionFor, plannedJourneyTotal, type MessageJourneyPosition } from "@/lib/message-journey-position";
import { ReplyStoppedSticker } from "@/components/outreach/reply-stopped-sticker";
import { isReplyStopped } from "@/lib/reply-stopped";
import { parseJourney } from "@/lib/services/journey";
import { EmailPipeline } from "@/components/ui/email-pipeline";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { ScheduledSends } from "@/components/outreach/scheduled-sends";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";
import { formatDateTime } from "@/lib/utils";
import { getEmailJourney } from "@/lib/services/outreach-journey";
import { applyMergeTags, mergeContextFromEmail } from "@/lib/merge-tags";
import type { EmailSignature } from "@/lib/services/settings";

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
      <div className={`text-xl font-extrabold tabular-nums ${tone ?? ""}`}>{value}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

/** The 360° status banner: at a glance — did the customer reply, are the automated
 *  follow-ups still running or stopped, and how far along the plan we are. */
function JourneySummary({ j }: { j: any }) {
  const jr = j.journey;
  const c = j.counts;
  const total = Math.max(jr.total, c.sent + c.scheduled + c.inFlight);
  const nextDue = j.buckets.scheduled[0]?.dueAt as Date | undefined;

  // Pick the headline state, most important first.
  let tone: "green" | "amber" | "slate" | "red" = "amber";
  let Icon = Radio;
  let title = "المتابعة التلقائية نشطة";
  let note = "";

  if (jr.replied) {
    tone = "green";
    Icon = CheckCircle2;
    title = "ردّ العميل — المتابعات التلقائية موقوفة";
    note = "لن تصله أي رسالة متابعة تلقائية بعد الآن. الكرة في ملعبك: ردّ عليه من الرسائل.";
  } else if (jr.stoppedAt) {
    tone = "red";
    Icon = PauseCircle;
    title = "الإرسال موقوف يدوياً";
    note = jr.stoppedReason ? `السبب: ${jr.stoppedReason}` : "أُوقف الإرسال لهذه الفرصة.";
  } else if (jr.opportunityStatus === "Won" || jr.opportunityStatus === "Lost") {
    tone = "slate";
    Icon = Flag;
    title = jr.opportunityStatus === "Won" ? "الفرصة رابحة — المسار منتهٍ" : "الفرصة خاسرة — المسار منتهٍ";
    note = "لا رسائل تلقائية أخرى.";
  } else if (jr.journeyStatus === "done" || (c.scheduled === 0 && c.inFlight === 0)) {
    tone = "slate";
    Icon = Flag;
    title = "اكتملت رسائل المسار";
    note = "لا رسائل مجدولة قادمة. أضِف متابعة يدوية أو أعد الاستهداف إذا لزم.";
  } else {
    note = "المحرّك سيرسل الرسالة القادمة تلقائياً في موعدها، ويتوقّف فور ردّ العميل.";
  }

  const toneCls = {
    green: "border-emerald-500/30 bg-emerald-500/[0.07] text-emerald-700 dark:text-emerald-400",
    amber: "border-amber-500/30 bg-amber-500/[0.07] text-amber-700 dark:text-amber-400",
    red: "border-destructive/30 bg-destructive/[0.06] text-destructive",
    slate: "border-border/70 bg-muted/40 text-foreground",
  }[tone];

  const pct = total > 0 ? Math.round((c.sent / total) * 100) : 0;

  return (
    <div className={`rounded-2xl border p-4 ${toneCls}`}>
      <div className="flex items-start gap-2.5">
        <Icon className="mt-0.5 size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold">{title}</div>
          {note ? <div className="mt-0.5 text-xs leading-relaxed opacity-90">{note}</div> : null}
          {!jr.replied && nextDue ? (
            <div className="mt-1 text-xs opacity-90">الرسالة القادمة: <span className="font-semibold">{formatDateTime(nextDue)}</span></div>
          ) : null}
        </div>
      </div>
      {/* Progress: sent of total plan */}
      <div className="mt-3">
        <div className="mb-1 flex items-center justify-between text-xs font-medium text-foreground/80">
          <span>تقدّم المسار</span>
          <span className="tabular-nums">أُرسلت {c.sent} من {total} · فُتح {c.opened} · نُقر {c.clicked}{c.scheduled ? ` · ${c.scheduled} مجدولة` : ""}</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
          <div className="h-full rounded-full bg-current opacity-70" style={{ width: `${Math.max(4, pct)}%` }} />
        </div>
      </div>
    </div>
  );
}

function EmailRow({ e, signature, showCompany, seq, total, pos, replyStopped }: { e: any; signature: EmailSignature; showCompany?: boolean; seq?: number; total?: number; pos?: MessageJourneyPosition; replyStopped?: boolean }) {
  const assets = effectiveEmailAssets(e);
  const ctx = mergeContextFromEmail(e, { brand: signature.brand, sender: signature.team });
  const subject = applyMergeTags(e.subject, ctx);
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          {seq ? (
            <span className="inline-flex size-5 items-center justify-center rounded-full bg-primary/12 text-xs font-bold text-primary tabular-nums shrink-0" title={total ? `الرسالة ${seq} من ${total}` : `الرسالة ${seq}`}>{seq}</span>
          ) : null}
          <span className="text-sm font-medium truncate">{subject}</span>
          {e.journeyStepName ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 text-primary px-2 py-0.5 text-xs font-semibold">
              <Route className="size-3" />مسار: {e.journeyStepName}
            </span>
          ) : null}
        </div>
        <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap">
          <span dir="ltr">{e.toEmail}</span>
          {showCompany && e.company ? <span className="opacity-80">· {e.company.nameAr || e.company.nameEn}</span> : null}
        </div>
        {replyStopped ? <div className="mt-2"><ReplyStoppedSticker /></div> : null}
        {pos ? <MessageJourneyPositionStrip pos={pos} className="mt-2.5" /> : null}
        <MessageDates email={e} compact className="mt-2" />
        <div className="mt-2.5"><EmailPipeline status={e.status} events={e.deliveryEvents} sentAt={e.sentAt} replyStopped={replyStopped} /></div>
      </div>
      <MessagePreview
        subject={subject}
        html={renderEmailHtml(applyMergeTags(e.body, ctx), assets.media, { language: e.language, signature })}
        toEmail={e.toEmail}
        fromEmail={e.fromEmail}
        language={e.language}
        attachments={assets.attachments}
      />
    </div>
  );
}

export async function EmailJourneyPanel({
  opportunityId,
  campaignId,
  signature,
}: {
  opportunityId?: string;
  campaignId?: string;
  signature: EmailSignature;
}) {
  const j = await getEmailJourney({ opportunityId, campaignId });
  const showCompany = !!campaignId;
  const c = j.counts;

  if (!c.total && !c.scheduled) {
    return (
      <EmptyState
        icon={<Mail className="size-6" />}
        title="لا رسائل بعد"
        description="ما فيه رسائل للحين. إذا أرسلنا أول رسالة، تظهر هنا وش صار بعدها."
      />
    );
  }

  const positionById = new Map((j.emails as any[]).map((e) => {
    const journey = parseJourney(e.campaign?.journey);
    return [e.id, journeyPositionFor({
      email: e,
      siblings: (j.emails as any[]).filter((x) => x.opportunityId && x.opportunityId === e.opportunityId),
      pendingActions: j.buckets.scheduled.map((a: any) => ({ opportunityId: a.opportunityId, stepId: a.stepId })),
      steps: journey.steps ?? [],
      journeyEnabled: !!journey.enabled,
      journeyStopped: e.opportunity?.journeyStatus === "stopped" || e.opportunity?.journeyStatus === "done",
      stoppedByReply: isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus, hasInboundReply: !!j.journey?.replied }),
    })] as const;
  }));
  const seqById = new Map<string, number>((j.journey?.sentOrdered ?? []).map((s: any) => [s.id, s.seq]));
  const journeyTotal = j.journey?.total;

  return (
    <div className="space-y-5">
      {/* 360° status banner — the headline: replied? stopped? how far along? */}
      {j.journey ? <JourneySummary j={j} /> : null}

      {/* Summary counters */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Stat label="مُرسلة" value={c.sent} />
        <Stat label="فُتحت" value={c.opened} tone="text-emerald-700 dark:text-emerald-300" />
        <Stat label="نُقر عليها" value={c.clicked} tone="text-primary" />
        <Stat label="مجدولة قادمة" value={c.scheduled} tone="text-amber-800 dark:text-amber-300" />
      </div>

      {/* Upcoming scheduled — the headline feature: live countdown + real preview */}
      {j.buckets.scheduled.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-2">
            <CalendarClock className="size-3.5 text-amber-500" />مجدولة قادمة — مع معاينة الرسالة
          </h4>
          <ScheduledSends
            items={j.buckets.scheduled}
            signature={signature}
            showCampaign={showCompany}
            showLink={showCompany}
          />
          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground">
            <OctagonMinus className="size-3.5 mt-px shrink-0 text-amber-500" />
            يتوقّف المسار الآلي تلقائياً لهذه الفرصة عند: ردّ العميل، أو ارتداد/شكوى، أو تحويل الفرصة إلى «رابحة» أو «خاسرة».
          </p>
        </section>
      ) : null}

      {/* In-flight */}
      {j.buckets.inFlight.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Send className="size-3.5 text-primary" />في الطريق
          </h4>
          <div className="divide-y divide-border/60">
            {j.buckets.inFlight.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} pos={positionById.get(e.id)} replyStopped={isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus, hasInboundReply: !!j.journey?.replied })} />)}
          </div>
        </section>
      ) : null}

      {/* Sent with tracking */}
      {j.buckets.sent.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Inbox className="size-3.5 text-emerald-500" />مُرسلة — مع التتبّع
          </h4>
          <div className="divide-y divide-border/60">
            {j.buckets.sent.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} seq={seqById.get(e.id)} total={journeyTotal} pos={positionById.get(e.id)} replyStopped={isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus, hasInboundReply: !!j.journey?.replied })} />)}
          </div>
        </section>
      ) : null}

      {/* Drafts */}
      {j.buckets.drafts.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <FileEdit className="size-3.5" />مسودات
          </h4>
          <div className="divide-y divide-border/60">
            {j.buckets.drafts.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} pos={positionById.get(e.id)} replyStopped={isReplyStopped({ status: e.opportunity?.status, journeyStatus: e.opportunity?.journeyStatus, hasInboundReply: !!j.journey?.replied })} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
