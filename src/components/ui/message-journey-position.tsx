import { Route } from "lucide-react";
import type { MessageJourneyPosition } from "@/lib/message-journey-position";
import { cn } from "@/lib/utils";

/**
 * Journey position strip on a message card: which message this is
 * (first / follow-up / closing), its number of this opportunity's planned
 * total, how many already went out, and the steps remaining after it.
 */
export function MessageJourneyPositionStrip({ pos, className }: { pos: MessageJourneyPosition; className?: string }) {
  const remainingLabel = pos.journeyStopped
    ? "المسار متوقف — لا خطوات قادمة"
    : pos.remaining.length
      ? `متبقي بعدها ${pos.remaining.length}: ${pos.remaining.join("، ")}`
      : "لا خطوات متبقية بعدها";
  return (
    <div
      aria-label={`موضع الرسالة في الرحلة: الرسالة ${pos.position} من ${pos.total}، ${pos.kindLabel}`}
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-lg border border-primary/15 bg-primary/[0.04] px-3 py-2 text-xs", className)}
    >
      <span className="inline-flex items-center gap-1.5 font-bold text-primary">
        <Route className="size-3.5 shrink-0" />
        الرسالة {pos.position} من {pos.total} · {pos.kindLabel}
        {pos.stepLabel && pos.stepLabel !== pos.kindLabel ? <span className="font-semibold">({pos.stepLabel})</span> : null}
      </span>
      <span aria-hidden className="text-muted-foreground">|</span>
      <span className="font-medium tabular-nums">أُرسلت حتى الآن {pos.sentCount} من {pos.total}</span>
      <span aria-hidden className="text-muted-foreground">|</span>
      <span className="text-muted-foreground">{remainingLabel}</span>
      <span aria-hidden className="ms-auto flex items-center gap-1">
        {Array.from({ length: pos.total }, (_, i) => (
          <span
            key={i}
            className={cn(
              "size-2 rounded-full",
              i + 1 < pos.position ? "bg-emerald-500/70" : i + 1 === pos.position ? "bg-primary ring-2 ring-primary/25" : "bg-border",
            )}
          />
        ))}
      </span>
    </div>
  );
}
