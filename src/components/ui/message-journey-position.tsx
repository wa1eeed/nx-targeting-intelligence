import { Route, X } from "lucide-react";
import type { MessageJourneyPosition } from "@/lib/message-journey-position";
import { CANCELLED_STEP_TEXT } from "@/lib/reply-stopped";
import { cn } from "@/lib/utils";

/**
 * Journey position strip on a message card: which message this is
 * (first / follow-up / closing), its number of this opportunity's planned
 * total, how many already went out, and the steps remaining after it.
 * When follow-up auto-stopped because the customer replied, the upcoming
 * steps read struck-through as «لن تُرسل — رد العميل» (owner 2027-01-01),
 * never as pending or scheduled.
 */
export function MessageJourneyPositionStrip({ pos, className }: { pos: MessageJourneyPosition; className?: string }) {
  const cancelled = pos.journeyStopped ? pos.cancelledRemaining : [];
  const remainingLabel = pos.journeyStopped
    ? pos.stoppedByReply
      ? null
      : "المسار متوقف — لا خطوات قادمة"
    : pos.remaining.length
      ? `متبقي بعدها ${pos.remaining.length}: ${pos.remaining.join("، ")}`
      : "لا خطوات متبقية بعدها";
  return (
    <div
      aria-label={`موضع الرسالة في الرحلة: الرسالة ${pos.position} من ${pos.total}، ${pos.kindLabel}${cancelled.length ? `، والخطوات الباقية ${CANCELLED_STEP_TEXT}` : ""}`}
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1.5 rounded-[10px] bg-accent/60 px-3.5 py-2 text-[13px]", className)}
    >
      <span className="inline-flex items-center gap-1.5 font-bold text-primary">
        <Route className="size-3.5 shrink-0" />
        الرسالة {pos.position} من {pos.total} · {pos.kindLabel}
        {pos.stepLabel && pos.stepLabel !== pos.kindLabel ? <span className="font-semibold">({pos.stepLabel})</span> : null}
      </span>
      <span aria-hidden className="text-muted-foreground">|</span>
      <span className="font-medium tabular-nums">أُرسلت حتى الآن {pos.sentCount} من {pos.total}</span>
      {remainingLabel ? (
        <>
          <span aria-hidden className="text-muted-foreground">|</span>
          <span className="text-muted-foreground">{remainingLabel}</span>
        </>
      ) : null}
      {cancelled.length ? (
        <span className="inline-flex flex-wrap items-center gap-1.5">
          <span aria-hidden className="text-muted-foreground">|</span>
          {cancelled.map((label, i) => (
            <span
              key={`${label}-${i}`}
              className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
            >
              <X className="size-3 shrink-0" aria-hidden />
              <span className="line-through decoration-destructive/60 decoration-2">{label}</span>
              <span>· {CANCELLED_STEP_TEXT}</span>
            </span>
          ))}
        </span>
      ) : pos.journeyStopped && pos.stoppedByReply ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
          <X className="size-3 shrink-0" aria-hidden />
          لا خطوات قادمة · {CANCELLED_STEP_TEXT}
        </span>
      ) : null}
      <span aria-hidden className="ms-auto flex items-center gap-1">
        {Array.from({ length: pos.total }, (_, i) => {
          const isCancelled = pos.journeyStopped && i + 1 > pos.sentCount && i + 1 !== pos.position;
          return isCancelled ? (
            <X key={i} className="size-3 text-muted-foreground/60" />
          ) : (
            <span
              key={i}
              className={cn(
                "size-2 rounded-full",
                i + 1 < pos.position ? "bg-emerald-500/70" : i + 1 === pos.position ? "bg-primary ring-2 ring-primary/25" : "bg-border",
              )}
            />
          );
        })}
      </span>
    </div>
  );
}
