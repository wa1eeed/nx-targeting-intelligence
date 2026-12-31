import { PauseOctagon } from "lucide-react";
import { cn } from "@/lib/utils";
import { REPLY_STOPPED_TEXT } from "@/lib/reply-stopped";

/**
 * The one sticker shown wherever a customer appears after they replied
 * (owner 2027-01-01): automated follow-up already stopped, in plain
 * words, at a glance — never buried in a paragraph or a timeline.
 */
export function ReplyStoppedSticker({ className }: { className?: string }) {
  return (
    <span
      role="status"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-extrabold text-emerald-800 dark:text-emerald-300",
        className,
      )}
    >
      <PauseOctagon className="size-3.5 shrink-0" aria-hidden />
      {REPLY_STOPPED_TEXT}
    </span>
  );
}
