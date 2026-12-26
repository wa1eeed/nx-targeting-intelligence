import Link from "next/link";
import { CalendarClock, PlayCircle, Send, Trash2, Clock3, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/page-header";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { getUnifiedQueue, type UnifiedQueueItem } from "@/lib/services/unified-queue";
import { UNIFIED_KIND_LABEL } from "@/lib/services/scheduling";
import { releaseHeldStepAction, cancelStepAction, deferStepAction } from "@/lib/actions/queue";
import { startJourneyStepAction } from "@/lib/actions/opportunities";
import { sendEmailFormAction } from "@/lib/actions/emails";

const fmt = (d: Date) =>
  Number.isFinite(new Date(d).getTime())
    ? new Intl.DateTimeFormat("ar-SA-u-nu-latn", {
        timeZone: "Asia/Riyadh", weekday: "short", day: "numeric", month: "short",
        hour: "2-digit", minute: "2-digit", hour12: false,
      }).format(d)
    : "—";

function RowActions({ it }: { it: UnifiedQueueItem }) {
  if (it.kind === "held_step") {
    return (
      <div className="flex flex-wrap gap-1.5">
        <form action={releaseHeldStepAction}>
          <input type="hidden" name="id" value={it.id} />
          <Button type="submit" size="sm" className="min-h-11"><Undo2 className="size-4" />تحرير للطابور</Button>
        </form>
        <ConfirmAction
          action={cancelStepAction}
          fields={{ id: it.id }}
          title="إلغاء الخطوة المحجوبة"
          consequence="الخطوة تنلغي نهائياً وما تطلع للعميل. تقدر تنشئ متابعة جديدة يدوياً متى ما بغيت."
          confirmLabel="نعم، ألغِ"
          variant="destructive"
          trigger={<Button type="button" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" />إلغاء</Button>}
        />
      </div>
    );
  }
  if (it.kind === "scheduled_step" || it.kind === "time_step") {
    if (it.paused) return null; // stopped campaign: visible, never sendable
    return (
      <div className="flex flex-wrap gap-1.5">
        <form action={startJourneyStepAction}>
          <input type="hidden" name="opportunityId" value={it.opportunityId ?? ""} />
          <input type="hidden" name="stepId" value={it.stepId ?? ""} />
          <Button type="submit" size="sm" variant="outline" className="min-h-11"><PlayCircle className="size-4" />الآن</Button>
        </form>
        {it.kind === "scheduled_step" ? (
          <>
            <form action={deferStepAction}>
              <input type="hidden" name="id" value={it.id} />
              <Button type="submit" size="sm" variant="ghost" className="min-h-11"><Clock3 className="size-4" />تأجيل يوم</Button>
            </form>
            <ConfirmAction
              action={cancelStepAction}
              fields={{ id: it.id }}
              title="إلغاء الخطوة المجدولة"
              consequence="الخطوة تنلغي وما تطلع للعميل في موعدها."
              confirmLabel="نعم، ألغِ"
              variant="destructive"
              trigger={<Button type="button" size="sm" variant="ghost" className="min-h-11 text-destructive"><Trash2 className="size-4" />إلغاء</Button>}
            />
          </>
        ) : null}
      </div>
    );
  }
  // approved / retry: manual send now (bypasses spacing + retry backoff,
  // never window/caps/cooldown/suppression).
  // Pass a void server action DIRECTLY: an inline async wrapper in this server
  // component is not a server action, and RSC serialization of that function
  // threw at render — taking /followups to its route error boundary whenever
  // an approved/retry row existed (27 approved, 2026-12-25, after PR #15).
  return (
    <form action={sendEmailFormAction}>
      <input type="hidden" name="id" value={it.emailId ?? ""} />
      <Button type="submit" size="sm" variant="outline" className="min-h-11">
        <Send className="size-4" />{it.kind === "retry" ? "أعد الآن" : "أرسل الآن"}
      </Button>
    </form>
  );
}

/**
 * The unified queue list — the ONE home for scheduled/approved/retry work.
 * Decision items (held steps) first, then planned-time order with the
 * Arabic defer reason on every row.
 */
export async function UnifiedQueue({ campaignId }: { campaignId?: string }) {
  const items = await getUnifiedQueue(campaignId);
  if (!items.length) {
    return (
      <EmptyState
        icon={<CalendarClock className="size-6" />}
        title="الطابور الموحد فاضي"
        description="ما فيه خطوات مجدولة ولا معتمدة ولا إعادة محاولات في الحملات النشطة. خطوات الحملات الموقوفة مجمّدة خارج الطابور ولا موعد إرسال لها حتى تستأنف الحملة فتُعاد جدولتها من لحظة الاستئناف."
      />
    );
  }
  const held = items.filter((i) => i.kind === "held_step").length;
  return (
    <div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        كل اللي بيطلع بمكان واحد وبترتيب التنفيذ الفعلي: خطوات مجدولة ومستحقة، معتمدة، وإعادة محاولات فشل مؤقت.
        {held ? <> و<b className="text-foreground">{held} محجوبة تحتاج قرارك</b> فوق.</> : null}
        {" "}الموعد محسوب بمعادلة الإرسال (نافذة/أيام/حدود/تهدئة/تباعد). خطوات الحملات الموقوفة لا تظهر هنا: مجمّدة بلا موعد حتى الاستئناف.
      </p>
      <ol className="divide-y divide-border/60 rounded-2xl border border-border/70 bg-card">
        {items.map((it, idx) => (
          <li key={`${it.kind}-${it.id}`} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary tabular-nums">
              {idx + 1}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {it.opportunityId ? (
                  <Link href={`/opportunities/${it.opportunityId}`} className="font-bold hover:text-primary">{it.company ?? "—"}</Link>
                ) : (
                  <span className="font-bold">{it.company ?? "—"}</span>
                )}
                <Badge variant={it.kind === "held_step" ? "warning" : "muted"}>{UNIFIED_KIND_LABEL[it.kind]}</Badge>
                <Badge variant="muted">{it.actionLabel}</Badge>
                {!campaignId && it.campaignName ? <span className="text-xs text-muted-foreground">{it.campaignName}</span> : null}
              </div>
              <div className="mt-0.5 truncate text-sm text-muted-foreground">{it.title}</div>
              {it.deferReason ? <div className="mt-0.5 text-xs text-muted-foreground">{it.deferReason}</div> : null}
            </div>
            <div className="shrink-0 text-left">
              <div className="text-sm font-extrabold tabular-nums">{fmt(it.plannedAt)}</div>
              <div className="text-xs text-muted-foreground">الموعد الفعلي (الرياض)</div>
            </div>
            <div className="shrink-0"><RowActions it={it} /></div>
          </li>
        ))}
      </ol>
    </div>
  );
}
