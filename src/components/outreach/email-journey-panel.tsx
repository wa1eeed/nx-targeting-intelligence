import Link from "next/link";
import { Clock, Send, FileEdit, CalendarClock, Mail, Inbox, MousePointerClick } from "lucide-react";
import { EmptyState } from "@/components/page-header";
import { Timestamp } from "@/components/ui/timestamp";
import { Countdown } from "@/components/ui/countdown";
import { EmailPipeline } from "@/components/ui/email-pipeline";
import { MessagePreview } from "@/app/(app)/messages/message-preview";
import { renderEmailHtml, effectiveEmailAssets } from "@/lib/services/emails";
import { getEmailJourney } from "@/lib/services/outreach-journey";
import type { EmailSignature } from "@/lib/services/settings";

function Stat({ label, value, tone }: { label: string; value: number; tone?: string }) {
  return (
    <div className="rounded-xl border border-border/70 bg-card px-3.5 py-2.5">
      <div className={`text-xl font-extrabold tabular-nums ${tone ?? ""}`}>{value}</div>
      <div className="text-[11px] text-muted-foreground mt-0.5">{label}</div>
    </div>
  );
}

function EmailRow({ e, signature, showCompany }: { e: any; signature: EmailSignature; showCompany?: boolean }) {
  const assets = effectiveEmailAssets(e);
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-sm font-medium truncate">{e.subject}</div>
        <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-1.5 flex-wrap" dir="ltr">
          <span>{e.toEmail}</span><span>·</span><Timestamp value={e.sentAt || e.createdAt} />
          {showCompany && e.company ? <span dir="rtl" className="opacity-80">· {e.company.nameAr || e.company.nameEn}</span> : null}
        </div>
        <div className="mt-2.5"><EmailPipeline status={e.status} events={e.deliveryEvents} sentAt={e.sentAt} /></div>
      </div>
      <MessagePreview
        subject={e.subject}
        html={renderEmailHtml(e.body, assets.media, { language: e.language, signature })}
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
        description="عند إرسال أول رسالة أو جدولة خطوة مسار، ستظهر رحلة الإيميل كاملة هنا بحالاتها وعدّاداتها."
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <Stat label="مُرسلة" value={c.sent} />
        <Stat label="فُتحت" value={c.opened} tone="text-emerald-600 dark:text-emerald-400" />
        <Stat label="نُقر عليها" value={c.clicked} tone="text-primary" />
        <Stat label="مجدولة قادمة" value={c.scheduled} tone="text-amber-600 dark:text-amber-400" />
      </div>

      {/* Upcoming scheduled — the headline feature: live countdown */}
      {j.buckets.scheduled.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-2">
            <CalendarClock className="size-3.5 text-amber-500" />مجدولة قادمة
          </h4>
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.04] divide-y divide-border/60">
            {j.buckets.scheduled.map((s) => (
              <div key={s.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{s.subject}</div>
                  <div className="text-[11px] text-muted-foreground mt-0.5">
                    {s.triggeredBy === "clicked" ? "بعد نقر" : s.triggeredBy === "opened" ? "بعد فتح" : "خطوة مسار"}
                    {showCompany && s.company ? ` · ${s.company}` : ""}
                    {" · موعد "}<Timestamp value={s.dueAt} mode="datetime" />
                  </div>
                </div>
                <Countdown dueAt={s.dueAt} />
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* In-flight */}
      {j.buckets.inFlight.length ? (
        <section>
          <h4 className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground mb-1">
            <Send className="size-3.5 text-primary" />في الطريق
          </h4>
          <div className="divide-y divide-border/60">
            {j.buckets.inFlight.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} />)}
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
            {j.buckets.sent.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} />)}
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
            {j.buckets.drafts.map((e) => <EmailRow key={e.id} e={e} signature={signature} showCompany={showCompany} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
