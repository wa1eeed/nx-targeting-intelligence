import { Check, X } from "lucide-react";
import { cn, formatFullTimestamp } from "@/lib/utils";
import { messageStatusStrip, type MessageStripInput } from "@/lib/lead-page";
import { CANCELLED_STEP_TEXT } from "@/lib/reply-stopped";

/**
 * أُرسلت ← وصلت ← فُتحت ← نُقر الرابط ← ردّ (owner 2026-12-31 06:20):
 * reached stages highlighted, full timestamp on hover/focus and in the
 * detail line under the strip; bounced/complained/unsubscribed marked as
 * the terminal outcome.
 */
export function MessageStatusStrip({ email }: { email: MessageStripInput }) {
  const strip = messageStatusStrip(email);
  if (strip.notSentLabel) {
    return <p className="mt-1.5 text-xs font-semibold text-muted-foreground">{strip.notSentLabel}</p>;
  }
  const reachedWithTime = strip.steps.filter((s) => s.reached && s.at);
  return (
    <div className="mt-2">
      <ol className="flex flex-wrap items-center gap-y-1" aria-label="حالة الرسالة">
        {strip.steps.map((s, i) => (
          <li key={s.key} className="flex items-center">
            {i > 0 ? (
              <span aria-hidden className={cn("mx-1 h-px w-4 sm:w-6", s.reached ? "bg-primary" : "bg-border")} />
            ) : null}
            <span
              title={s.at ? `${s.label}: ${formatFullTimestamp(s.at)} (الرياض)` : s.reached ? s.label : s.cancelledByReply ? `${s.label} — ${CANCELLED_STEP_TEXT}` : `لسا ما ${s.label}`}
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold",
                s.reached
                  ? "bg-primary/10 text-primary"
                  : "bg-muted text-muted-foreground/70",
              )}
            >
              {s.reached ? <Check className="size-3" aria-hidden /> : s.cancelledByReply ? <X className="size-3" aria-hidden /> : null}
              <span className={s.cancelledByReply ? "line-through decoration-destructive/60 decoration-2" : undefined}>{s.label}</span>
            </span>
          </li>
        ))}
        {strip.terminal ? (
          <li className="flex items-center">
            <span aria-hidden className="mx-1 h-px w-4 bg-destructive/60 sm:w-6" />
            <span
              title={strip.terminal.at ? `${strip.terminal.label}: ${formatFullTimestamp(strip.terminal.at)} (الرياض)` : strip.terminal.label}
              className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-bold text-destructive"
            >
              <X className="size-3" aria-hidden />
              {strip.terminal.label}
            </span>
          </li>
        ) : null}
      </ol>
      {strip.steps.some((s) => s.cancelledByReply) ? (
        <p className="mt-1 text-xs font-semibold text-muted-foreground">المراحل المشطوبة {CANCELLED_STEP_TEXT}.</p>
      ) : null}
      {reachedWithTime.length || strip.terminal?.at ? (
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground tabular-nums">
          {[
            ...reachedWithTime.map((s) => `${s.label} ${formatFullTimestamp(s.at)}`),
            ...(strip.terminal?.at ? [`${strip.terminal.label} ${formatFullTimestamp(strip.terminal.at)}`] : []),
          ].join(" · ")}
          {" "}(الرياض)
        </p>
      ) : null}
    </div>
  );
}
