import Link from "next/link";
import { CalendarClock, PlayCircle, Send, Trash2, Clock3, Undo2, Snowflake, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/page-header";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { getUnifiedQueue, getFrozenQueue, type UnifiedQueueItem, type FrozenQueueItem } from "@/lib/services/unified-queue";
import { UNIFIED_KIND_LABEL } from "@/lib/services/scheduling";
import { releaseHeldStepAction, cancelStepAction, deferStepAction } from "@/lib/actions/queue";
import { startJourneyStepAction } from "@/lib/actions/opportunities";
import { sendEmailFormAction } from "@/lib/actions/emails";
import { Pagination, parsePage, paginate } from "@/components/ui/pagination";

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


/** Frozen counter: paused-campaign work hidden from the execution queue,
 * openable here. No dates, no actions — resume reschedules from the
 * resume moment, so any date shown now would be invented. */
function FrozenCounter({ frozen, page = 1, baseParams = {} }: { frozen: FrozenQueueItem[]; page?: number; baseParams?: Record<string, string | undefined> }) {
  if (!frozen.length) return null;
  const frozenPage = paginate(frozen, page, 20);
  const byCampaign = new Map<string, FrozenQueueItem[]>();
  for (const f of frozenPage.pageItems) {
    const key = f.campaignId ?? f.campaignName ?? "حملة موقوفة";
    byCampaign.set(key, [...(byCampaign.get(key) ?? []), f]);
  }
  return (
    <details className="group mb-3 rounded-2xl border border-dashed border-border bg-muted/30">
      <summary className="flex min-h-11 cursor-pointer list-none flex-wrap items-center gap-2 px-4 py-2.5 text-sm font-bold [&::-webkit-details-marker]:hidden">
        <Snowflake className="size-4 text-muted-foreground" />
        مجمّدة: {frozen.length} في حملات موقوفة
        <span className="text-xs font-normal text-muted-foreground">بلا موعد إرسال — تُعاد جدولتها من لحظة الاستئناف</span>
        <ChevronDown className="ms-auto size-4 text-muted-foreground transition-transform group-open:rotate-180" />
      </summary>
      <div className="border-t border-border/60 px-4 py-3">
        {[...byCampaign.entries()].map(([campaign, rows]) => (
          <div key={campaign} className="mb-3 last:mb-0">
            <div className="mb-1.5 text-xs font-extrabold text-muted-foreground">{rows[0]?.campaignName ?? "حملة موقوفة"} · {rows.length}</div>
            <ul className="space-y-1.5">
              {rows.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-2 text-sm">
                  {f.opportunityId ? (
                    <Link href={`/opportunities/${f.opportunityId}`} className="font-bold hover:text-primary">{f.company ?? "—"}</Link>
                  ) : (
                    <span className="font-bold">{f.company ?? "—"}</span>
                  )}
                  <Badge variant="muted">{f.kindLabel}</Badge>
                  <span className="min-w-0 flex-1 truncate text-muted-foreground">{f.title}</span>
                  <span className="text-xs text-muted-foreground">مجمّدة حتى الاستئناف</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </details>
  );
}

/**
 * The unified queue list — the ONE home for scheduled/approved/retry work.
 * Decision items (held steps) first, then planned-time order with the
 * Arabic defer reason on every row.
 */
export async function UnifiedQueue({ campaignId, searchParams = {} }: { campaignId?: string; searchParams?: Record<string, string | undefined> }) {
  const [items, frozen] = await Promise.all([getUnifiedQueue(campaignId), getFrozenQueue(campaignId)]);
  if (!items.length) {
    return (
      <div>
        <FrozenCounter frozen={frozen} page={parsePage(searchParams.frozenPage)} baseParams={{ tab: "queue" }} />
        <EmptyState
          icon={<CalendarClock className="size-6" />}
          title="الطابور الموحد فاضي"
          description="ما فيه خطوات مجدولة ولا معتمدة ولا إعادة محاولات في الحملات النشطة. خطوات الحملات الموقوفة مجمّدة خارج الطابور ولا موعد إرسال لها حتى تستأنف الحملة فتُعاد جدولتها من لحظة الاستئناف."
        />
      </div>
    );
  }
  const held = items.filter((i) => i.kind === "held_step").length;
  const queuePage = paginate(items, parsePage(searchParams.queuePage), 20);
  const pagerParams = {
    tab: "queue",
    queuePage: queuePage.page > 1 ? String(queuePage.page) : undefined,
    frozenPage: searchParams.frozenPage,
  };
  return (
    <div>
      <p className="mb-3 text-[13px] leading-relaxed text-muted-foreground">
        كل اللي بيطلع بمكان واحد وبترتيب التنفيذ الفعلي: خطوات مجدولة ومستحقة، معتمدة، وإعادة محاولات فشل مؤقت.
        {held ? <> و<b className="text-foreground">{held} محجوبة تحتاج قرارك</b> فوق.</> : null}
        {" "}الموعد محسوب بمعادلة الإرسال (نافذة/أيام/حدود/تهدئة/تباعد). خطوات الحملات الموقوفة لا تظهر هنا: مجمّدة بلا موعد حتى الاستئناف.
      </p>
      <FrozenCounter frozen={frozen} page={parsePage(searchParams.frozenPage)} baseParams={pagerParams} />
      <ol className="divide-y divide-border/60 rounded-2xl border border-border/70 bg-card">
        {queuePage.pageItems.map((it, idx) => (
          <li key={`${it.kind}-${it.id}`} className="flex flex-col gap-2.5 px-4 py-3 sm:flex-row sm:items-center">
            <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary tabular-nums">
              {(queuePage.page - 1) * 20 + idx + 1}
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
      <Pagination total={queuePage.total} page={queuePage.page} pageSize={20} basePath="/followups" params={{ ...pagerParams, queuePage: undefined }} paramName="queuePage" />
    </div>
  );
}
